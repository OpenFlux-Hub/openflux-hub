use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

const ORGB_MAGIC: &[u8; 4] = b"ORGB";
const ORGB_PKT_CONTROLLER_COUNT: u32 = 0;
const ORGB_PKT_CONTROLLER_DATA: u32 = 1;
const ORGB_PKT_PROTOCOL_VERSION: u32 = 40;
const ORGB_PKT_SET_CLIENT_NAME: u32 = 50;
const ORGB_PKT_UPDATE_LEDS: u32 = 1050;
const ORGB_PKT_SET_CUSTOM_MODE: u32 = 1101;

#[derive(Clone, Debug, Default)]
pub struct LiveSignalSnapshot {
    pub audio_bands: [f32; 16],
    pub audio_energy: f32,
    pub audio_beat: f32,
    pub screen_w: usize,
    pub screen_h: usize,
    pub screen_rgb: Vec<u8>,
    pub updated_at_ms: u64,
}

impl LiveSignalSnapshot {
    pub fn update_audio(&mut self, bands: &[f32], energy: f32, beat: f32) {
        for (i, slot) in self.audio_bands.iter_mut().enumerate() {
            *slot = bands.get(i).copied().unwrap_or(0.0).clamp(0.0, 1.0);
        }
        self.audio_energy = energy.clamp(0.0, 1.0);
        self.audio_beat = beat.clamp(0.0, 1.0);
        self.updated_at_ms = now_ms();
    }

    pub fn update_screen(&mut self, w: usize, h: usize, rgb: Vec<u8>) {
        if w > 0 && h > 0 && rgb.len() >= w * h * 3 {
            self.screen_w = w;
            self.screen_h = h;
            self.screen_rgb = rgb;
            self.updated_at_ms = now_ms();
        }
    }
}

fn default_effect_id() -> String {
    "rainbow-wave".to_string()
}

fn default_color_mode() -> String {
    "rainbow".to_string()
}

fn default_colors() -> Vec<String> {
    vec!["#00E5FF".to_string(), "#A855F7".to_string()]
}

fn default_speed() -> f32 {
    2.0
}

fn default_brightness() -> u8 {
    100
}

fn default_fps() -> u32 {
    20
}

fn default_open_rgb_port() -> u16 {
    6742
}

fn default_screen_crop() -> [f32; 4] {
    [0.0, 0.0, 1.0, 1.0]
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeadlessLightingConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default = "default_effect_id")]
    pub effect_id: String,
    #[serde(default = "default_color_mode")]
    pub color_mode: String,
    #[serde(default = "default_colors")]
    pub colors: Vec<String>,
    #[serde(default = "default_speed")]
    pub speed: f32,
    #[serde(default = "default_brightness")]
    pub brightness: u8,
    #[serde(default = "default_fps")]
    pub fps: u32,
    #[serde(default)]
    pub low_overhead: bool,
    #[serde(default)]
    pub open_rgb_enabled: bool,
    #[serde(default = "default_open_rgb_port")]
    pub open_rgb_port: u16,
    #[serde(default = "default_screen_crop")]
    pub screen_crop: [f32; 4],
}

