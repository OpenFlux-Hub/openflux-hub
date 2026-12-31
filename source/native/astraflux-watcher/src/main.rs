#![windows_subsystem = "windows"]

use std::cell::RefCell;
use std::collections::{HashMap, HashSet};
use std::env;
use std::ffi::c_void;
use std::fs;
use std::io::{self, BufRead, Write};
use std::path::{Path, PathBuf};
use std::ptr;
use std::sync::atomic::{AtomicU32, Ordering};
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};

// ============================================================================
// Win32 FFI Declarations (Zero external crates)
// ============================================================================

type HWND = *mut c_void;
type HANDLE = *mut c_void;
type HMONITOR = *mut c_void;
type HWINEVENTHOOK = *mut c_void;
type HKEY = isize;

type WinEventProc = unsafe extern "system" fn(
    h_win_event_hook: HWINEVENTHOOK,
    event: u32,
    hwnd: HWND,
    id_object: i32,
    id_child: i32,
    id_event_thread: u32,
    dwms_event_time: u32,
);

type EnumWindowsProc = unsafe extern "system" fn(hwnd: HWND, l_param: isize) -> i32;
type WndProc = unsafe extern "system" fn(hwnd: HWND, msg: u32, w_param: usize, l_param: isize) -> isize;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct FILETIME {
    dw_low_date_time: u32,
    dw_high_date_time: u32,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct POINT {
    x: i32,
    y: i32,
}

#[repr(C)]
struct MSG {
    hwnd: HWND,
    message: u32,
    w_param: usize,
    l_param: isize,
    time: u32,
    pt: POINT,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct RECT {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}

#[repr(C)]
struct MONITORINFOEXW {
    cb_size: u32,
    rc_monitor: RECT,
    rc_work: RECT,
    dw_flags: u32,
    sz_device: [u16; 32],
}

#[repr(C)]
struct DEVMODEW {
    dm_device_name: [u16; 32],
    dm_spec_version: u16,
    dm_driver_version: u16,
    dm_size: u16,
    dm_driver_extra: u16,
    dm_fields: u32,
    dm_position_x: i32,
    dm_position_y: i32,
    dm_display_orientation: u32,
    dm_display_fixed_output: u32,
    dm_color: i16,
    dm_duplex: i16,
    dm_y_resolution: i16,
    dm_tt_option: i16,
    dm_collate: i16,
    dm_form_name: [u16; 32],
    dm_log_pixels: u16,
    dm_bits_per_pel: u32,
    dm_pels_width: u32,
    dm_pels_height: u32,
    dm_display_flags: u32,
    dm_display_frequency: u32,
    dm_icm_method: u32,
    dm_icm_intent: u32,
    dm_media_type: u32,
    dm_dither_type: u32,
    dm_reserved1: u32,
    dm_reserved2: u32,
    dm_panning_width: u32,
    dm_panning_height: u32,
}

#[repr(C)]
struct WNDCLASSEXW {
    cb_size: u32,
    style: u32,
    lpfn_wnd_proc: WndProc,
    cb_cls_extra: i32,
    cb_wnd_extra: i32,
    h_instance: HANDLE,
    h_icon: HANDLE,
    h_cursor: HANDLE,
    hbr_background: HANDLE,
    lpsz_menu_name: *const u16,
    lpsz_class_name: *const u16,
    h_icon_sm: HANDLE,
}

#[repr(C)]
struct RAWINPUTDEVICE {
    us_usage_page: u16,
    us_usage: u16,
    dw_flags: u32,
    hwnd_target: HWND,
}

#[repr(C)]
struct RAWINPUTHEADER {
    dw_type: u32,
    dw_size: u32,
    h_device: HANDLE,
    w_param: usize,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct RAWKEYBOARD {
    make_code: u16,
    flags: u16,
    reserved: u16,
    v_key: u16,
    message: u32,
    extra_information: u32,
}

#[repr(C)]
struct RAWINPUT_KEYBOARD {
    header: RAWINPUTHEADER,
    keyboard: RAWKEYBOARD,
}

const HWND_MESSAGE: HWND = (-3isize) as HWND;
const VK_CAPITAL: i32 = 0x14;
const VK_NUMLOCK: i32 = 0x90;
const VK_SCROLL: i32 = 0x91;
const WM_INPUT: u32 = 0x00FF;
const RIDEV_INPUTSINK: u32 = 0x0000_0100;
const RID_INPUT: u32 = 0x1000_0003;
const RIM_TYPEKEYBOARD: u32 = 1;
const LOCK_TIMER_ID: usize = 2;
const LOCK_DEBOUNCE_MS: u32 = 25;

const EVENT_SYSTEM_FOREGROUND: u32 = 0x0003;
const EVENT_SYSTEM_MINIMIZEEND: u32 = 0x0017;
const WINEVENT_OUTOFCONTEXT: u32 = 0x0000;
const WINEVENT_SKIPOWNPROCESS: u32 = 0x0002;

const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;
const PROCESS_SET_QUOTA: u32 = 0x0100;

const WM_QUIT: u32 = 0x0012;
const WM_TIMER: u32 = 0x0113;
const PM_NOREMOVE: u32 = 0x0000;

const GWL_EXSTYLE: i32 = -20;
const WS_EX_TOOLWINDOW: isize = 0x0000_0080;
const DWMWA_CLOAKED: u32 = 14;
const MONITOR_DEFAULTTONEAREST: u32 = 2;
const ENUM_CURRENT_SETTINGS: u32 = u32::MAX;
const ENUM_REGISTRY_SETTINGS: u32 = u32::MAX - 1;
const QUNS_BUSY: u32 = 2;
const QUNS_RUNNING_D3D_FULL_SCREEN: u32 = 3;
const QUNS_PRESENTATION_MODE: u32 = 4;
const QUNS_ACCEPTS_NOTIFICATIONS: u32 = 5;

const HKEY_CURRENT_USER: HKEY = (0x8000_0001_u32 as i32) as isize;
const HKEY_LOCAL_MACHINE: HKEY = (0x8000_0002_u32 as i32) as isize;
const KEY_READ: u32 = 0x0002_0019;
const KEY_WOW64_64KEY: u32 = 0x0100;
const KEY_WOW64_32KEY: u32 = 0x0200;
const REG_SZ: u32 = 1;
const REG_EXPAND_SZ: u32 = 2;
const REG_DWORD: u32 = 4;
const ERROR_SUCCESS: i32 = 0;

const DEBOUNCE_MS: u32 = 180;

#[link(name = "kernel32")]
extern "system" {
    fn OpenProcess(dw_desired_access: u32, b_inherit_handle: i32, dw_process_id: u32) -> HANDLE;
    fn CloseHandle(h_object: HANDLE) -> i32;
    fn QueryFullProcessImageNameW(
        h_process: HANDLE,
        dw_flags: u32,
        lp_exe_name: *mut u16,
        lpdw_size: *mut u32,
    ) -> i32;
    fn GetProcessTimes(
        h_process: HANDLE,
        lp_creation_time: *mut FILETIME,
        lp_exit_time: *mut FILETIME,
        lp_kernel_time: *mut FILETIME,
        lp_user_time: *mut FILETIME,
    ) -> i32;
    fn SetProcessWorkingSetSize(
        h_process: HANDLE,
        dw_minimum_working_set_size: usize,
        dw_maximum_working_set_size: usize,
    ) -> i32;
    fn GetCurrentThreadId() -> u32;
    fn ExpandEnvironmentStringsW(lp_src: *const u16, lp_dst: *mut u16, n_size: u32) -> u32;
    fn LoadLibraryW(lp_lib_file_name: *const u16) -> HANDLE;
    fn GetProcAddress(h_module: HANDLE, lp_proc_name: *const u8) -> *const c_void;
    fn GetModuleHandleW(lp_module_name: *const u16) -> HANDLE;
}

#[link(name = "user32")]
extern "system" {
    fn SetWinEventHook(
        event_min: u32,
        event_max: u32,
        hmod_win_event_proc: HANDLE,
        pfn_win_event_proc: WinEventProc,
        id_process: u32,
        id_thread: u32,
        dw_flags: u32,
    ) -> HWINEVENTHOOK;
    fn UnhookWinEvent(h_win_event_hook: HWINEVENTHOOK) -> i32;
    fn GetForegroundWindow() -> HWND;
    fn GetWindowThreadProcessId(hwnd: HWND, lpdw_process_id: *mut u32) -> u32;
    fn GetWindowTextW(hwnd: HWND, lp_string: *mut u16, n_max_count: i32) -> i32;
    fn GetClassNameW(hwnd: HWND, lp_class_name: *mut u16, n_max_count: i32) -> i32;
    fn IsWindowVisible(hwnd: HWND) -> i32;
    fn GetWindowLongPtrW(hwnd: HWND, n_index: i32) -> isize;
    fn GetWindowRect(hwnd: HWND, lp_rect: *mut RECT) -> i32;
    fn EnumWindows(lp_enum_func: EnumWindowsProc, l_param: isize) -> i32;
    fn EnumChildWindows(hwnd_parent: HWND, lp_enum_func: EnumWindowsProc, l_param: isize) -> i32;
    fn GetMessageW(
        lp_msg: *mut MSG,
        hwnd: HWND,
        w_msg_filter_min: u32,
        w_msg_filter_max: u32,
    ) -> i32;
    fn PeekMessageW(
        lp_msg: *mut MSG,
        hwnd: HWND,
        w_msg_filter_min: u32,
        w_msg_filter_max: u32,
        w_remove_msg: u32,
    ) -> i32;
    fn TranslateMessage(lp_msg: *const MSG) -> i32;
    fn DispatchMessageW(lp_msg: *const MSG) -> isize;
    fn PostThreadMessageW(id_thread: u32, msg: u32, w_param: usize, l_param: isize) -> i32;
    fn SetTimer(hwnd: HWND, n_id_event: usize, u_elapse: u32, lp_timer_func: *const c_void)
        -> usize;
    fn KillTimer(hwnd: HWND, u_id_event: usize) -> i32;
    fn RegisterClassExW(lpwcx: *const WNDCLASSEXW) -> u16;
    fn CreateWindowExW(
        dw_ex_style: u32,
        lp_class_name: *const u16,
        lp_window_name: *const u16,
        dw_style: u32,
        x: i32,
        y: i32,
        n_width: i32,
        n_height: i32,
        h_wnd_parent: HWND,
        h_menu: HANDLE,
        h_instance: HANDLE,
        lp_param: *mut c_void,
    ) -> HWND;
    fn DestroyWindow(hwnd: HWND) -> i32;
    fn DefWindowProcW(hwnd: HWND, msg: u32, w_param: usize, l_param: isize) -> isize;
    fn RegisterRawInputDevices(
        p_raw_input_devices: *const RAWINPUTDEVICE,
        ui_num_devices: u32,
        cb_size: u32,
    ) -> i32;
    fn GetRawInputData(
        h_raw_input: HANDLE,
        ui_command: u32,
        p_data: *mut c_void,
        pcb_size: *mut u32,
        cb_size_header: u32,
    ) -> u32;
    fn GetKeyState(n_virt_key: i32) -> i16;
    fn MonitorFromWindow(hwnd: HWND, dw_flags: u32) -> HMONITOR;
    fn GetMonitorInfoW(h_monitor: HMONITOR, lpmi: *mut MONITORINFOEXW) -> i32;
    fn EnumDisplaySettingsW(
        lpsz_device_name: *const u16,
        i_mode_num: u32,
        lp_dev_mode: *mut DEVMODEW,
    ) -> i32;
    fn GetDesktopWindow() -> HWND;
    fn GetShellWindow() -> HWND;
}

type ShQueryUserNotificationStateFn = unsafe extern "system" fn(pquns: *mut u32) -> i32;

fn query_user_notification_state() -> u32 {
    static FN_PTR: std::sync::OnceLock<Option<ShQueryUserNotificationStateFn>> =
        std::sync::OnceLock::new();
    let func = *FN_PTR.get_or_init(|| {
        let dll = to_wide_null("shell32.dll");
        let hmod = unsafe { LoadLibraryW(dll.as_ptr()) };
        if hmod.is_null() {
            return None;
        }
        let sym = b"SHQueryUserNotificationState\0";
        let ptr = unsafe { GetProcAddress(hmod, sym.as_ptr()) };
        if ptr.is_null() {
            None
        } else {
            Some(unsafe {
                std::mem::transmute::<*const c_void, ShQueryUserNotificationStateFn>(ptr)
            })
        }
    });
    if let Some(f) = func {
        let mut state: u32 = QUNS_ACCEPTS_NOTIFICATIONS;
        let hr = unsafe { f(&mut state) };
        if hr == 0 {
            return state;
        }
    }
    QUNS_ACCEPTS_NOTIFICATIONS
}

#[derive(Clone, Copy)]
struct FullscreenState {
    quns: u32,
    exclusive: bool,
    borderless: bool,
    non_native: bool,
    display_width: u32,
    display_height: u32,
    native_width: u32,
    native_height: u32,
}

impl FullscreenState {
    fn to_json_object(&self) -> String {
        format!(
            "{{\"quns\":{},\"exclusive\":{},\"borderless\":{},\"nonNative\":{},\"w\":{},\"h\":{},\"nativeW\":{},\"nativeH\":{}}}",
            self.quns,
            if self.exclusive { "true" } else { "false" },
            if self.borderless { "true" } else { "false" },
            if self.non_native { "true" } else { "false" },
            self.display_width,
            self.display_height,
            self.native_width,
            self.native_height
        )
    }
}

fn detect_fullscreen_state() -> FullscreenState {
    let quns = query_user_notification_state();
    let fg = unsafe { GetForegroundWindow() };
    let desktop = unsafe { GetDesktopWindow() };
    let shell = unsafe { GetShellWindow() };

    let mut is_shell = fg.is_null() || fg == desktop || fg == shell;
    if !is_shell {
        let cls = get_window_class(fg);
        if cls == "Progman"
            || cls == "WorkerW"
            || cls == "Shell_TrayWnd"
            || cls == "Shell_SecondaryTrayWnd"
            || cls == "NotifyIconOverflowWindow"
        {
            is_shell = true;
        }
    }

    let mut mi: MONITORINFOEXW = unsafe { std::mem::zeroed() };
    mi.cb_size = std::mem::size_of::<MONITORINFOEXW>() as u32;
    let hmon = unsafe { MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST) };
    let has_mon = !hmon.is_null() && unsafe { GetMonitorInfoW(hmon, &mut mi) } != 0;

    let mut display_width = 0u32;
    let mut display_height = 0u32;
    let mut native_width = 0u32;
    let mut native_height = 0u32;
    let mut non_native = false;

    if has_mon {
        let mut cur_dm: DEVMODEW = unsafe { std::mem::zeroed() };
        cur_dm.dm_size = std::mem::size_of::<DEVMODEW>() as u16;
        if unsafe { EnumDisplaySettingsW(mi.sz_device.as_ptr(), ENUM_CURRENT_SETTINGS, &mut cur_dm) } != 0 {
            display_width = cur_dm.dm_pels_width;
            display_height = cur_dm.dm_pels_height;
        }
        let mut reg_dm: DEVMODEW = unsafe { std::mem::zeroed() };
        reg_dm.dm_size = std::mem::size_of::<DEVMODEW>() as u16;
        if unsafe { EnumDisplaySettingsW(mi.sz_device.as_ptr(), ENUM_REGISTRY_SETTINGS, &mut reg_dm) } != 0 {
            native_width = reg_dm.dm_pels_width;
            native_height = reg_dm.dm_pels_height;
        }
        if display_width > 0
            && display_height > 0
            && native_width > 0
            && native_height > 0
            && (display_width != native_width || display_height != native_height)
        {
            non_native = true;
        }
    }

    let mut covers_monitor = false;
    if has_mon && !is_shell && unsafe { IsWindowVisible(fg) } != 0 {
        let mut wr = RECT::default();
        if unsafe { GetWindowRect(fg, &mut wr) } != 0 {
            let mr = mi.rc_monitor;
            let mw = mr.right - mr.left;
            let mh = mr.bottom - mr.top;
            let ww = wr.right - wr.left;
            let wh = wr.bottom - wr.top;
            if mw > 0
                && mh > 0
                && wr.left <= mr.left + 2
                && wr.top <= mr.top + 2
                && wr.right >= mr.right - 2
                && wr.bottom >= mr.bottom - 2
                && ww >= mw - 4
                && wh >= mh - 4
            {
                covers_monitor = true;
            }
        }
    }

    let exclusive = (quns == QUNS_RUNNING_D3D_FULL_SCREEN)
        || (non_native && (covers_monitor || quns == QUNS_BUSY || quns == QUNS_PRESENTATION_MODE));
    // Note: Windows 10/11 frequently reports QUNS_BUSY (2) on the normal desktop (Focus Assist,
    // live wallpapers, secondary-monitor fullscreen). Only treat as borderless fullscreen when
    // the active foreground non-shell window actually covers the full monitor rect (over taskbar)
    // or Windows is explicitly in Presentation Mode (QUNS=4).
    let borderless = !exclusive && ((covers_monitor && !is_shell) || quns == QUNS_PRESENTATION_MODE);

    FullscreenState {
        quns,
        exclusive,
        borderless,
        non_native,
        display_width,
        display_height,
        native_width,
        native_height,
    }
}

fn run_fullscreen_state() {
    let fs = detect_fullscreen_state();
    let out = format!("{}\n", fs.to_json_object());
    let stdout = io::stdout();
    let mut lock = stdout.lock();
    let _ = lock.write_all(out.as_bytes());
    let _ = lock.flush();
}

type DwmGetWindowAttributeFn = unsafe extern "system" fn(
    hwnd: HWND,
    dw_attribute: u32,
    pv_attribute: *mut c_void,
    cb_attribute: u32,
) -> i32;

fn load_dwm_get_window_attribute() -> Option<DwmGetWindowAttributeFn> {
    let dll = to_wide_null("dwmapi.dll");
    let hmod = unsafe { LoadLibraryW(dll.as_ptr()) };
    if hmod.is_null() {
        return None;
    }
    let sym = b"DwmGetWindowAttribute\0";
    let ptr = unsafe { GetProcAddress(hmod, sym.as_ptr()) };
    if ptr.is_null() {
        None
    } else {
        Some(unsafe { std::mem::transmute::<*const c_void, DwmGetWindowAttributeFn>(ptr) })
    }
}

#[link(name = "advapi32")]
extern "system" {
    fn RegOpenKeyExW(
        h_key: HKEY,
        lp_sub_key: *const u16,
        ul_options: u32,
        sam_desired: u32,
        phk_result: *mut HKEY,
    ) -> i32;
    fn RegEnumKeyExW(
        h_key: HKEY,
        dw_index: u32,
        lp_name: *mut u16,
        lpcch_name: *mut u32,
        lp_reserved: *mut u32,
        lp_class: *mut u16,
        lpcch_class: *mut u32,
        lpft_last_write_time: *mut FILETIME,
    ) -> i32;
    fn RegQueryValueExW(
        h_key: HKEY,
        lp_value_name: *const u16,
        lp_reserved: *mut u32,
        lp_type: *mut u32,
        lp_data: *mut u8,
        lpcb_data: *mut u32,
    ) -> i32;
    fn RegCloseKey(h_key: HKEY) -> i32;
}

// ============================================================================
// Noise Processes & Utility Helpers
// ============================================================================

const NOISE_PROCESSES: &[&str] = &[
    "searchhost.exe",
    "startmenuexperiencehost.exe",
    "shellexperiencehost.exe",
    "lockapp.exe",
    "textinputhost.exe",
    "shellhost.exe",
    "astraflux-hub.exe",
    "electron.exe",
];

fn is_noise_process(exe_name: &str) -> bool {
    let lower = exe_name.to_ascii_lowercase();
    NOISE_PROCESSES.iter().any(|&p| p == lower)
}

fn to_wide_null(s: &str) -> Vec<u16> {
    let mut v: Vec<u16> = s.encode_utf16().collect();
    v.push(0);
    v
}

fn from_wide_slice(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..end])
}

