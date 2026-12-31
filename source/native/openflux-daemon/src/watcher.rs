use serde::{Deserialize, Serialize};
use serde_json::json;
use std::ffi::OsString;
use std::os::windows::ffi::OsStringExt;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE, RECT};
use windows_sys::Win32::Graphics::Gdi::{GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CAPITAL, VK_NUMLOCK, VK_SCROLL};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowRect, GetWindowTextW, GetWindowThreadProcessId,
};

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WatcherConfig {
    #[serde(default)]
    pub foreground: bool,
    #[serde(default)]
    pub lock_keys: bool,
    #[serde(default)]
    pub anti_cheat: bool,
    #[serde(default)]
    pub anti_cheat_list: Vec<String>,
}

impl WatcherConfig {
    pub fn any_enabled(&self) -> bool {
        self.foreground || self.lock_keys || self.anti_cheat
    }
}

pub struct WatcherHandle {
    stop_flag: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    config: WatcherConfig,
}

impl WatcherHandle {
    pub fn new() -> Self {
        Self {
            stop_flag: Arc::new(AtomicBool::new(false)),
            thread: None,
            config: WatcherConfig::default(),
        }
    }

    pub fn is_active(&self) -> bool {
        self.thread.is_some() && self.config.any_enabled()
    }

    pub fn config(&self) -> &WatcherConfig {
        &self.config
    }

    pub fn configure<F>(&mut self, cfg: WatcherConfig, emit: F)
    where
        F: Fn(serde_json::Value) + Send + Sync + 'static,
    {
        self.stop();
        self.config = cfg.clone();
        if !cfg.any_enabled() {
            return;
        }
        let stop = Arc::new(AtomicBool::new(false));
        self.stop_flag = stop.clone();
        let emit_arc = Arc::new(Mutex::new(emit));
        let handle = thread::spawn(move || {
            run_watcher_loop(cfg, stop, emit_arc);
        });
        self.thread = Some(handle);
    }

    pub fn stop(&mut self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        if let Some(h) = self.thread.take() {
            let _ = h.join();
        }
    }
}