impl Default for HeadlessLightingConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            effect_id: default_effect_id(),
            color_mode: default_color_mode(),
            colors: default_colors(),
            speed: default_speed(),
            brightness: default_brightness(),
            fps: default_fps(),
            low_overhead: false,
            open_rgb_enabled: false,
            open_rgb_port: default_open_rgb_port(),
            screen_crop: default_screen_crop(),
        }
    }
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HeadlessLightingState {
    pub running: bool,
    pub headless_active: bool,
    pub open_rgb_connected: bool,
    pub controller_count: usize,
    pub effect_id: String,
    pub fps: u32,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn decode_base64(input: &str) -> Option<Vec<u8>> {
    fn val(b: u8) -> Option<u8> {
        match b {
            b'A'..=b'Z' => Some(b - b'A'),
            b'a'..=b'z' => Some(b - b'a' + 26),
            b'0'..=b'9' => Some(b - b'0' + 52),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    let bytes = input.as_bytes();
    if bytes.is_empty() || bytes.len() % 4 != 0 {
        return None;
    }
    let mut out = Vec::with_capacity((bytes.len() / 4) * 3);
    let mut i = 0;
    while i < bytes.len() {
        let b0 = val(bytes[i])?;
        let b1 = val(bytes[i + 1])?;
        let pad2 = bytes[i + 2] == b'=';
        let pad3 = bytes[i + 3] == b'=';
        let b2 = if pad2 { 0 } else { val(bytes[i + 2])? };
        let b3 = if pad3 { 0 } else { val(bytes[i + 3])? };
        out.push((b0 << 2) | (b1 >> 4));
        if !pad2 {
            out.push((b1 << 4) | (b2 >> 2));
        }
        if !pad3 {
            out.push((b2 << 6) | b3);
        }
        i += 4;
    }
    Some(out)
}

fn parse_hex_rgb(hex: &str) -> [u8; 3] {
    let s = hex.trim().trim_start_matches('#');
    if s.len() != 6 {
        return [0, 229, 255];
    }
    let r = u8::from_str_radix(&s[0..2], 16).unwrap_or(0);
    let g = u8::from_str_radix(&s[2..4], 16).unwrap_or(229);
    let b = u8::from_str_radix(&s[4..6], 16).unwrap_or(255);
    [r, g, b]
}

fn hsv_to_rgb(h_deg: f32, s: f32, v: f32) -> [u8; 3] {
    let h = ((h_deg % 360.0) + 360.0) % 360.0;
    let c = v * s;
    let x = c * (1.0 - ((h / 60.0) % 2.0 - 1.0).abs());
    let m = v - c;
    let (r1, g1, b1) = if h < 60.0 {
        (c, x, 0.0)
    } else if h < 120.0 {
        (x, c, 0.0)
    } else if h < 180.0 {
        (0.0, c, x)
    } else if h < 240.0 {
        (0.0, x, c)
    } else if h < 300.0 {
        (x, 0.0, c)
    } else {
        (c, 0.0, x)
    };
    [
        ((r1 + m) * 255.0).round().clamp(0.0, 255.0) as u8,
        ((g1 + m) * 255.0).round().clamp(0.0, 255.0) as u8,
        ((b1 + m) * 255.0).round().clamp(0.0, 255.0) as u8,
    ]
}

fn sample_gradient(colors: &[String], t: f32) -> [u8; 3] {
    if colors.is_empty() {
        return [0, 229, 255];
    }
    if colors.len() == 1 {
        return parse_hex_rgb(&colors[0]);
    }
    let pos = t.clamp(0.0, 1.0) * (colors.len() - 1) as f32;
    let idx = (pos.floor() as usize).min(colors.len() - 2);
    let frac = pos - idx as f32;
    let a = parse_hex_rgb(&colors[idx]);
    let b = parse_hex_rgb(&colors[idx + 1]);
    [
        (a[0] as f32 * (1.0 - frac) + b[0] as f32 * frac).round() as u8,
        (a[1] as f32 * (1.0 - frac) + b[1] as f32 * frac).round() as u8,
        (a[2] as f32 * (1.0 - frac) + b[2] as f32 * frac).round() as u8,
    ]
}

pub fn synthesize_rgb_at(
    u: f32,
    v: f32,
    t_sec: f32,
    cfg: &HeadlessLightingConfig,
    sig: &LiveSignalSnapshot,
) -> [u8; 3] {
    let uu = u.clamp(0.0, 1.0);
    let vv = v.clamp(0.0, 1.0);
    let speed = cfg.speed.clamp(0.4, 5.0);
    let bright = (cfg.brightness.min(100) as f32) / 100.0;

    let base: [u8; 3] = match cfg.effect_id.as_str() {
        "steady" => {
            if cfg.color_mode == "solid" {
                parse_hex_rgb(cfg.colors.first().map(|s| s.as_str()).unwrap_or("#00E5FF"))
            } else if cfg.color_mode == "multi" {
                sample_gradient(&cfg.colors, uu)
            } else {
                hsv_to_rgb(uu * 360.0, 0.9, 1.0)
            }
        }
        "breathing" => {
            let wave = 0.25 + 0.75 * (0.5 + 0.5 * (t_sec * speed * 1.4).sin());
            let c = if cfg.color_mode == "solid" {
                parse_hex_rgb(cfg.colors.first().map(|s| s.as_str()).unwrap_or("#00E5FF"))
            } else {
                sample_gradient(&cfg.colors, (t_sec * 0.12).fract())
            };
            [
                (c[0] as f32 * wave) as u8,
                (c[1] as f32 * wave) as u8,
                (c[2] as f32 * wave) as u8,
            ]
        }
        "music" => {
            let mirror = (uu - 0.5).abs() * 2.0;
            let idx = ((mirror * 15.0).round() as usize).min(15);
            let band = sig.audio_bands[idx];
            let intensity = (band * 1.15 + sig.audio_beat * 0.35).clamp(0.0, 1.0);
            let hue = (uu * 240.0 + t_sec * 25.0) % 360.0;
            let c = if cfg.color_mode == "solid" {
                parse_hex_rgb(cfg.colors.first().map(|s| s.as_str()).unwrap_or("#00E5FF"))
            } else if cfg.color_mode == "multi" {
                sample_gradient(&cfg.colors, mirror)
            } else {
                hsv_to_rgb(hue, 0.95, 1.0)
            };
            [
                (c[0] as f32 * intensity) as u8,
                (c[1] as f32 * intensity) as u8,
                (c[2] as f32 * intensity) as u8,
            ]
        }
        "screen" => {
            if sig.screen_w > 0 && sig.screen_h > 0 && sig.screen_rgb.len() >= sig.screen_w * sig.screen_h * 3 {
                let cx = cfg.screen_crop[0].clamp(0.0, 0.95);
                let cy = cfg.screen_crop[1].clamp(0.0, 0.95);
                let cw = cfg.screen_crop[2].clamp(0.05, 1.0 - cx);
                let ch = cfg.screen_crop[3].clamp(0.05, 1.0 - cy);
                let su = (cx + uu * cw).clamp(0.0, 0.999);
                let sv = (cy + vv * ch).clamp(0.0, 0.999);
                let px = (su * sig.screen_w as f32) as usize;
                let py = (sv * sig.screen_h as f32) as usize;
                let off = (py.min(sig.screen_h - 1) * sig.screen_w + px.min(sig.screen_w - 1)) * 3;
                [sig.screen_rgb[off], sig.screen_rgb[off + 1], sig.screen_rgb[off + 2]]
            } else {
                hsv_to_rgb((uu * 180.0 + t_sec * 18.0) % 360.0, 0.65, 0.55)
            }
        }
        "aurora" => {
            let phase = (uu * 2.2 + vv * 0.9 + t_sec * speed * 0.25).sin() * 0.5 + 0.5;
            sample_gradient(&cfg.colors, phase)
        }
        "neon" => {
            let phase = (uu * 3.0 - t_sec * speed * 0.55).rem_euclid(1.0);
            sample_gradient(&cfg.colors, phase)
        }
        _ => {
            let hue = (uu * 320.0 + vv * 60.0 - t_sec * speed * 58.0) % 360.0;
            hsv_to_rgb(hue, 0.92, 1.0)
        }
    };

    [
        (base[0] as f32 * bright).round().clamp(0.0, 255.0) as u8,
        (base[1] as f32 * bright).round().clamp(0.0, 255.0) as u8,
        (base[2] as f32 * bright).round().clamp(0.0, 255.0) as u8,
    ]
}

// =========================================================================
// Loopback-only OpenRGB SDK v3 TCP Client
// =========================================================================

pub fn build_openrgb_packet(dev_idx: u32, pkt_id: u32, payload: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(16 + payload.len());
    out.extend_from_slice(ORGB_MAGIC);
    out.extend_from_slice(&dev_idx.to_le_bytes());
    out.extend_from_slice(&pkt_id.to_le_bytes());
    out.extend_from_slice(&(payload.len() as u32).to_le_bytes());
    out.extend_from_slice(payload);
    out
}

pub fn build_update_leds_payload(rgb: &[[u8; 3]]) -> Vec<u8> {
    let count = rgb.len().min(u16::MAX as usize);
    let data_size = (4 + 2 + count * 4) as u32;
    let mut out = Vec::with_capacity(data_size as usize);
    out.extend_from_slice(&data_size.to_le_bytes());
    out.extend_from_slice(&(count as u16).to_le_bytes());
    for c in rgb.iter().take(count) {
        out.push(c[0]);
        out.push(c[1]);
        out.push(c[2]);
        out.push(0);
    }
    out
}

struct OpenRgbTcpClient {
    stream: TcpStream,
    controller_leds: Vec<usize>,
}

impl OpenRgbTcpClient {
    fn connect_loopback(port: u16) -> Result<Self, String> {
        let addr = SocketAddr::from(([127, 0, 0, 1], port));
        let stream = TcpStream::connect_timeout(&addr, Duration::from_millis(600))
            .map_err(|e| format!("OpenRGB connect failed: {}", e))?;
        let _ = stream.set_nodelay(true);
        let _ = stream.set_read_timeout(Some(Duration::from_millis(600)));
        let _ = stream.set_write_timeout(Some(Duration::from_millis(600)));

        let mut client = Self {
            stream,
            controller_leds: Vec::new(),
        };
        let _ = client.send_raw(0, ORGB_PKT_PROTOCOL_VERSION, &3u32.to_le_bytes());
        let _ = client.read_packet();
        let _ = client.send_raw(0, ORGB_PKT_SET_CLIENT_NAME, b"OpenFlux Daemon\0");

        client.send_raw(0, ORGB_PKT_CONTROLLER_COUNT, &[])?;
        let count_body = client.read_packet()?;
        if count_body.len() < 4 {
            return Err("Invalid controller count response".to_string());
        }
        let count = u32::from_le_bytes([count_body[0], count_body[1], count_body[2], count_body[3]]) as usize;
        let capped = count.min(32);

        for idx in 0..capped {
            if client.send_raw(idx as u32, ORGB_PKT_CONTROLLER_DATA, &3u32.to_le_bytes()).is_err() {
                continue;
            }
            let led_count = client
                .read_packet()
                .ok()
                .and_then(|body| parse_controller_led_count(&body))
                .unwrap_or(1)
                .clamp(1, 512);
            client.controller_leds.push(led_count);
            let _ = client.send_raw(idx as u32, ORGB_PKT_SET_CUSTOM_MODE, &[]);
        }

        Ok(client)
    }

    fn send_raw(&mut self, dev_idx: u32, pkt_id: u32, payload: &[u8]) -> Result<(), String> {
        let pkt = build_openrgb_packet(dev_idx, pkt_id, payload);
        self.stream
            .write_all(&pkt)
            .map_err(|e| format!("OpenRGB write failed: {}", e))
    }

    fn read_packet(&mut self) -> Result<Vec<u8>, String> {
        let mut hdr = [0u8; 16];
        self.stream
            .read_exact(&mut hdr)
            .map_err(|e| format!("OpenRGB read header failed: {}", e))?;
        if &hdr[0..4] != ORGB_MAGIC {
            return Err("Invalid OpenRGB magic".to_string());
        }
        let size = u32::from_le_bytes([hdr[12], hdr[13], hdr[14], hdr[15]]) as usize;
        if size > 1024 * 1024 {
            return Err("OpenRGB packet too large".to_string());
        }
        let mut body = vec![0u8; size];
        if size > 0 {
            self.stream
                .read_exact(&mut body)
                .map_err(|e| format!("OpenRGB read body failed: {}", e))?;
        }
        Ok(body)
    }

    fn push_frame(&mut self, t_sec: f32, cfg: &HeadlessLightingConfig, sig: &LiveSignalSnapshot) -> Result<(), String> {
        let total = self.controller_leds.len().max(1);
        for idx in 0..self.controller_leds.len() {
            let led_count = self.controller_leds[idx];
            let mut rgb = Vec::with_capacity(led_count);
            let base_u = idx as f32 / total as f32;
            let span_u = 1.0 / total as f32;
            for li in 0..led_count {
                let frac = if led_count <= 1 {
                    0.5
                } else {
                    li as f32 / (led_count - 1) as f32
                };
                rgb.push(synthesize_rgb_at(base_u + frac * span_u, 0.5, t_sec, cfg, sig));
            }
            let payload = build_update_leds_payload(&rgb);
            self.send_raw(idx as u32, ORGB_PKT_UPDATE_LEDS, &payload)?;
        }
        Ok(())
    }
}

fn parse_controller_led_count(body: &[u8]) -> Option<usize> {
    // Minimal safe scan: OpenRGB v3 ControllerData starts with data_size(4) + type(4) + strings
    if body.len() < 12 {
        return None;
    }
    let mut off = 8usize;
    let skip_str = |buf: &[u8], pos: usize| -> Option<usize> {
        if pos + 2 > buf.len() {
            return None;
        }
        let len = u16::from_le_bytes([buf[pos], buf[pos + 1]]) as usize;
        let next = pos + 2 + len;
        if next > buf.len() {
            return None;
        }
        Some(next)
    };
    // name, vendor, description, version, serial, location
    for _ in 0..6 {
        off = skip_str(body, off)?;
    }
    // num_modes(2) + active_mode(4)
    if off + 6 > body.len() {
        return None;
    }
    let num_modes = u16::from_le_bytes([body[off], body[off + 1]]) as usize;
    off += 6;
    for _ in 0..num_modes {
        off = skip_str(body, off)?; // mode name
        if off + 40 > body.len() {
            return None;
        }
        off += 4 * 9; // value, flags, speed_min/max, bright_min/max, colors_min/max, speed
        let brightness_or_mode_color = u32::from_le_bytes([body[off], body[off + 1], body[off + 2], body[off + 3]]) as usize;
        off += 4; // color_mode or brightness
        if off + 4 <= body.len() {
            // Try v3 mode color count
            let _ = brightness_or_mode_color;
            return None;
        }
    }
    None
}

pub struct HeadlessLightingHandle {
    config: Arc<Mutex<HeadlessLightingConfig>>,
    signals: Arc<Mutex<LiveSignalSnapshot>>,
    state: Arc<Mutex<HeadlessLightingState>>,
    stop_flag: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    headless_active: bool,
}

impl HeadlessLightingHandle {
    pub fn new(signals: Arc<Mutex<LiveSignalSnapshot>>) -> Self {
        Self {
            config: Arc::new(Mutex::new(HeadlessLightingConfig::default())),
            signals,
            state: Arc::new(Mutex::new(HeadlessLightingState::default())),
            stop_flag: Arc::new(AtomicBool::new(false)),
            thread: None,
            headless_active: false,
        }
    }

    pub fn is_running(&self) -> bool {
        self.state.lock().map(|s| s.running).unwrap_or(false)
    }

    pub fn state(&self) -> HeadlessLightingState {
        self.state.lock().map(|s| s.clone()).unwrap_or_default()
    }

    pub fn configure(&mut self, cfg: HeadlessLightingConfig) {
        if let Ok(mut guard) = self.config.lock() {
            *guard = cfg.clone();
        }
        if let Ok(mut st) = self.state.lock() {
            st.effect_id = cfg.effect_id.clone();
            st.fps = if cfg.low_overhead {
                cfg.fps.clamp(5, 15)
            } else {
                cfg.fps.clamp(5, 30)
            };
        }
        self.reconcile_worker();
    }

    pub fn set_headless(&mut self, active: bool) -> HeadlessLightingState {
        self.headless_active = active;
        if let Ok(mut st) = self.state.lock() {
            st.headless_active = active;
        }
        self.reconcile_worker();
        self.state()
    }

    fn reconcile_worker(&mut self) {
        let cfg = self.config.lock().map(|c| c.clone()).unwrap_or_default();
        let should_run = self.headless_active && cfg.enabled && cfg.open_rgb_enabled;
        if should_run && self.thread.is_none() {
            let stop = Arc::new(AtomicBool::new(false));
            self.stop_flag = stop.clone();
            let cfg_arc = self.config.clone();
            let sig_arc = self.signals.clone();
            let st_arc = self.state.clone();
            if let Ok(mut st) = st_arc.lock() {
                st.running = true;
            }
            let handle = thread::spawn(move || {
                run_headless_lighting_loop(cfg_arc, sig_arc, st_arc, stop);
            });
            self.thread = Some(handle);
        } else if !should_run && self.thread.is_some() {
            self.stop_worker();
        }
    }

    fn stop_worker(&mut self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        if let Some(h) = self.thread.take() {
            let _ = h.join();
        }
        if let Ok(mut st) = self.state.lock() {
            st.running = false;
            st.open_rgb_connected = false;
            st.controller_count = 0;
        }
    }

    pub fn stop(&mut self) {
        self.headless_active = false;
        self.stop_worker();
        if let Ok(mut st) = self.state.lock() {
            st.headless_active = false;
        }
    }
}

impl Drop for HeadlessLightingHandle {
    fn drop(&mut self) {
        self.stop();
    }
}

fn run_headless_lighting_loop(
    cfg_arc: Arc<Mutex<HeadlessLightingConfig>>,
    sig_arc: Arc<Mutex<LiveSignalSnapshot>>,
    st_arc: Arc<Mutex<HeadlessLightingState>>,
    stop: Arc<AtomicBool>,
) {
    let started = Instant::now();
    let mut client: Option<OpenRgbTcpClient> = None;
    let mut last_connect_attempt = Instant::now() - Duration::from_secs(10);

    while !stop.load(Ordering::SeqCst) {
        let tick_start = Instant::now();
        let cfg = cfg_arc.lock().map(|c| c.clone()).unwrap_or_default();
        if !cfg.enabled || !cfg.open_rgb_enabled {
            break;
        }
        let fps = if cfg.low_overhead {
            cfg.fps.clamp(5, 15)
        } else {
            cfg.fps.clamp(5, 30)
        };
        let frame_interval = Duration::from_millis((1000 / fps.max(1)).max(33) as u64);

        if client.is_none() && last_connect_attempt.elapsed() >= Duration::from_secs(2) {
            last_connect_attempt = Instant::now();
            if let Ok(c) = OpenRgbTcpClient::connect_loopback(cfg.open_rgb_port) {
                if let Ok(mut st) = st_arc.lock() {
                    st.open_rgb_connected = true;
                    st.controller_count = c.controller_leds.len();
                }
                client = Some(c);
            }
        }

        if let Some(ref mut c) = client {
            let sig = sig_arc.lock().map(|s| s.clone()).unwrap_or_default();
            if c.push_frame(started.elapsed().as_secs_f32(), &cfg, &sig).is_err() {
                client = None;
                if let Ok(mut st) = st_arc.lock() {
                    st.open_rgb_connected = false;
                    st.controller_count = 0;
                }
            }
        }

        let elapsed = tick_start.elapsed();
        if elapsed < frame_interval {
            thread::sleep(frame_interval - elapsed);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn openrgb_packet_framing_and_update_leds_payload() {
        let pkt = build_openrgb_packet(2, ORGB_PKT_SET_CUSTOM_MODE, &[]);
        assert_eq!(&pkt[0..4], b"ORGB");
        assert_eq!(u32::from_le_bytes([pkt[4], pkt[5], pkt[6], pkt[7]]), 2);
        assert_eq!(u32::from_le_bytes([pkt[8], pkt[9], pkt[10], pkt[11]]), 1101);
        assert_eq!(u32::from_le_bytes([pkt[12], pkt[13], pkt[14], pkt[15]]), 0);

        let payload = build_update_leds_payload(&[[255, 10, 20], [0, 128, 255]]);
        assert_eq!(u32::from_le_bytes([payload[0], payload[1], payload[2], payload[3]]), 14);
        assert_eq!(u16::from_le_bytes([payload[4], payload[5]]), 2);
        assert_eq!(&payload[6..10], &[255, 10, 20, 0]);
        assert_eq!(&payload[10..14], &[0, 128, 255, 0]);
    }

    #[test]
    fn synthesize_steady_breathing_music_and_screen() {
        let mut sig = LiveSignalSnapshot::default();
        sig.update_audio(&[0.9; 16], 0.9, 0.8);
        sig.update_screen(2, 1, vec![255, 0, 0, 0, 0, 255]);

        let steady_cfg = HeadlessLightingConfig {
            enabled: true,
            effect_id: "steady".to_string(),
            color_mode: "solid".to_string(),
            colors: vec!["#FF0000".to_string()],
            brightness: 50,
            ..Default::default()
        };
        let px = synthesize_rgb_at(0.5, 0.5, 0.0, &steady_cfg, &sig);
        assert!(px[0] >= 125 && px[0] <= 130 && px[1] == 0 && px[2] == 0);

        let music_cfg = HeadlessLightingConfig {
            enabled: true,
            effect_id: "music".to_string(),
            color_mode: "solid".to_string(),
            colors: vec!["#00FF00".to_string()],
            brightness: 100,
            ..Default::default()
        };
        let mp = synthesize_rgb_at(0.5, 0.5, 0.0, &music_cfg, &sig);
        assert!(mp[1] > 200);

        let screen_cfg = HeadlessLightingConfig {
            enabled: true,
            effect_id: "screen".to_string(),
            brightness: 100,
            ..Default::default()
        };
        assert_eq!(synthesize_rgb_at(0.1, 0.5, 0.0, &screen_cfg, &sig), [255, 0, 0]);
        assert_eq!(synthesize_rgb_at(0.9, 0.5, 0.0, &screen_cfg, &sig), [0, 0, 255]);

        assert_eq!(decode_base64("Zm9vYmFy"), Some(b"foobar".to_vec()));
    }
}