fn expand_env_vars(input: &str) -> String {
    if !input.contains('%') {
        return input.to_string();
    }
    let wide = to_wide_null(input);
    let mut out = vec![0u16; 1024];
    let len = unsafe { ExpandEnvironmentStringsW(wide.as_ptr(), out.as_mut_ptr(), out.len() as u32) };
    if len > 0 && (len as usize) <= out.len() {
        from_wide_slice(&out[..(len as usize - 1)])
    } else {
        input.to_string()
    }
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 8);
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\u{08}' => out.push_str("\\b"),
            '\u{0C}' => out.push_str("\\f"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out
}

fn extract_exe_name(path: &str) -> String {
    Path::new(path)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_string()
}

fn display_name_from_exe(exe_name: &str) -> String {
    let stem = Path::new(exe_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(exe_name);
    stem.to_string()
}

// ============================================================================
// Process & Window Inspection (with PID Path Cache & UWP Penetration)
// ============================================================================

struct PidCache {
    entries: HashMap<u32, (u64, String, String)>,
}

impl PidCache {
    fn new() -> Self {
        Self {
            entries: HashMap::with_capacity(64),
        }
    }

    fn resolve(&mut self, pid: u32) -> Option<(String, String)> {
        if pid == 0 {
            return None;
        }
        let handle = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
        if handle.is_null() {
            return None;
        }

        let mut ct = FILETIME::default();
        let mut et = FILETIME::default();
        let mut kt = FILETIME::default();
        let mut ut = FILETIME::default();
        let has_time = unsafe { GetProcessTimes(handle, &mut ct, &mut et, &mut kt, &mut ut) } != 0;
        let stamp = if has_time {
            ((ct.dw_high_date_time as u64) << 32) | (ct.dw_low_date_time as u64)
        } else {
            0
        };

        if stamp != 0 {
            if let Some((cached_stamp, exe, path)) = self.entries.get(&pid) {
                if *cached_stamp == stamp {
                    unsafe { CloseHandle(handle) };
                    return Some((exe.clone(), path.clone()));
                }
            }
        }

        let mut buf = vec![0u16; 1024];
        let mut size = buf.len() as u32;
        let ok = unsafe { QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut size) };
        unsafe { CloseHandle(handle) };

        if ok == 0 || size == 0 {
            return None;
        }

        let path = String::from_utf16_lossy(&buf[..size as usize]);
        let exe = extract_exe_name(&path);
        if exe.is_empty() {
            return None;
        }

        if self.entries.len() > 512 {
            self.entries.clear();
        }
        if stamp != 0 {
            self.entries.insert(pid, (stamp, exe.clone(), path.clone()));
        }
        Some((exe, path))
    }
}