impl Drop for WatcherHandle {
    fn drop(&mut self) {
        self.stop();
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn run_watcher_loop<F>(cfg: WatcherConfig, stop: Arc<AtomicBool>, emit: Arc<Mutex<F>>)
where
    F: Fn(serde_json::Value) + Send + Sync + 'static,
{
    let mut last_fg_sig = String::new();
    let mut last_caps = get_lock_state(VK_CAPITAL as i32);
    let mut last_num = get_lock_state(VK_NUMLOCK as i32);
    let mut last_scroll = get_lock_state(VK_SCROLL as i32);
    let mut last_ac_matches: Vec<String> = Vec::new();
    let mut tick: u32 = 0;

    let normalized_ac: Vec<String> = cfg
        .anti_cheat_list
        .iter()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .collect();

    while !stop.load(Ordering::Relaxed) {
        if cfg.foreground && (tick % 4 == 0) {
            if let Some(info) = query_foreground_app() {
                let sig = format!("{}|{}|{}", info.pid, info.exe_path, info.title);
                if sig != last_fg_sig {
                    last_fg_sig = sig;
                    if let Ok(guard) = emit.lock() {
                        guard(json!({
                            "type": "watcher.foreground",
                            "pid": info.pid,
                            "exe": info.exe_name,
                            "path": info.exe_path,
                            "title": info.title,
                            "fullscreen": info.fullscreen,
                            "ts": now_ms(),
                        }));
                    }
                }
            }
        }

        if cfg.lock_keys {
            let caps = get_lock_state(VK_CAPITAL as i32);
            let num = get_lock_state(VK_NUMLOCK as i32);
            let scroll = get_lock_state(VK_SCROLL as i32);
            let pairs = [
                ("CapsLock", caps, &mut last_caps),
                ("NumLock", num, &mut last_num),
                ("ScrollLock", scroll, &mut last_scroll),
            ];
            for (name, cur, prev) in pairs {
                if cur != *prev {
                    *prev = cur;
                    if let Ok(guard) = emit.lock() {
                        guard(json!({
                            "type": "watcher.lock_key",
                            "key": name,
                            "active": cur,
                            "ts": now_ms(),
                        }));
                    }
                }
            }
        }

        if cfg.anti_cheat && !normalized_ac.is_empty() && (tick % 20 == 0) {
            let mut matches = scan_matching_processes(&normalized_ac);
            matches.sort();
            if matches != last_ac_matches {
                last_ac_matches = matches.clone();
                if let Ok(guard) = emit.lock() {
                    guard(json!({
                        "type": "watcher.anticheat",
                        "active": !matches.is_empty(),
                        "processes": matches,
                        "ts": now_ms(),
                    }));
                }
            }
        }

        tick = tick.wrapping_add(1);
        thread::sleep(Duration::from_millis(80));
    }
}

struct ForegroundInfo {
    pid: u32,
    exe_name: String,
    exe_path: String,
    title: String,
    fullscreen: bool,
}

fn get_lock_state(vk: i32) -> bool {
    unsafe { (GetKeyState(vk) & 1) != 0 }
}

fn query_foreground_app() -> Option<ForegroundInfo> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd == 0 {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let mut title_buf = [0u16; 512];
        let tlen = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
        let title = if tlen > 0 {
            OsString::from_wide(&title_buf[..tlen as usize])
                .to_string_lossy()
                .trim()
                .to_string()
        } else {
            String::new()
        };

        let exe_path = query_process_image_path(pid).unwrap_or_default();
        let exe_name = exe_path
            .rsplit(['\\', '/'])
            .next()
            .unwrap_or("")
            .to_string();

        let mut win_rect = RECT {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        };
        let mut fullscreen = false;
        if GetWindowRect(hwnd, &mut win_rect) != 0 {
            let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
            if hmon != 0 {
                let mut mi = MONITORINFO {
                    cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                    rcMonitor: RECT {
                        left: 0,
                        top: 0,
                        right: 0,
                        bottom: 0,
                    },
                    rcWork: RECT {
                        left: 0,
                        top: 0,
                        right: 0,
                        bottom: 0,
                    },
                    dwFlags: 0,
                };
                if GetMonitorInfoW(hmon, &mut mi) != 0 {
                    fullscreen = win_rect.left <= mi.rcMonitor.left
                        && win_rect.top <= mi.rcMonitor.top
                        && win_rect.right >= mi.rcMonitor.right
                        && win_rect.bottom >= mi.rcMonitor.bottom;
                }
            }
        }

        Some(ForegroundInfo {
            pid,
            exe_name,
            exe_path,
            title,
            fullscreen,
        })
    }
}

pub fn query_process_image_path(pid: u32) -> Option<String> {
    if pid == 0 {
        return None;
    }
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle == 0 {
            return None;
        }
        let mut buf = [0u16; 1024];
        let mut size = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut size);
        CloseHandle(handle);
        if ok == 0 || size == 0 {
            return None;
        }
        Some(
            OsString::from_wide(&buf[..size as usize])
                .to_string_lossy()
                .to_string(),
        )
    }
}

fn scan_matching_processes(targets_lower: &[String]) -> Vec<String> {
    let mut found = Vec::new();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE || snap == 0 {
            return found;
        }
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            cntUsage: 0,
            th32ProcessID: 0,
            th32DefaultHeapID: 0,
            th32ModuleID: 0,
            cntThreads: 0,
            th32ParentProcessID: 0,
            pcPriClassBase: 0,
            dwFlags: 0,
            szExeFile: [0u16; 260],
        };
        if Process32FirstW(snap, &mut entry) != 0 {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let exe = OsString::from_wide(&entry.szExeFile[..len])
                    .to_string_lossy()
                    .to_ascii_lowercase();
                if targets_lower.iter().any(|t| *t == exe) && !found.contains(&exe) {
                    found.push(exe);
                }
                if Process32NextW(snap, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
    }
    found
}
