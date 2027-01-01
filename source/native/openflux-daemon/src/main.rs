mod audio;
mod battery;
mod fft;
mod hid;
mod lighting;
mod screen;
mod watcher;

use audio::{list_audio_devices, AudioCaptureHandle, AudioStartOptions};
use battery::{BatteryConfig, BatteryDeviceInput, BatteryStore};
use lighting::{decode_base64, HeadlessLightingConfig, HeadlessLightingHandle, LiveSignalSnapshot};
use screen::{list_displays, ScreenCaptureHandle, ScreenStartOptions};
use serde::Deserialize;
use serde_json::{json, Value};
use std::io::{self, BufRead, BufWriter, Write};
use std::sync::{Arc, Mutex};
use watcher::{WatcherConfig, WatcherHandle};
use windows_sys::Win32::System::ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS};
use windows_sys::Win32::System::Threading::GetCurrentProcess;

const DAEMON_VERSION: &str = "0.1.0";

const CAPABILITIES: &[&str] = &[
    "watcher.foreground",
    "watcher.lock_keys",
    "watcher.anticheat",
    "audio.endpoints",
    "audio.sessions",
    "audio.render_loopback",
    "audio.capture",
    "audio.process_loopback",
    "audio.fft16_stereo",
    "screen.displays",
    "screen.capture_dxgi",
    "screen.capture_gdi",
    "lighting.headless_synth",
    "lighting.openrgb_tcp",
    "battery.cache",
    "battery.low_alerts",
    "hid.enumerate",
    "hid.feature_report",
    "hid.vendor_io",
];

#[derive(Debug, Deserialize)]
struct DaemonRequest {
    #[serde(default)]
    id: Option<Value>,
    cmd: String,
    #[serde(default)]
    payload: Value,
}

fn write_json_line(writer: &Arc<Mutex<BufWriter<io::Stdout>>>, value: &Value) {
    if let Ok(mut w) = writer.lock() {
        if let Ok(text) = serde_json::to_string(value) {
            let _ = w.write_all(text.as_bytes());
            let _ = w.write_all(b"\n");
            let _ = w.flush();
        }
    }
}

fn reply_ok(writer: &Arc<Mutex<BufWriter<io::Stdout>>>, id: Option<Value>, data: Value) {
    let mut obj = serde_json::Map::new();
    obj.insert("type".to_string(), Value::String("reply".to_string()));
    if let Some(req_id) = id {
        obj.insert("id".to_string(), req_id);
    }
    obj.insert("ok".to_string(), Value::Bool(true));
    obj.insert("data".to_string(), data);
    write_json_line(writer, &Value::Object(obj));
}

fn reply_err(writer: &Arc<Mutex<BufWriter<io::Stdout>>>, id: Option<Value>, error: String) {
    let mut obj = serde_json::Map::new();
    obj.insert("type".to_string(), Value::String("reply".to_string()));
    if let Some(req_id) = id {
        obj.insert("id".to_string(), req_id);
    }
    obj.insert("ok".to_string(), Value::Bool(false));
    obj.insert("error".to_string(), Value::String(error));
    write_json_line(writer, &Value::Object(obj));
}

fn query_working_set_bytes() -> u64 {
    unsafe {
        let mut pmc = PROCESS_MEMORY_COUNTERS {
            cb: std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32,
            PageFaultCount: 0,
            PeakWorkingSetSize: 0,
            WorkingSetSize: 0,
            QuotaPeakPagedPoolUsage: 0,
            QuotaPagedPoolUsage: 0,
            QuotaPeakNonPagedPoolUsage: 0,
            QuotaNonPagedPoolUsage: 0,
            PagefileUsage: 0,
            PeakPagefileUsage: 0,
        };
        if GetProcessMemoryInfo(GetCurrentProcess(), &mut pmc, pmc.cb) != 0 {
            pmc.WorkingSetSize as u64
        } else {
            0
        }
    }
}