fn get_window_title(hwnd: HWND) -> String {
    let mut buf = [0u16; 512];
    let len = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len > 0 {
        String::from_utf16_lossy(&buf[..len as usize])
    } else {
        String::new()
    }
}

fn get_window_class(hwnd: HWND) -> String {
    let mut buf = [0u16; 128];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len > 0 {
        String::from_utf16_lossy(&buf[..len as usize])
    } else {
        String::new()
    }
}

struct UwpSearchCtx {
    host_pid: u32,
    found_pid: u32,
}

unsafe extern "system" fn enum_uwp_child_proc(hwnd: HWND, l_param: isize) -> i32 {
    let ctx = &mut *(l_param as *mut UwpSearchCtx);
    let mut child_pid: u32 = 0;
    GetWindowThreadProcessId(hwnd, &mut child_pid);
    if child_pid != 0 && child_pid != ctx.host_pid {
        let cls = get_window_class(hwnd);
        if cls == "Windows.UI.Core.CoreWindow" {
            ctx.found_pid = child_pid;
            return 0;
        }
        if ctx.found_pid == 0 {
            ctx.found_pid = child_pid;
        }
    }
    1
}

fn resolve_window_process(hwnd: HWND, cache: &mut PidCache) -> Option<(u32, String, String, String)> {
    if hwnd.is_null() {
        return None;
    }
    let mut pid: u32 = 0;
    unsafe { GetWindowThreadProcessId(hwnd, &mut pid) };
    if pid == 0 {
        return None;
    }

    let (mut exe, mut path) = cache.resolve(pid)?;
    if exe.eq_ignore_ascii_case("ApplicationFrameHost.exe") {
        let mut ctx = UwpSearchCtx {
            host_pid: pid,
            found_pid: 0,
        };
        unsafe {
            EnumChildWindows(hwnd, enum_uwp_child_proc, &mut ctx as *mut UwpSearchCtx as isize);
        }
        if ctx.found_pid != 0 {
            if let Some((uwp_exe, uwp_path)) = cache.resolve(ctx.found_pid) {
                pid = ctx.found_pid;
                exe = uwp_exe;
                path = uwp_path;
            }
        }
    }

    let title = get_window_title(hwnd);
    Some((pid, exe, path, title))
}

// ============================================================================
// Mode 1: --watch / --watch-locks (Zero-Polling SetWinEventHook + RawInput Locks)
// ============================================================================

static MAIN_THREAD_ID: AtomicU32 = AtomicU32::new(0);

#[derive(Clone, Copy, PartialEq, Eq)]
struct LockStates {
    caps: bool,
    num: bool,
    scroll: bool,
}

impl LockStates {
    fn read_now() -> Self {
        unsafe {
            Self {
                caps: (GetKeyState(VK_CAPITAL) & 1) != 0,
                num: (GetKeyState(VK_NUMLOCK) & 1) != 0,
                scroll: (GetKeyState(VK_SCROLL) & 1) != 0,
            }
        }
    }
}

thread_local! {
    static PENDING_TIMER_ID: RefCell<usize> = const { RefCell::new(0) };
    static LAST_LOCK_STATES: RefCell<LockStates> = const { RefCell::new(LockStates { caps: false, num: false, scroll: false }) };
}

fn emit_lock_key_event(key_name: &str, active: bool, ts: u128, stdout: &mut io::StdoutLock<'_>) {
    let fs = detect_fullscreen_state();
    let line = format!(
        "{{\"type\":\"lock_key\",\"key\":\"{}\",\"active\":{},\"ts\":{},\"fullscreen\":{}}}\n",
        key_name,
        if active { "true" } else { "false" },
        ts,
        fs.to_json_object()
    );
    let _ = stdout.write_all(line.as_bytes());
    let _ = stdout.flush();
}

fn check_and_emit_lock_changes() {
    let current = LockStates::read_now();
    let prev = LAST_LOCK_STATES.with(|cell| {
        let old = *cell.borrow();
        *cell.borrow_mut() = current;
        old
    });
    if current == prev {
        return;
    }
    let ts = now_ms();
    let stdout_handle = io::stdout();
    let mut stdout = stdout_handle.lock();
    if current.caps != prev.caps {
        emit_lock_key_event("CapsLock", current.caps, ts, &mut stdout);
    }
    if current.num != prev.num {
        emit_lock_key_event("NumLock", current.num, ts, &mut stdout);
    }
    if current.scroll != prev.scroll {
        emit_lock_key_event("ScrollLock", current.scroll, ts, &mut stdout);
    }
}

unsafe extern "system" fn lock_wnd_proc(
    hwnd: HWND,
    msg: u32,
    w_param: usize,
    l_param: isize,
) -> isize {
    if msg == WM_INPUT {
        let mut aligned_buf = [0u64; 16];
        let mut size: u32 = std::mem::size_of_val(&aligned_buf) as u32;
        let copied = GetRawInputData(
            l_param as HANDLE,
            RID_INPUT,
            aligned_buf.as_mut_ptr() as *mut c_void,
            &mut size,
            std::mem::size_of::<RAWINPUTHEADER>() as u32,
        );
        if copied != u32::MAX && (copied as usize) >= std::mem::size_of::<RAWINPUT_KEYBOARD>() {
            let raw = &*(aligned_buf.as_ptr() as *const RAWINPUT_KEYBOARD);
            if raw.header.dw_type == RIM_TYPEKEYBOARD {
                let vk = raw.keyboard.v_key as i32;
                if vk == VK_CAPITAL || vk == VK_NUMLOCK || vk == VK_SCROLL {
                    SetTimer(hwnd, LOCK_TIMER_ID, LOCK_DEBOUNCE_MS, ptr::null());
                }
            }
        }
        return DefWindowProcW(hwnd, msg, w_param, l_param);
    }
    if msg == WM_TIMER && w_param == LOCK_TIMER_ID {
        KillTimer(hwnd, LOCK_TIMER_ID);
        check_and_emit_lock_changes();
        return 0;
    }
    DefWindowProcW(hwnd, msg, w_param, l_param)
}

unsafe fn create_lock_raw_input_window() -> Option<HWND> {
    let h_inst = GetModuleHandleW(ptr::null());
    let class_name = to_wide_null("AstraFluxLockWatcherClass");
    let wc = WNDCLASSEXW {
        cb_size: std::mem::size_of::<WNDCLASSEXW>() as u32,
        style: 0,
        lpfn_wnd_proc: lock_wnd_proc,
        cb_cls_extra: 0,
        cb_wnd_extra: 0,
        h_instance: h_inst,
        h_icon: ptr::null_mut(),
        h_cursor: ptr::null_mut(),
        hbr_background: ptr::null_mut(),
        lpsz_menu_name: ptr::null(),
        lpsz_class_name: class_name.as_ptr(),
        h_icon_sm: ptr::null_mut(),
    };
    let atom = RegisterClassExW(&wc);
    if atom == 0 {
        return None;
    }
    let title = to_wide_null("AstraFluxLockWatcher");
    let hwnd = CreateWindowExW(
        0,
        class_name.as_ptr(),
        title.as_ptr(),
        0,
        0,
        0,
        0,
        0,
        HWND_MESSAGE,
        ptr::null_mut(),
        h_inst,
        ptr::null_mut(),
    );
    if hwnd.is_null() {
        return None;
    }
    let rid = RAWINPUTDEVICE {
        us_usage_page: 0x01,
        us_usage: 0x06,
        dw_flags: RIDEV_INPUTSINK,
        hwnd_target: hwnd,
    };
    if RegisterRawInputDevices(&rid, 1, std::mem::size_of::<RAWINPUTDEVICE>() as u32) == 0 {
        DestroyWindow(hwnd);
        return None;
    }
    Some(hwnd)
}

unsafe extern "system" fn win_event_callback(
    _hook: HWINEVENTHOOK,
    _event: u32,
    _hwnd: HWND,
    _id_object: i32,
    _id_child: i32,
    _id_event_thread: u32,
    _dwms_event_time: u32,
) {
    PENDING_TIMER_ID.with(|cell| {
        let prev = *cell.borrow();
        if prev != 0 {
            KillTimer(ptr::null_mut(), prev);
        }
        let next = SetTimer(ptr::null_mut(), 0, DEBOUNCE_MS, ptr::null());
        *cell.borrow_mut() = next;
    });
}

fn emit_foreground(
    cache: &mut PidCache,
    last_emitted: &mut Option<(u32, String)>,
    stdout: &mut io::StdoutLock<'_>,
) {
    let hwnd = unsafe { GetForegroundWindow() };
    let Some((pid, exe, path, title)) = resolve_window_process(hwnd, cache) else {
        return;
    };
    if is_noise_process(&exe) {
        return;
    }
    let key = (pid, path.to_ascii_lowercase());
    if last_emitted.as_ref() == Some(&key) {
        return;
    }
    *last_emitted = Some(key);

    let fs = detect_fullscreen_state();
    let line = format!(
        "{{\"type\":\"fg\",\"exe\":\"{}\",\"path\":\"{}\",\"title\":\"{}\",\"pid\":{},\"ts\":{},\"fullscreen\":{}}}\n",
        json_escape(&exe),
        json_escape(&path),
        json_escape(&title),
        pid,
        now_ms(),
        fs.to_json_object()
    );
    let _ = stdout.write_all(line.as_bytes());
    let _ = stdout.flush();
}