fn handle_command(
    req: DaemonRequest,
    writer: &Arc<Mutex<BufWriter<io::Stdout>>>,
    watcher: &mut WatcherHandle,
    audio: &mut AudioCaptureHandle,
    screen: &mut ScreenCaptureHandle,
    lighting: &mut HeadlessLightingHandle,
    battery: &mut BatteryStore,
    signals: &Arc<Mutex<LiveSignalSnapshot>>,
) -> bool {
    match req.cmd.as_str() {
        "ping" => {
            reply_ok(
                writer,
                req.id,
                json!({
                    "service": "openflux-daemon",
                    "version": DAEMON_VERSION,
                    "pid": std::process::id(),
                    "capabilities": CAPABILITIES,
                }),
            );
        }
        "status" => {
            reply_ok(
                writer,
                req.id,
                json!({
                    "service": "openflux-daemon",
                    "version": DAEMON_VERSION,
                    "pid": std::process::id(),
                    "workingSetBytes": query_working_set_bytes(),
                    "activeModules": {
                        "watcher": watcher.is_active(),
                        "audio": audio.is_running(),
                        "screen": screen.is_running(),
                        "lighting": lighting.is_running(),
                    },
                    "watcherConfig": watcher.config(),
                    "audioState": audio.state(),
                    "screenState": screen.state(),
                    "lightingState": lighting.state(),
                    "batteryCount": battery.count(),
                }),
            );
        }
        "watcher.configure" => {
            let cfg: WatcherConfig = serde_json::from_value(req.payload).unwrap_or_default();
            let out_w = writer.clone();
            watcher.configure(cfg.clone(), move |ev| {
                write_json_line(&out_w, &ev);
            });
            reply_ok(
                writer,
                req.id,
                json!({
                    "active": watcher.is_active(),
                    "config": cfg,
                }),
            );
        }
        "audio.list_devices" => match list_audio_devices() {
            Ok(catalog) => match serde_json::to_value(catalog) {
                Ok(val) => reply_ok(writer, req.id, val),
                Err(e) => reply_err(writer, req.id, e.to_string()),
            },
            Err(err) => reply_err(writer, req.id, err),
        },
        "audio.start" => {
            let mode = req
                .payload
                .get("mode")
                .and_then(|v| v.as_str())
                .unwrap_or("render_loopback")
                .to_string();
            let device_id = req
                .payload
                .get("deviceId")
                .and_then(|v| v.as_str())
                .unwrap_or("default")
                .to_string();
            let pid = req
                .payload
                .get("pid")
                .and_then(|v| v.as_u64())
                .unwrap_or(0) as u32;
            let fps = req
                .payload
                .get("fps")
                .and_then(|v| v.as_u64())
                .unwrap_or(30) as u32;
            let opts = AudioStartOptions {
                mode,
                device_id,
                pid,
                fps,
            };
            let out_w = writer.clone();
            let sig_ref = signals.clone();
            match audio.start(opts, move |ev| {
                if let (Some(bands_val), Ok(mut sig)) = (ev.get("bands").and_then(|v| v.as_array()), sig_ref.lock()) {
                    let mut bands = [0.0f32; 16];
                    for (i, item) in bands_val.iter().take(16).enumerate() {
                        bands[i] = item.as_f64().unwrap_or(0.0) as f32;
                    }
                    let energy = ev.get("energy").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                    let beat = ev.get("beat").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                    sig.update_audio(&bands, energy, beat);
                }
                write_json_line(&out_w, &ev);
            }) {
                Ok(st) => reply_ok(writer, req.id, json!(st)),
                Err(err) => reply_err(writer, req.id, err),
            }
        }
        "audio.stop" => {
            audio.stop();
            reply_ok(writer, req.id, json!({ "running": false }));
        }
        "screen.list_displays" => {
            let displays = list_displays();
            reply_ok(writer, req.id, json!({ "displays": displays }));
        }
        "screen.start" => {
            let display_index = req
                .payload
                .get("displayIndex")
                .and_then(|v| v.as_u64())
                .unwrap_or(0) as usize;
            let device_name = req
                .payload
                .get("deviceName")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let fps = req
                .payload
                .get("fps")
                .and_then(|v| v.as_u64())
                .unwrap_or(20) as u32;
            let width = req
                .payload
                .get("width")
                .and_then(|v| v.as_u64())
                .unwrap_or(32) as u32;
            let height = req
                .payload
                .get("height")
                .and_then(|v| v.as_u64())
                .unwrap_or(18) as u32;
            let opts = ScreenStartOptions {
                display_index,
                device_name,
                fps,
                width,
                height,
            };
            let out_w = writer.clone();
            let sig_ref = signals.clone();
            match screen.start(opts, move |ev| {
                if let (Some(b64), Some(w), Some(h)) = (
                    ev.get("rgbBase64").and_then(|v| v.as_str()),
                    ev.get("width").and_then(|v| v.as_u64()),
                    ev.get("height").and_then(|v| v.as_u64()),
                ) {
                    if let (Some(rgb), Ok(mut sig)) = (decode_base64(b64), sig_ref.lock()) {
                        sig.update_screen(w as usize, h as usize, rgb);
                    }
                }
                write_json_line(&out_w, &ev);
            }) {
                Ok(st) => reply_ok(writer, req.id, json!(st)),
                Err(err) => reply_err(writer, req.id, err),
            }
        }
        "screen.stop" => {
            screen.stop();
            reply_ok(writer, req.id, json!({ "running": false }));
        }
        "lighting.configure" => {
            let cfg: HeadlessLightingConfig = serde_json::from_value(req.payload).unwrap_or_default();
            lighting.configure(cfg);
            reply_ok(writer, req.id, json!(lighting.state()));
        }
        "lighting.set_headless" => {
            let active = req
                .payload
                .get("active")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let st = lighting.set_headless(active);
            reply_ok(writer, req.id, json!(st));
        }
        "lighting.stop" => {
            lighting.stop();
            reply_ok(writer, req.id, json!(lighting.state()));
        }
        "battery.configure" => {
            let cfg: BatteryConfig = serde_json::from_value(req.payload).unwrap_or_default();
            battery.configure(cfg);
            reply_ok(writer, req.id, json!({ "count": battery.count() }));
        }
        "battery.update" => {
            let devices: Vec<BatteryDeviceInput> = req
                .payload
                .get("devices")
                .cloned()
                .and_then(|v| serde_json::from_value(v).ok())
                .unwrap_or_default();
            let alerts = battery.update_devices(devices, None);
            for alert in &alerts {
                write_json_line(
                    writer,
                    &json!({
                        "type": "battery.alert",
                        "deviceKey": alert.device_key,
                        "name": alert.name,
                        "percent": alert.percent,
                        "severity": alert.severity,
                    }),
                );
            }
            reply_ok(writer, req.id, json!({ "count": battery.count(), "alerts": alerts }));
        }
        "battery.get_snapshot" => {
            reply_ok(writer, req.id, json!({ "devices": battery.snapshot(None) }));
        }
        "hid.enumerate" => match hid::handle_enumerate(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "hid.send_feature_report" => match hid::handle_send_feature(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "hid.get_feature_report" => match hid::handle_get_feature(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "hid.exchange_feature_report" => match hid::handle_exchange_feature(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "hid.send_output_report" => match hid::handle_send_output(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "hid.read_input_report" => match hid::handle_read_input(&req.payload) {
            Ok(data) => reply_ok(writer, req.id, data),
            Err(err) => reply_err(writer, req.id, err),
        },
        "quit" => {
            lighting.stop();
            screen.stop();
            audio.stop();
            watcher.stop();
            reply_ok(writer, req.id, json!({ "bye": true }));
            return true;
        }
        other => {
            reply_err(writer, req.id, format!("Unknown command: {}", other));
        }
    }
    false
}

fn main() {
    let stdout = Arc::new(Mutex::new(BufWriter::new(io::stdout())));
    let signals = Arc::new(Mutex::new(LiveSignalSnapshot::default()));
    let mut watcher = WatcherHandle::new();
    let mut audio = AudioCaptureHandle::new();
    let mut screen = ScreenCaptureHandle::new();
    let mut lighting = HeadlessLightingHandle::new(signals.clone());
    let mut battery = BatteryStore::new();

    write_json_line(
        &stdout,
        &json!({
            "type": "ready",
            "service": "openflux-daemon",
            "version": DAEMON_VERSION,
            "pid": std::process::id(),
            "capabilities": CAPABILITIES,
        }),
    );

    let stdin = io::stdin();
    for line_res in stdin.lock().lines() {
        let Ok(line) = line_res else {
            break;
        };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        match serde_json::from_str::<DaemonRequest>(trimmed) {
            Ok(req) => {
                if handle_command(
                    req,
                    &stdout,
                    &mut watcher,
                    &mut audio,
                    &mut screen,
                    &mut lighting,
                    &mut battery,
                    &signals,
                ) {
                    break;
                }
            }
            Err(err) => {
                reply_err(&stdout, None, format!("Invalid JSON command: {}", err));
            }
        }
    }

    lighting.stop();
    screen.stop();
    audio.stop();
    watcher.stop();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn capabilities_cover_watcher_and_audio() {
        assert!(CAPABILITIES.contains(&"watcher.foreground"));
        assert!(CAPABILITIES.contains(&"watcher.anticheat"));
        assert!(CAPABILITIES.contains(&"audio.render_loopback"));
        assert!(CAPABILITIES.contains(&"audio.process_loopback"));
        assert!(CAPABILITIES.contains(&"audio.fft16_stereo"));
        assert!(CAPABILITIES.contains(&"screen.displays"));
        assert!(CAPABILITIES.contains(&"screen.capture_dxgi"));
        assert!(CAPABILITIES.contains(&"screen.capture_gdi"));
        assert!(CAPABILITIES.contains(&"lighting.headless_synth"));
        assert!(CAPABILITIES.contains(&"lighting.openrgb_tcp"));
        assert!(CAPABILITIES.contains(&"battery.cache"));
        assert!(CAPABILITIES.contains(&"battery.low_alerts"));
        assert!(CAPABILITIES.contains(&"hid.enumerate"));
        assert!(CAPABILITIES.contains(&"hid.feature_report"));
        assert!(CAPABILITIES.contains(&"hid.vendor_io"));
    }

    #[test]
    fn parse_request_handles_minimal_and_full_payload() {
        let min: DaemonRequest = serde_json::from_str(r#"{"cmd":"ping"}"#).unwrap();
        assert_eq!(min.cmd, "ping");
        assert!(min.id.is_none());

        let full: DaemonRequest =
            serde_json::from_str(r#"{"id":7,"cmd":"audio.start","payload":{"mode":"process_loopback","pid":1234}}"#)
                .unwrap();
        assert_eq!(full.cmd, "audio.start");
        assert_eq!(full.id, Some(Value::from(7)));
        assert_eq!(full.payload.get("pid").and_then(|v| v.as_u64()), Some(1234));
    }
}