fn run_watch(watch_fg: bool, watch_locks: bool) {
    let tid = unsafe { GetCurrentThreadId() };
    MAIN_THREAD_ID.store(tid, Ordering::SeqCst);

    // Ensure message queue exists before spawning stdin watcher thread
    unsafe {
        let mut init_msg: MSG = std::mem::zeroed();
        PeekMessageW(&mut init_msg, ptr::null_mut(), 0, 0, PM_NOREMOVE);
    }

    // Monitor stdin EOF or "quit" command to prevent zombie processes
    thread::spawn(move || {
        let stdin = io::stdin();
        let mut reader = stdin.lock();
        let mut line = String::new();
        loop {
            line.clear();
            match reader.read_line(&mut line) {
                Ok(0) | Err(_) => break,
                Ok(_) => {
                    let cmd = line.trim();
                    if cmd.eq_ignore_ascii_case("quit") || cmd.eq_ignore_ascii_case("exit") {
                        break;
                    }
                    if cmd.eq_ignore_ascii_case("fullscreen") || cmd.eq_ignore_ascii_case("query_fullscreen") {
                        let fs = detect_fullscreen_state();
                        let reply = format!(
                            "{{\"type\":\"fullscreen\",\"fullscreen\":{},\"ts\":{}}}\n",
                            fs.to_json_object(),
                            now_ms()
                        );
                        let stdout_handle = io::stdout();
                        let mut out = stdout_handle.lock();
                        let _ = out.write_all(reply.as_bytes());
                        let _ = out.flush();
                    }
                }
            }
        }
        let target_tid = MAIN_THREAD_ID.load(Ordering::SeqCst);
        if target_tid != 0 {
            unsafe {
                PostThreadMessageW(target_tid, WM_QUIT, 0, 0);
            }
        }
    });

    let flags = WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS;
    let hook_fg = if watch_fg {
        unsafe {
            SetWinEventHook(
                EVENT_SYSTEM_FOREGROUND,
                EVENT_SYSTEM_FOREGROUND,
                ptr::null_mut(),
                win_event_callback,
                0,
                0,
                flags,
            )
        }
    } else {
        ptr::null_mut()
    };
    let hook_min = if watch_fg {
        unsafe {
            SetWinEventHook(
                EVENT_SYSTEM_MINIMIZEEND,
                EVENT_SYSTEM_MINIMIZEEND,
                ptr::null_mut(),
                win_event_callback,
                0,
                0,
                flags,
            )
        }
    } else {
        ptr::null_mut()
    };

    let lock_hwnd = if watch_locks {
        let initial = LockStates::read_now();
        LAST_LOCK_STATES.with(|cell| {
            *cell.borrow_mut() = initial;
        });
        unsafe { create_lock_raw_input_window() }
    } else {
        None
    };

    let mut cache = PidCache::new();
    let mut last_emitted: Option<(u32, String)> = None;
    let stdout_handle = io::stdout();
    let mut stdout = stdout_handle.lock();

    // Seed once with initial foreground window (if foreground watch is active)
    if watch_fg {
        emit_foreground(&mut cache, &mut last_emitted, &mut stdout);
    }
    drop(stdout);

    let mut msg: MSG = unsafe { std::mem::zeroed() };
    loop {
        let ret = unsafe { GetMessageW(&mut msg, ptr::null_mut(), 0, 0) };
        if ret <= 0 {
            break;
        }
        if msg.message == WM_TIMER && msg.hwnd.is_null() {
            let timer_id = msg.w_param;
            unsafe { KillTimer(ptr::null_mut(), timer_id) };
            PENDING_TIMER_ID.with(|cell| {
                if *cell.borrow() == timer_id {
                    *cell.borrow_mut() = 0;
                }
            });
            if watch_fg {
                let mut out_lock = stdout_handle.lock();
                emit_foreground(&mut cache, &mut last_emitted, &mut out_lock);
            }
        } else {
            unsafe {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        }
    }

    PENDING_TIMER_ID.with(|cell| {
        let id = *cell.borrow();
        if id != 0 {
            unsafe { KillTimer(ptr::null_mut(), id) };
            *cell.borrow_mut() = 0;
        }
    });
    if let Some(hwnd) = lock_hwnd {
        unsafe {
            KillTimer(hwnd, LOCK_TIMER_ID);
            DestroyWindow(hwnd);
        }
    }
    if !hook_fg.is_null() {
        unsafe { UnhookWinEvent(hook_fg) };
    }
    if !hook_min.is_null() {
        unsafe { UnhookWinEvent(hook_min) };
    }
}

fn run_lock_state() {
    let state = LockStates::read_now();
    let out = format!(
        "{{\"ok\":true,\"capsLock\":{},\"numLock\":{},\"scrollLock\":{}}}\n",
        if state.caps { "true" } else { "false" },
        if state.num { "true" } else { "false" },
        if state.scroll { "true" } else { "false" }
    );
    let stdout = io::stdout();
    let mut lock = stdout.lock();
    let _ = lock.write_all(out.as_bytes());
    let _ = lock.flush();
}

// ============================================================================
// Mode 2: --scan-running [--include-system]
// ============================================================================

struct RunningApp {
    name: String,
    exe_name: String,
    exe_path: String,
    title: String,
    pid: u32,
}

struct ScanRunningCtx {
    include_system: bool,
    dwm_fn: Option<DwmGetWindowAttributeFn>,
    cache: PidCache,
    seen_paths: HashSet<String>,
    results: Vec<RunningApp>,
}

fn is_window_cloaked(hwnd: HWND, dwm_fn: Option<DwmGetWindowAttributeFn>) -> bool {
    let Some(f) = dwm_fn else {
        return false;
    };
    let mut cloaked: u32 = 0;
    let hr = unsafe {
        f(
            hwnd,
            DWMWA_CLOAKED,
            &mut cloaked as *mut u32 as *mut c_void,
            std::mem::size_of::<u32>() as u32,
        )
    };
    hr == 0 && cloaked != 0
}

unsafe extern "system" fn enum_running_proc(hwnd: HWND, l_param: isize) -> i32 {
    let ctx = &mut *(l_param as *mut ScanRunningCtx);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }
    if is_window_cloaked(hwnd, ctx.dwm_fn) {
        return 1;
    }

    let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    if (ex_style & WS_EX_TOOLWINDOW) != 0 {
        return 1;
    }

    let mut rect = RECT::default();
    if GetWindowRect(hwnd, &mut rect) != 0 {
        if rect.right - rect.left <= 0 || rect.bottom - rect.top <= 0 {
            return 1;
        }
    }

    let Some((pid, exe_name, exe_path, title)) = resolve_window_process(hwnd, &mut ctx.cache) else {
        return 1;
    };
    if title.trim().is_empty() {
        return 1;
    }
    if !ctx.include_system {
        if is_noise_process(&exe_name)
            || exe_name.eq_ignore_ascii_case("ApplicationFrameHost.exe")
            || exe_name.eq_ignore_ascii_case("SystemSettings.exe")
        {
            return 1;
        }
    }

    let dedup_key = exe_path.to_ascii_lowercase();
    if !ctx.seen_paths.insert(dedup_key) {
        return 1;
    }

    let name = display_name_from_exe(&exe_name);
    ctx.results.push(RunningApp {
        name,
        exe_name,
        exe_path,
        title,
        pid,
    });
    1
}

fn run_scan_running(include_system: bool) {
    let mut ctx = ScanRunningCtx {
        include_system,
        dwm_fn: load_dwm_get_window_attribute(),
        cache: PidCache::new(),
        seen_paths: HashSet::new(),
        results: Vec::new(),
    };
    unsafe {
        EnumWindows(enum_running_proc, &mut ctx as *mut ScanRunningCtx as isize);
    }

    ctx.results
        .sort_by(|a, b| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()));

    let mut out = String::from("[");
    for (idx, app) in ctx.results.iter().enumerate() {
        if idx > 0 {
            out.push(',');
        }
        out.push_str(&format!(
            "{{\"name\":\"{}\",\"exeName\":\"{}\",\"exePath\":\"{}\",\"title\":\"{}\",\"pid\":{}}}",
            json_escape(&app.name),
            json_escape(&app.exe_name),
            json_escape(&app.exe_path),
            json_escape(&app.title),
            app.pid
        ));
    }
    out.push_str("]\n");

    let stdout = io::stdout();
    let mut lock = stdout.lock();
    let _ = lock.write_all(out.as_bytes());
    let _ = lock.flush();
}

// ============================================================================
// Mode 3: --scan-installed (Registry Uninstall + Steam/WeGame/Epic/Riot)
// ============================================================================

struct InstalledApp {
    name: String,
    exe_name: String,
    exe_path: String,
    source: &'static str,
}

fn reg_open_key(root: HKEY, subkey: &str, extra_flags: u32) -> Option<HKEY> {
    let wide = to_wide_null(subkey);
    let mut hkey: HKEY = 0;
    let res = unsafe { RegOpenKeyExW(root, wide.as_ptr(), 0, KEY_READ | extra_flags, &mut hkey) };
    if res == ERROR_SUCCESS && hkey != 0 {
        Some(hkey)
    } else {
        None
    }
}

fn reg_query_string(hkey: HKEY, value_name: &str) -> Option<String> {
    let wide_name = to_wide_null(value_name);
    let mut val_type: u32 = 0;
    let mut byte_len: u32 = 0;
    let res = unsafe {
        RegQueryValueExW(
            hkey,
            wide_name.as_ptr(),
            ptr::null_mut(),
            &mut val_type,
            ptr::null_mut(),
            &mut byte_len,
        )
    };
    if res != ERROR_SUCCESS || byte_len == 0 || (val_type != REG_SZ && val_type != REG_EXPAND_SZ) {
        return None;
    }
    let mut buf = vec![0u8; byte_len as usize + 2];
    let mut len2 = buf.len() as u32;
    let res2 = unsafe {
        RegQueryValueExW(
            hkey,
            wide_name.as_ptr(),
            ptr::null_mut(),
            &mut val_type,
            buf.as_mut_ptr(),
            &mut len2,
        )
    };
    if res2 != ERROR_SUCCESS {
        return None;
    }
    let u16_count = (len2 as usize) / 2;
    let mut wide = Vec::with_capacity(u16_count);
    for i in 0..u16_count {
        wide.push(u16::from_le_bytes([buf[i * 2], buf[i * 2 + 1]]));
    }
    let raw = from_wide_slice(&wide).trim().to_string();
    if raw.is_empty() {
        return None;
    }
    if val_type == REG_EXPAND_SZ {
        Some(expand_env_vars(&raw))
    } else {
        Some(raw)
    }
}

fn reg_query_dword(hkey: HKEY, value_name: &str) -> Option<u32> {
    let wide_name = to_wide_null(value_name);
    let mut val_type: u32 = 0;
    let mut data: u32 = 0;
    let mut byte_len: u32 = 4;
    let res = unsafe {
        RegQueryValueExW(
            hkey,
            wide_name.as_ptr(),
            ptr::null_mut(),
            &mut val_type,
            &mut data as *mut u32 as *mut u8,
            &mut byte_len,
        )
    };
    if res == ERROR_SUCCESS && val_type == REG_DWORD {
        Some(data)
    } else {
        None
    }
}

fn is_ignored_helper_exe(exe_name: &str) -> bool {
    let lower = exe_name.to_ascii_lowercase();
    if is_noise_process(&lower) {
        return true;
    }
    const BAD_PATTERNS: &[&str] = &[
        "unins",
        "uninstall",
        "setup",
        "install",
        "updater",
        "update.exe",
        "crashhandler",
        "crashreport",
        "unitycrash",
        "ue4prereq",
        "ueprereq",
        "vc_redist",
        "vcredist",
        "dxsetup",
        "directx",
        "dotnet",
        "easyanticheat",
        "battleye",
        "beservice",
        "redist",
        "msiexec",
        "helper",
        "reporter",
        "elevate",
        "cleanup",
        "repair",
    ];
    BAD_PATTERNS.iter().any(|pat| lower.contains(pat))
}

fn is_ignored_display_name(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    const BAD_NAMES: &[&str] = &[
        "microsoft visual c++",
        "microsoft .net",
        "windows sdk",
        "windows driver",
        "vulkan run time",
        "directx",
        "update for ",
        "security update",
        "hotfix for",
        "redistributable",
        "nvidia frameview",
        "intel(r) management",
    ];
    BAD_NAMES.iter().any(|pat| lower.contains(pat))
}

fn clean_icon_or_cmd_path(raw: &str) -> Option<PathBuf> {
    let s = expand_env_vars(raw.trim());
    let mut candidate = s.as_str();
    if let Some(rest) = candidate.strip_prefix('"') {
        if let Some(end) = rest.find('"') {
            candidate = &rest[..end];
        } else {
            candidate = rest;
        }
    } else if let Some(comma) = candidate.rfind(',') {
        // Strip trailing ",0" or ",-101" icon index
        let after = candidate[comma + 1..].trim();
        if !after.is_empty()
            && after
                .chars()
                .all(|c| c.is_ascii_digit() || c == '-')
        {
            candidate = &candidate[..comma];
        }
    }

    let candidate = candidate.trim().trim_matches('"');
    let lower = candidate.to_ascii_lowercase();
    let exe_end = lower.find(".exe")?;
    let exe_str = &candidate[..exe_end + 4];
    let path = PathBuf::from(exe_str);
    if path.is_file() {
        Some(path)
    } else {
        None
    }
}

fn find_best_exe_in_dir(dir: &Path, hint: &str, max_depth: usize) -> Option<PathBuf> {
    if !dir.is_dir() {
        return None;
    }
    let hint_lower = hint
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>();

    let mut candidates: Vec<(i64, PathBuf)> = Vec::new();
    let mut stack: Vec<(PathBuf, usize)> = vec![(dir.to_path_buf(), 0)];
    let mut visited_dirs = 0usize;

    while let Some((cur, depth)) = stack.pop() {
        visited_dirs += 1;
        if visited_dirs > 96 {
            break;
        }
        let Ok(entries) = fs::read_dir(&cur) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(meta) = entry.metadata() else {
                continue;
            };
            if meta.is_dir() {
                if depth < max_depth {
                    let dir_name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                    if !matches!(
                        dir_name.as_str(),
                        "node_modules"
                            | "_commonredist"
                            | "redist"
                            | "directx"
                            | "vcredist"
                            | "locales"
                            | "crashpad"
                            | "logs"
                            | "cache"
                            | "temp"
                            | "doc"
                            | "docs"
                            | "sdk"
                            | "easyanticheat"
                            | "battleye"
                    ) {
                        stack.push((path, depth + 1));
                    }
                }
            } else if meta.is_file() {
                let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
                    continue;
                };
                if !ext.eq_ignore_ascii_case("exe") {
                    continue;
                }
                let exe_name = entry.file_name().to_string_lossy().to_string();
                if is_ignored_helper_exe(&exe_name) {
                    continue;
                }
                let stem_norm = Path::new(&exe_name)
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase()
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric())
                    .collect::<String>();

                let mut score: i64 = (meta.len().min(500_000_000) / 65536) as i64;
                if depth == 0 {
                    score += 800;
                } else if depth == 1 {
                    score += 300;
                }
                if exe_name.to_ascii_lowercase().contains("-win64-shipping.exe") {
                    score += 5000;
                }
                if !hint_lower.is_empty() && !stem_norm.is_empty() {
                    if stem_norm == hint_lower {
                        score += 4000;
                    } else if stem_norm.contains(&hint_lower) || hint_lower.contains(&stem_norm) {
                        score += 1800;
                    }
                }
                candidates.push((score, path));
            }
        }
    }

    candidates.sort_by(|a, b| b.0.cmp(&a.0));
    candidates.into_iter().next().map(|(_, p)| p)
}

fn push_installed(
    results: &mut Vec<InstalledApp>,
    seen: &mut HashSet<String>,
    name: String,
    exe_path: PathBuf,
    source: &'static str,
) {
    let path_str = exe_path.to_string_lossy().to_string();
    let exe_name = extract_exe_name(&path_str);
    if exe_name.is_empty() || is_ignored_helper_exe(&exe_name) {
        return;
    }
    let key = path_str.to_ascii_lowercase();
    if !seen.insert(key) {
        return;
    }
    let clean_name = if name.trim().is_empty() {
        display_name_from_exe(&exe_name)
    } else {
        name.trim().to_string()
    };
    results.push(InstalledApp {
        name: clean_name,
        exe_name,
        exe_path: path_str,
        source,
    });
}

fn scan_uninstall_hive(
    root: HKEY,
    subkey: &str,
    extra_flags: u32,
    results: &mut Vec<InstalledApp>,
    seen: &mut HashSet<String>,
) {
    let Some(hkey) = reg_open_key(root, subkey, extra_flags) else {
        return;
    };
    let mut index: u32 = 0;
    let mut name_buf = [0u16; 256];
    loop {
        let mut name_len = name_buf.len() as u32;
        let res = unsafe {
            RegEnumKeyExW(
                hkey,
                index,
                name_buf.as_mut_ptr(),
                &mut name_len,
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
                ptr::null_mut(),
            )
        };
        if res != ERROR_SUCCESS {
            break;
        }
        index += 1;

        let sub_name = String::from_utf16_lossy(&name_buf[..name_len as usize]);
        let full_sub = format!("{}\\{}", subkey, sub_name);
        let Some(item_key) = reg_open_key(root, &full_sub, extra_flags) else {
            continue;
        };

        let sys_comp = reg_query_dword(item_key, "SystemComponent").unwrap_or(0);
        if sys_comp == 1 {
            unsafe { RegCloseKey(item_key) };
            continue;
        }

        let display_name = reg_query_string(item_key, "DisplayName").unwrap_or_default();
        if display_name.is_empty() || is_ignored_display_name(&display_name) {
            unsafe { RegCloseKey(item_key) };
            continue;
        }

        let display_icon = reg_query_string(item_key, "DisplayIcon");
        let install_loc = reg_query_string(item_key, "InstallLocation");
        unsafe { RegCloseKey(item_key) };

        let mut resolved: Option<PathBuf> = None;
        if let Some(icon) = display_icon {
            if let Some(p) = clean_icon_or_cmd_path(&icon) {
                let exe = extract_exe_name(&p.to_string_lossy());
                if !is_ignored_helper_exe(&exe) {
                    resolved = Some(p);
                }
            }
        }
        if resolved.is_none() {
            if let Some(loc) = install_loc {
                let loc_clean = loc.trim().trim_matches('"');
                if !loc_clean.is_empty() {
                    resolved = find_best_exe_in_dir(Path::new(loc_clean), &display_name, 1);
                }
            }
        }

        if let Some(exe_path) = resolved {
            let lower_p = exe_path.to_string_lossy().to_ascii_lowercase();
            let source = if lower_p.contains("\\steamapps\\common\\") {
                "steam"
            } else if lower_p.contains("\\wegameapps\\") || lower_p.contains("\\rail_apps\\") {
                "wegame"
            } else if lower_p.contains("\\riot games\\") {
                "riot"
            } else {
                "registry"
            };
            push_installed(results, seen, display_name, exe_path, source);
        }
    }
    unsafe { RegCloseKey(hkey) };
}

fn extract_vdf_values(content: &str, target_key: &str) -> Vec<String> {
    let mut vals = Vec::new();
    for line in content.lines() {
        let mut tokens = Vec::new();
        let mut chars = line.chars().peekable();
        while let Some(c) = chars.next() {
            if c == '"' {
                let mut tok = String::new();
                while let Some(ch) = chars.next() {
                    if ch == '\\' {
                        if let Some(next_ch) = chars.next() {
                            tok.push(next_ch);
                        }
                    } else if ch == '"' {
                        break;
                    } else {
                        tok.push(ch);
                    }
                }
                tokens.push(tok);
            }
        }
        if tokens.len() >= 2 && tokens[0].eq_ignore_ascii_case(target_key) {
            vals.push(tokens[1].clone());
        }
    }
    vals
}

fn scan_steam_games(results: &mut Vec<InstalledApp>, seen: &mut HashSet<String>) {
    let mut steam_roots: Vec<PathBuf> = Vec::new();
    if let Some(hk) = reg_open_key(HKEY_CURRENT_USER, "Software\\Valve\\Steam", 0) {
        if let Some(p) = reg_query_string(hk, "SteamPath") {
            steam_roots.push(PathBuf::from(p.replace('/', "\\")));
        }
        unsafe { RegCloseKey(hk) };
    }
    if let Some(hk) = reg_open_key(
        HKEY_LOCAL_MACHINE,
        "SOFTWARE\\WOW6432Node\\Valve\\Steam",
        KEY_WOW64_32KEY,
    ) {
        if let Some(p) = reg_query_string(hk, "InstallPath") {
            steam_roots.push(PathBuf::from(p));
        }
        unsafe { RegCloseKey(hk) };
    }
    let default_steam = PathBuf::from("C:\\Program Files (x86)\\Steam");
    if default_steam.is_dir() {
        steam_roots.push(default_steam);
    }

    let mut libraries: Vec<PathBuf> = Vec::new();
    let mut seen_libs: HashSet<String> = HashSet::new();

    for root in steam_roots {
        if !root.is_dir() {
            continue;
        }
        let k = root.to_string_lossy().to_ascii_lowercase();
        if seen_libs.insert(k) {
            libraries.push(root.clone());
        }
        let vdf = root.join("steamapps").join("libraryfolders.vdf");
        if let Ok(text) = fs::read_to_string(&vdf) {
            for lib_path in extract_vdf_values(&text, "path") {
                let pb = PathBuf::from(lib_path.replace('/', "\\"));
                if pb.is_dir() {
                    let lk = pb.to_string_lossy().to_ascii_lowercase();
                    if seen_libs.insert(lk) {
                        libraries.push(pb);
                    }
                }
            }
        }
    }

    for lib in libraries {
        let steamapps = lib.join("steamapps");
        let Ok(entries) = fs::read_dir(&steamapps) else {
            continue;
        };
        for entry in entries.flatten() {
            let fname = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if !fname.starts_with("appmanifest_") || !fname.ends_with(".acf") {
                continue;
            }
            let Ok(text) = fs::read_to_string(entry.path()) else {
                continue;
            };
            let name = extract_vdf_values(&text, "name")
                .into_iter()
                .next()
                .unwrap_or_default();
            let installdir = extract_vdf_values(&text, "installdir")
                .into_iter()
                .next()
                .unwrap_or_default();
            if installdir.is_empty() || name.to_ascii_lowercase().contains("steamworks common redistributables") {
                continue;
            }
            let game_dir = steamapps.join("common").join(&installdir);
            if let Some(exe_path) = find_best_exe_in_dir(&game_dir, &installdir, 3) {
                push_installed(results, seen, name, exe_path, "steam");
            }
        }
    }
}

fn extract_json_string_field(content: &str, key: &str) -> Option<String> {
    let needle = format!("\"{}\"", key);
    let idx = content.find(&needle)?;
    let rest = &content[idx + needle.len()..];
    let colon = rest.find(':')?;
    let after_colon = rest[colon + 1..].trim_start();
    if !after_colon.starts_with('"') {
        return None;
    }
    let mut chars = after_colon[1..].chars();
    let mut out = String::new();
    while let Some(c) = chars.next() {
        if c == '\\' {
            match chars.next() {
                Some('\\') => out.push('\\'),
                Some('"') => out.push('"'),
                Some('/') => out.push('/'),
                Some('n') => out.push('\n'),
                Some('r') => out.push('\r'),
                Some('t') => out.push('\t'),
                Some(other) => out.push(other),
                None => break,
            }
        } else if c == '"' {
            return Some(out);
        } else {
            out.push(c);
        }
    }
    None
}

fn scan_epic_games(results: &mut Vec<InstalledApp>, seen: &mut HashSet<String>) {
    let manifests_dir = Path::new("C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests");
    let Ok(entries) = fs::read_dir(manifests_dir) else {
        return;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.extension().and_then(|e| e.to_str()) != Some("item") {
            continue;
        }
        let Ok(text) = fs::read_to_string(&p) else {
            continue;
        };
        let name = extract_json_string_field(&text, "DisplayName").unwrap_or_default();
        let install_loc = extract_json_string_field(&text, "InstallLocation").unwrap_or_default();
        let launch_exe = extract_json_string_field(&text, "LaunchExecutable").unwrap_or_default();
        if install_loc.is_empty() {
            continue;
        }
        let base = PathBuf::from(&install_loc);
        let exe_path = if !launch_exe.is_empty() {
            let candidate = base.join(launch_exe.replace('/', "\\"));
            if candidate.is_file() {
                Some(candidate)
            } else {
                find_best_exe_in_dir(&base, &name, 3)
            }
        } else {
            find_best_exe_in_dir(&base, &name, 3)
        };
        if let Some(ep) = exe_path {
            push_installed(results, seen, name, ep, "epic");
        }
    }
}

fn scan_wegame_and_riot(results: &mut Vec<InstalledApp>, seen: &mut HashSet<String>) {
    // WeGame common roots across drives
    let drives = ['C', 'D', 'E', 'F', 'G'];
    let mut wegame_dirs: Vec<PathBuf> = Vec::new();
    for drv in drives {
        for rel in ["WeGameApps\\rail_apps", "WeGameApps", "Program Files\\WeGameApps\\rail_apps"] {
            let p = PathBuf::from(format!("{}:\\{}", drv, rel));
            if p.is_dir() {
                wegame_dirs.push(p);
            }
        }
    }
    for root in wegame_dirs {
        let Ok(entries) = fs::read_dir(&root) else {
            continue;
        };
        for entry in entries.flatten() {
            let game_dir = entry.path();
            if !game_dir.is_dir() {
                continue;
            }
            let raw_name = entry.file_name().to_string_lossy().to_string();
            let clean_name = raw_name
                .split('(')
                .next()
                .unwrap_or(&raw_name)
                .trim()
                .to_string();
            if clean_name.eq_ignore_ascii_case("rail_apps") {
                continue;
            }
            if let Some(exe_path) = find_best_exe_in_dir(&game_dir, &clean_name, 3) {
                push_installed(results, seen, clean_name, exe_path, "wegame");
            }
        }
    }

    // Riot Games known layouts across drives
    for drv in drives {
        let riot_root = PathBuf::from(format!("{}:\\Riot Games", drv));
        if !riot_root.is_dir() {
            continue;
        }
        let valorant = riot_root
            .join("VALORANT")
            .join("live")
            .join("ShooterGame")
            .join("Binaries")
            .join("Win64")
            .join("VALORANT-Win64-Shipping.exe");
        if valorant.is_file() {
            push_installed(results, seen, "VALORANT".to_string(), valorant, "riot");
        }
        let lol = riot_root
            .join("League of Legends")
            .join("Game")
            .join("League of Legends.exe");
        if lol.is_file() {
            push_installed(results, seen, "League of Legends".to_string(), lol, "riot");
        }
        if let Ok(entries) = fs::read_dir(&riot_root) {
            for entry in entries.flatten() {
                let dir = entry.path();
                if !dir.is_dir() {
                    continue;
                }
                let folder = entry.file_name().to_string_lossy().to_string();
                if folder.eq_ignore_ascii_case("Riot Client")
                    || folder.eq_ignore_ascii_case("VALORANT")
                    || folder.eq_ignore_ascii_case("League of Legends")
                {
                    continue;
                }
                if let Some(exe_path) = find_best_exe_in_dir(&dir, &folder, 3) {
                    push_installed(results, seen, folder, exe_path, "riot");
                }
            }
        }
    }
}

fn source_priority(source: &str) -> u8 {
    match source {
        "steam" | "epic" | "riot" | "wegame" => 0,
        _ => 1,
    }
}

fn run_scan_installed() {
    let mut results: Vec<InstalledApp> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    // Scan game platforms first so game sources & names win deduplication
    scan_steam_games(&mut results, &mut seen);
    scan_epic_games(&mut results, &mut seen);
    scan_wegame_and_riot(&mut results, &mut seen);

    // Scan Windows Uninstall registry keys (64-bit, 32-bit WOW6432Node, and HKCU)
    const UNINSTALL_PATH: &str = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
    const UNINSTALL_WOW: &str =
        "SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
    scan_uninstall_hive(HKEY_LOCAL_MACHINE, UNINSTALL_PATH, KEY_WOW64_64KEY, &mut results, &mut seen);
    scan_uninstall_hive(HKEY_LOCAL_MACHINE, UNINSTALL_WOW, KEY_WOW64_32KEY, &mut results, &mut seen);
    scan_uninstall_hive(HKEY_CURRENT_USER, UNINSTALL_PATH, 0, &mut results, &mut seen);

    results.sort_by(|a, b| {
        source_priority(a.source)
            .cmp(&source_priority(b.source))
            .then_with(|| a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });

    let mut out = String::from("[");
    for (idx, app) in results.iter().enumerate() {
        if idx > 0 {
            out.push(',');
        }
        out.push_str(&format!(
            "{{\"name\":\"{}\",\"exeName\":\"{}\",\"exePath\":\"{}\",\"source\":\"{}\"}}",
            json_escape(&app.name),
            json_escape(&app.exe_name),
            json_escape(&app.exe_path),
            json_escape(app.source)
        ));
    }
    out.push_str("]\n");

    let stdout = io::stdout();
    let mut lock = stdout.lock();
    let _ = lock.write_all(out.as_bytes());
    let _ = lock.flush();
}

// ============================================================================
// Mode 4: --trim-pids <pid1> <pid2> ...
// ============================================================================

fn run_trim_pids(pids: &[u32]) {
    let mut trimmed = 0usize;
    let mut failed = 0usize;

    for &pid in pids {
        if pid == 0 {
            failed += 1;
            continue;
        }
        let handle = unsafe { OpenProcess(PROCESS_SET_QUOTA | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
        if handle.is_null() {
            failed += 1;
            continue;
        }
        let ok = unsafe { SetProcessWorkingSetSize(handle, usize::MAX, usize::MAX) };
        unsafe { CloseHandle(handle) };
        if ok != 0 {
            trimmed += 1;
        } else {
            failed += 1;
        }
    }

    let out = format!("{{\"ok\":true,\"trimmed\":{},\"failed\":{}}}\n", trimmed, failed);
    let stdout = io::stdout();
    let mut lock = stdout.lock();
    let _ = lock.write_all(out.as_bytes());
    let _ = lock.flush();
}

// ============================================================================
// Entry Point
// ============================================================================

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.iter().any(|a| a == "--lock-state") {
        run_lock_state();
        return;
    }

    if args.iter().any(|a| a == "--fullscreen-state") {
        run_fullscreen_state();
        return;
    }

    if args.iter().any(|a| a == "--watch-locks") {
        let watch_fg = args.iter().any(|a| a == "--watch");
        run_watch(watch_fg, true);
        return;
    }

    if args.is_empty() || args.iter().any(|a| a == "--watch") {
        let watch_locks = args.iter().any(|a| a == "--locks");
        run_watch(true, watch_locks);
        return;
    }

    if args.iter().any(|a| a == "--scan-running") {
        let include_system = args.iter().any(|a| a == "--include-system");
        run_scan_running(include_system);
        return;
    }

    if args.iter().any(|a| a == "--scan-installed") {
        run_scan_installed();
        return;
    }

    if let Some(pos) = args.iter().position(|a| a == "--trim-pids") {
        let pids: Vec<u32> = args[pos + 1..]
            .iter()
            .filter_map(|s| s.parse::<u32>().ok())
            .collect();
        run_trim_pids(&pids);
        return;
    }

    // Default fallback
    run_watch(true, false);
}
