use serde::Serialize;
use serde_json::json;
use std::ffi::{c_void, OsString};
use std::mem::{size_of, zeroed};
use std::os::windows::ffi::OsStringExt;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use windows_sys::core::{GUID, HRESULT};
use windows_sys::Win32::Foundation::{BOOL, LPARAM, RECT, S_OK};
use windows_sys::Win32::Graphics::Gdi::{
    CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, EnumDisplayMonitors, GetDC,
    GetMonitorInfoW, ReleaseDC, SelectObject, SetBrushOrgEx, SetStretchBltMode, StretchBlt,
    BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HALFTONE, HBITMAP, HDC, HGDIOBJ,
    HMONITOR, MONITORINFOEXW, SRCCOPY,
};
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};

// Standard COM/DXGI/D3D11 GUIDs
const IID_IDXGIFACTORY1: GUID = GUID {
    data1: 0x770AAE78,
    data2: 0xF26F,
    data3: 0x4DBA,
    data4: [0xA8, 0x29, 0x25, 0x3C, 0x83, 0xD1, 0xB3, 0x87],
};
const IID_IDXGIOUTPUT1: GUID = GUID {
    data1: 0x00CDDEA8,
    data2: 0x939B,
    data3: 0x4B83,
    data4: [0xA3, 0x40, 0xA6, 0x85, 0x22, 0x66, 0x66, 0xCC],
};
const IID_ID3D11TEXTURE2D: GUID = GUID {
    data1: 0x6F15AAF2,
    data2: 0xD208,
    data3: 0x4E89,
    data4: [0x9A, 0xB4, 0x48, 0x95, 0x35, 0xD3, 0x4F, 0x9C],
};

const DXGI_ERROR_WAIT_TIMEOUT: i32 = 0x887A0027_u32 as i32;
const DXGI_ERROR_ACCESS_LOST: i32 = 0x887A0026_u32 as i32;
const DXGI_ERROR_NOT_FOUND: i32 = 0x887A0002_u32 as i32;

const D3D_DRIVER_TYPE_UNKNOWN: u32 = 0;
const D3D11_SDK_VERSION: u32 = 7;
const D3D11_USAGE_STAGING: u32 = 3;
const D3D11_CPU_ACCESS_READ: u32 = 0x20000;
const D3D11_MAP_READ: u32 = 1;
const D3D_FEATURE_LEVEL_11_0: u32 = 0xB000;
const D3D_FEATURE_LEVEL_10_1: u32 = 0xA100;
const D3D_FEATURE_LEVEL_10_0: u32 = 0xA000;

const MONITORINFOF_PRIMARY: u32 = 1;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenDisplayInfo {
    pub index: usize,
    pub id: String,
    pub device_name: String,
    pub name: String,
    pub primary: bool,
    pub left: i32,
    pub top: i32,
    pub width: i32,
    pub height: i32,
    pub aspect: f64,
}

#[derive(Clone, Debug)]
pub struct ScreenStartOptions {
    pub display_index: usize,
    pub device_name: String,
    pub fps: u32,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenCaptureState {
    pub running: bool,
    pub backend: String,
    pub display_index: usize,
    pub width: u32,
    pub height: u32,
    pub fps: u32,
}

pub struct ScreenCaptureHandle {
    stop_flag: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    state: Arc<Mutex<ScreenCaptureState>>,
}

impl ScreenCaptureHandle {
    pub fn new() -> Self {
        Self {
            stop_flag: Arc::new(AtomicBool::new(false)),
            thread: None,
            state: Arc::new(Mutex::new(ScreenCaptureState::default())),
        }
    }

    pub fn is_running(&self) -> bool {
        self.state.lock().map(|s| s.running).unwrap_or(false)
    }

    pub fn state(&self) -> ScreenCaptureState {
        self.state.lock().map(|s| s.clone()).unwrap_or_default()
    }

    pub fn start<F>(&mut self, opts: ScreenStartOptions, emit: F) -> Result<ScreenCaptureState, String>
    where
        F: Fn(serde_json::Value) + Send + Sync + 'static,
    {
        self.stop();

        let displays = list_displays();
        if displays.is_empty() {
            return Err("No displays found".to_string());
        }
        let target = if !opts.device_name.is_empty() {
            displays
                .iter()
                .find(|d| d.device_name.eq_ignore_ascii_case(&opts.device_name))
                .cloned()
                .or_else(|| displays.get(opts.display_index).cloned())
                .unwrap_or_else(|| displays[0].clone())
        } else {
            displays
                .get(opts.display_index)
                .cloned()
                .unwrap_or_else(|| displays[0].clone())
        };

        let fps = opts.fps.clamp(5, 30);
        let dst_w = opts.width.clamp(16, 64);
        let dst_h = opts.height.clamp(9, 36);

        let initial_backend = match probe_dxgi_available(&target) {
            true => "dxgi".to_string(),
            false => "gdi".to_string(),
        };

        let next_state = ScreenCaptureState {
            running: true,
            backend: initial_backend.clone(),
            display_index: target.index,
            width: dst_w,
            height: dst_h,
            fps,
        };
        if let Ok(mut st) = self.state.lock() {
            *st = next_state.clone();
        }

        let stop = Arc::new(AtomicBool::new(false));
        self.stop_flag = stop.clone();
        let state_ref = self.state.clone();
        let emit_arc = Arc::new(Mutex::new(emit));

        let handle = thread::spawn(move || {
            run_screen_loop(target, fps, dst_w as usize, dst_h as usize, stop, state_ref, emit_arc);
        });
        self.thread = Some(handle);
        Ok(next_state)
    }

    pub fn stop(&mut self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        if let Some(h) = self.thread.take() {
            let _ = h.join();
        }
        if let Ok(mut st) = self.state.lock() {
            st.running = false;
            st.backend.clear();
        }
    }
}

impl Drop for ScreenCaptureHandle {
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

fn to_wide_null(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn wide_slice_to_string(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    OsString::from_wide(&buf[..end]).to_string_lossy().into_owned()
}

pub fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    let mut i = 0;
    while i < bytes.len() {
        let b0 = bytes[i] as u32;
        let has1 = i + 1 < bytes.len();
        let has2 = i + 2 < bytes.len();
        let b1 = if has1 { bytes[i + 1] as u32 } else { 0 };
        let b2 = if has2 { bytes[i + 2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        if has1 {
            out.push(TABLE[((triple >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if has2 {
            out.push(TABLE[(triple & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        i += 3;
    }
    out
}

/// Fast grid box-sampling from tightly or loosely strided BGRA pixels into tightly packed RGB bytes.
pub fn downsample_bgra_to_rgb(
    bgra: &[u8],
    src_w: usize,
    src_h: usize,
    src_stride: usize,
    dst_w: usize,
    dst_h: usize,
) -> Vec<u8> {
    if src_w == 0 || src_h == 0 || dst_w == 0 || dst_h == 0 || src_stride < src_w * 4 {
        return vec![0u8; dst_w * dst_h * 3];
    }
    let mut out = vec![0u8; dst_w * dst_h * 3];
    for dy in 0..dst_h {
        let y0 = (dy * src_h) / dst_h;
        let y1 = (((dy + 1) * src_h) / dst_h).max(y0 + 1).min(src_h);
        // Sample at most 4 rows per cell to keep CPU usage tiny even on 4K displays
        let y_step = ((y1 - y0) / 4).max(1);
        for dx in 0..dst_w {
            let x0 = (dx * src_w) / dst_w;
            let x1 = (((dx + 1) * src_w) / dst_w).max(x0 + 1).min(src_w);
            let x_step = ((x1 - x0) / 4).max(1);

            let mut sum_r: u32 = 0;
            let mut sum_g: u32 = 0;
            let mut sum_b: u32 = 0;
            let mut count: u32 = 0;

            let mut sy = y0;
            while sy < y1 {
                let row_off = sy * src_stride;
                let mut sx = x0;
                while sx < x1 {
                    let off = row_off + sx * 4;
                    if off + 2 < bgra.len() {
                        sum_b += bgra[off] as u32;
                        sum_g += bgra[off + 1] as u32;
                        sum_r += bgra[off + 2] as u32;
                        count += 1;
                    }
                    sx += x_step;
                }
                sy += y_step;
            }
            let out_off = (dy * dst_w + dx) * 3;
            if count > 0 {
                out[out_off] = (sum_r / count) as u8;
                out[out_off + 1] = (sum_g / count) as u8;
                out[out_off + 2] = (sum_b / count) as u8;
            }
        }
    }
    out
}

unsafe extern "system" fn enum_monitor_cb(
    hmon: HMONITOR,
    _hdc: HDC,
    _rc: *mut RECT,
    lparam: LPARAM,
) -> BOOL {
    let list = &mut *(lparam as *mut Vec<ScreenDisplayInfo>);
    let mut info: MONITORINFOEXW = zeroed();
    info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    if GetMonitorInfoW(hmon, &mut info as *mut _ as *mut _) != 0 {
        let r = info.monitorInfo.rcMonitor;
        let w = (r.right - r.left).max(1);
        let h = (r.bottom - r.top).max(1);
        let aspect = ((w as f64 / h as f64) * 1000.0).round() / 1000.0;
        let device_name = wide_slice_to_string(&info.szDevice);
        let primary = (info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY) != 0;
        list.push(ScreenDisplayInfo {
            index: list.len(),
            id: format!("native-display-{}", list.len()),
            device_name,
            name: if primary {
                "主显示器".to_string()
            } else {
                format!("显示器 {}", list.len() + 1)
            },
            primary,
            left: r.left,
            top: r.top,
            width: w,
            height: h,
            aspect,
        });
    }
    1
}

pub fn list_displays() -> Vec<ScreenDisplayInfo> {
    let mut displays: Vec<ScreenDisplayInfo> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(
            0,
            null(),
            Some(enum_monitor_cb),
            &mut displays as *mut _ as LPARAM,
        );
    }
    // Keep primary monitor first for deterministic index 0
    displays.sort_by_key(|d| (!d.primary, d.left, d.top));
    for (idx, d) in displays.iter_mut().enumerate() {
        d.index = idx;
        d.id = format!("native-display-{}", idx);
        d.name = if d.primary {
            format!("主显示器 ({}x{})", d.width, d.height)
        } else {
            format!("显示器 {} ({}x{})", idx + 1, d.width, d.height)
        };
    }
    displays
}

// =========================================================================
// Raw COM helpers for DXGI Desktop Duplication (zero extra crates)
// =========================================================================

#[repr(C)]
struct ComObject {
    vtable: *const *const c_void,
}

unsafe fn com_release(ptr: *mut c_void) {
    if ptr.is_null() {
        return;
    }
    let obj = &*(ptr as *const ComObject);
    let release_fn: extern "system" fn(*mut c_void) -> u32 =
        std::mem::transmute(*obj.vtable.add(2));
    release_fn(ptr);
}

unsafe fn com_query_interface(ptr: *mut c_void, iid: *const GUID, out: *mut *mut c_void) -> HRESULT {
    let obj = &*(ptr as *const ComObject);
    let qi_fn: extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> HRESULT =
        std::mem::transmute(*obj.vtable.add(0));
    qi_fn(ptr, iid, out)
}

#[repr(C)]
struct DxgiOutputDesc {
    device_name: [u16; 32],
    desktop_coordinates: RECT,
    attached_to_desktop: BOOL,
    rotation: u32,
    monitor: HMONITOR,
}

#[repr(C)]
struct DxgiSampleDesc {
    count: u32,
    quality: u32,
}

#[repr(C)]
struct D3d11Texture2dDesc {
    width: u32,
    height: u32,
    mip_levels: u32,
    array_size: u32,
    format: u32,
    sample_desc: DxgiSampleDesc,
    usage: u32,
    bind_flags: u32,
    cpu_access_flags: u32,
    misc_flags: u32,
}

#[repr(C)]
struct D3d11MappedSubresource {
    p_data: *mut c_void,
    row_pitch: u32,
    depth_pitch: u32,
}

#[repr(C)]
struct DxgiOutduplFrameInfo {
    last_present_time: i64,
    last_mouse_update_time: i64,
    accumulated_frames: u32,
    rects_coalesced: BOOL,
    protected_content_masked_out: BOOL,
    pointer_position_x: i32,
    pointer_position_y: i32,
    pointer_visible: BOOL,
    total_metadata_buffer_size: u32,
    pointer_shape_buffer_size: u32,
}

type CreateDxgiFactory1Fn = unsafe extern "system" fn(*const GUID, *mut *mut c_void) -> HRESULT;
type D3d11CreateDeviceFn = unsafe extern "system" fn(
    *mut c_void,      // pAdapter
    u32,              // DriverType
    isize,            // Software
    u32,              // Flags
    *const u32,       // pFeatureLevels
    u32,              // FeatureLevels
    u32,              // SDKVersion
    *mut *mut c_void, // ppDevice
    *mut u32,         // pFeatureLevel
    *mut *mut c_void, // ppImmediateContext
) -> HRESULT;

struct DxgiCapturer {
    device: *mut c_void,
    context: *mut c_void,
    duplication: *mut c_void,
    staging: *mut c_void,
    src_w: usize,
    src_h: usize,
    dst_w: usize,
    dst_h: usize,
    last_rgb: Vec<u8>,
}

unsafe impl Send for DxgiCapturer {}

impl Drop for DxgiCapturer {
    fn drop(&mut self) {
        unsafe {
            com_release(self.staging);
            com_release(self.duplication);
            com_release(self.context);
            com_release(self.device);
        }
    }
}

fn load_dxgi_and_d3d11() -> Result<(CreateDxgiFactory1Fn, D3d11CreateDeviceFn), String> {
    unsafe {
        let dxgi_mod = LoadLibraryW(to_wide_null("dxgi.dll").as_ptr());
        if dxgi_mod == 0 {
            return Err("dxgi.dll load failed".to_string());
        }
        let d3d_mod = LoadLibraryW(to_wide_null("d3d11.dll").as_ptr());
        if d3d_mod == 0 {
            return Err("d3d11.dll load failed".to_string());
        }
        let factory_sym = GetProcAddress(dxgi_mod, b"CreateDXGIFactory1\0".as_ptr())
            .ok_or_else(|| "CreateDXGIFactory1 not found".to_string())?;
        let d3d_sym = GetProcAddress(d3d_mod, b"D3D11CreateDevice\0".as_ptr())
            .ok_or_else(|| "D3D11CreateDevice not found".to_string())?;
        Ok((
            std::mem::transmute(factory_sym),
            std::mem::transmute(d3d_sym),
        ))
    }
}

fn probe_dxgi_available(target: &ScreenDisplayInfo) -> bool {
    DxgiCapturer::new(target, 32, 18).is_ok()
}

impl DxgiCapturer {
    fn new(target: &ScreenDisplayInfo, dst_w: usize, dst_h: usize) -> Result<Self, String> {
        let (create_factory, create_device) = load_dxgi_and_d3d11()?;
        unsafe {
            let mut factory: *mut c_void = null_mut();
            let hr = create_factory(&IID_IDXGIFACTORY1, &mut factory);
            if hr != S_OK || factory.is_null() {
                return Err(format!("CreateDXGIFactory1 failed: 0x{:08X}", hr as u32));
            }

            let f_obj = &*(factory as *const ComObject);
            // IDXGIFactory1::EnumAdapters1 is vtable slot 12
            let enum_adapters1: extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> HRESULT =
                std::mem::transmute(*f_obj.vtable.add(12));

            let mut matched_adapter: *mut c_void = null_mut();
            let mut matched_output: *mut c_void = null_mut();
            let mut matched_w: usize = target.width.max(1) as usize;
            let mut matched_h: usize = target.height.max(1) as usize;

            let mut a_idx: u32 = 0;
            'outer: loop {
                let mut adapter: *mut c_void = null_mut();
                let ahr = enum_adapters1(factory, a_idx, &mut adapter);
                if ahr == DXGI_ERROR_NOT_FOUND || ahr != S_OK || adapter.is_null() {
                    break;
                }
                let a_obj = &*(adapter as *const ComObject);
                // IDXGIAdapter::EnumOutputs is vtable slot 7
                let enum_outputs: extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> HRESULT =
                    std::mem::transmute(*a_obj.vtable.add(7));

                let mut o_idx: u32 = 0;
                loop {
                    let mut output: *mut c_void = null_mut();
                    let ohr = enum_outputs(adapter, o_idx, &mut output);
                    if ohr == DXGI_ERROR_NOT_FOUND || ohr != S_OK || output.is_null() {
                        break;
                    }
                    let o_obj = &*(output as *const ComObject);
                    // IDXGIOutput::GetDesc is vtable slot 7
                    let get_desc: extern "system" fn(*mut c_void, *mut DxgiOutputDesc) -> HRESULT =
                        std::mem::transmute(*o_obj.vtable.add(7));
                    let mut desc: DxgiOutputDesc = zeroed();
                    if get_desc(output, &mut desc) == S_OK && desc.attached_to_desktop != 0 {
                        let rc = desc.desktop_coordinates;
                        let out_name = wide_slice_to_string(&desc.device_name);
                        let coords_match = rc.left == target.left && rc.top == target.top;
                        let name_match = !target.device_name.is_empty()
                            && out_name.eq_ignore_ascii_case(&target.device_name);
                        if coords_match || name_match {
                            matched_adapter = adapter;
                            matched_output = output;
                            matched_w = (rc.right - rc.left).max(1) as usize;
                            matched_h = (rc.bottom - rc.top).max(1) as usize;
                            break 'outer;
                        }
                    }
                    com_release(output);
                    o_idx += 1;
                }
                com_release(adapter);
                a_idx += 1;
            }

            com_release(factory);

            if matched_adapter.is_null() || matched_output.is_null() {
                com_release(matched_output);
                com_release(matched_adapter);
                return Err("Matching DXGI output not found".to_string());
            }

            let levels = [
                D3D_FEATURE_LEVEL_11_0,
                D3D_FEATURE_LEVEL_10_1,
                D3D_FEATURE_LEVEL_10_0,
            ];
            let mut device: *mut c_void = null_mut();
            let mut context: *mut c_void = null_mut();
            let mut actual_level: u32 = 0;
            let dhr = create_device(
                matched_adapter,
                D3D_DRIVER_TYPE_UNKNOWN,
                0,
                0,
                levels.as_ptr(),
                levels.len() as u32,
                D3D11_SDK_VERSION,
                &mut device,
                &mut actual_level,
                &mut context,
            );
            com_release(matched_adapter);
            if dhr != S_OK || device.is_null() || context.is_null() {
                com_release(matched_output);
                com_release(context);
                com_release(device);
                return Err(format!("D3D11CreateDevice failed: 0x{:08X}", dhr as u32));
            }

            let mut output1: *mut c_void = null_mut();
            let qhr = com_query_interface(matched_output, &IID_IDXGIOUTPUT1, &mut output1);
            com_release(matched_output);
            if qhr != S_OK || output1.is_null() {
                com_release(context);
                com_release(device);
                return Err("QueryInterface(IDXGIOutput1) failed".to_string());
            }

            let o1_obj = &*(output1 as *const ComObject);
            // IDXGIOutput1::DuplicateOutput is vtable slot 22
            let duplicate_output: extern "system" fn(
                *mut c_void,
                *mut c_void,
                *mut *mut c_void,
            ) -> HRESULT = std::mem::transmute(*o1_obj.vtable.add(22));

            let mut duplication: *mut c_void = null_mut();
            let dup_hr = duplicate_output(output1, device, &mut duplication);
            com_release(output1);
            if dup_hr != S_OK || duplication.is_null() {
                com_release(context);
                com_release(device);
                return Err(format!("DuplicateOutput failed: 0x{:08X}", dup_hr as u32));
            }

            Ok(Self {
                device,
                context,
                duplication,
                staging: null_mut(),
                src_w: matched_w,
                src_h: matched_h,
                dst_w,
                dst_h,
                last_rgb: vec![0u8; dst_w * dst_h * 3],
            })
        }
    }

    fn ensure_staging(&mut self, tex: *mut c_void) -> Result<(), String> {
        unsafe {
            let t_obj = &*(tex as *const ComObject);
            // ID3D11Texture2D::GetDesc is vtable slot 10
            let get_desc: extern "system" fn(*mut c_void, *mut D3d11Texture2dDesc) =
                std::mem::transmute(*t_obj.vtable.add(10));
            let mut desc: D3d11Texture2dDesc = zeroed();
            get_desc(tex, &mut desc);

            if !self.staging.is_null()
                && self.src_w == desc.width as usize
                && self.src_h == desc.height as usize
            {
                return Ok(());
            }
            if !self.staging.is_null() {
                com_release(self.staging);
                self.staging = null_mut();
            }

            self.src_w = desc.width as usize;
            self.src_h = desc.height as usize;

            let stage_desc = D3d11Texture2dDesc {
                width: desc.width,
                height: desc.height,
                mip_levels: 1,
                array_size: 1,
                format: desc.format,
                sample_desc: DxgiSampleDesc { count: 1, quality: 0 },
                usage: D3D11_USAGE_STAGING,
                bind_flags: 0,
                cpu_access_flags: D3D11_CPU_ACCESS_READ,
                misc_flags: 0,
            };

            let d_obj = &*(self.device as *const ComObject);
            // ID3D11Device::CreateTexture2D is vtable slot 5
            let create_tex2d: extern "system" fn(
                *mut c_void,
                *const D3d11Texture2dDesc,
                *const c_void,
                *mut *mut c_void,
            ) -> HRESULT = std::mem::transmute(*d_obj.vtable.add(5));
            let mut staging: *mut c_void = null_mut();
            let hr = create_tex2d(self.device, &stage_desc, null(), &mut staging);
            if hr != S_OK || staging.is_null() {
                return Err(format!("CreateTexture2D(staging) failed: 0x{:08X}", hr as u32));
            }
            self.staging = staging;
            Ok(())
        }
    }

    /// Returns Ok(Some(rgb)) on new frame, Ok(None) on timeout (reuse last), Err(access_lost) on fatal error.
    fn capture_rgb(&mut self) -> Result<Vec<u8>, bool> {
        unsafe {
            let dup_obj = &*(self.duplication as *const ComObject);
            // IDXGIOutputDuplication::AcquireNextFrame is slot 8, ReleaseFrame is slot 14
            let acquire: extern "system" fn(
                *mut c_void,
                u32,
                *mut DxgiOutduplFrameInfo,
                *mut *mut c_void,
            ) -> HRESULT = std::mem::transmute(*dup_obj.vtable.add(8));
            let release_frame: extern "system" fn(*mut c_void) -> HRESULT =
                std::mem::transmute(*dup_obj.vtable.add(14));

            let mut frame_info: DxgiOutduplFrameInfo = zeroed();
            let mut resource: *mut c_void = null_mut();
            let hr = acquire(self.duplication, 45, &mut frame_info, &mut resource);
            if hr == DXGI_ERROR_WAIT_TIMEOUT {
                return Ok(self.last_rgb.clone());
            }
            if hr == DXGI_ERROR_ACCESS_LOST || hr != S_OK || resource.is_null() {
                if !resource.is_null() {
                    com_release(resource);
                }
                return Err(hr == DXGI_ERROR_ACCESS_LOST);
            }

            let mut tex: *mut c_void = null_mut();
            let qhr = com_query_interface(resource, &IID_ID3D11TEXTURE2D, &mut tex);
            com_release(resource);
            if qhr != S_OK || tex.is_null() {
                let _ = release_frame(self.duplication);
                return Err(false);
            }

            let ensure_ok = self.ensure_staging(tex).is_ok();
            if ensure_ok {
                let ctx_obj = &*(self.context as *const ComObject);
                // ID3D11DeviceContext: Map=14, Unmap=15, CopyResource=47
                let copy_res: extern "system" fn(*mut c_void, *mut c_void, *mut c_void) =
                    std::mem::transmute(*ctx_obj.vtable.add(47));
                let map_fn: extern "system" fn(
                    *mut c_void,
                    *mut c_void,
                    u32,
                    u32,
                    u32,
                    *mut D3d11MappedSubresource,
                ) -> HRESULT = std::mem::transmute(*ctx_obj.vtable.add(14));
                let unmap_fn: extern "system" fn(*mut c_void, *mut c_void, u32) =
                    std::mem::transmute(*ctx_obj.vtable.add(15));

                copy_res(self.context, self.staging, tex);
                let mut mapped: D3d11MappedSubresource = zeroed();
                if map_fn(self.context, self.staging, 0, D3D11_MAP_READ, 0, &mut mapped) == S_OK
                    && !mapped.p_data.is_null()
                {
                    let stride = mapped.row_pitch as usize;
                    let total_bytes = stride * self.src_h;
                    let slice = std::slice::from_raw_parts(mapped.p_data as *const u8, total_bytes);
                    self.last_rgb = downsample_bgra_to_rgb(
                        slice,
                        self.src_w,
                        self.src_h,
                        stride,
                        self.dst_w,
                        self.dst_h,
                    );
                    unmap_fn(self.context, self.staging, 0);
                }
            }

            com_release(tex);
            let _ = release_frame(self.duplication);
            if !ensure_ok {
                return Err(false);
            }
            Ok(self.last_rgb.clone())
        }
    }
}

// =========================================================================
// Fallback: Win32 GDI StretchBlt directly into tiny top-down 32bpp DIB
// =========================================================================

struct GdiCapturer {
    target: ScreenDisplayInfo,
    screen_dc: HDC,
    mem_dc: HDC,
    dib: HBITMAP,
    old_obj: HGDIOBJ,
    bits: *mut u8,
    dst_w: usize,
    dst_h: usize,
}

unsafe impl Send for GdiCapturer {}

impl Drop for GdiCapturer {
    fn drop(&mut self) {
        unsafe {
            if self.mem_dc != 0 {
                if self.old_obj != 0 {
                    SelectObject(self.mem_dc, self.old_obj);
                }
                if self.dib != 0 {
                    DeleteObject(self.dib);
                }
                DeleteDC(self.mem_dc);
            }
            if self.screen_dc != 0 {
                ReleaseDC(0, self.screen_dc);
            }
        }
    }
}

impl GdiCapturer {
    fn new(target: ScreenDisplayInfo, dst_w: usize, dst_h: usize) -> Result<Self, String> {
        unsafe {
            let screen_dc = GetDC(0);
            if screen_dc == 0 {
                return Err("GetDC(0) failed".to_string());
            }
            let mem_dc = CreateCompatibleDC(screen_dc);
            if mem_dc == 0 {
                ReleaseDC(0, screen_dc);
                return Err("CreateCompatibleDC failed".to_string());
            }
            let bmi = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: dst_w as i32,
                    biHeight: -(dst_h as i32), // top-down
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB,
                    biSizeImage: (dst_w * dst_h * 4) as u32,
                    biXPelsPerMeter: 0,
                    biYPelsPerMeter: 0,
                    biClrUsed: 0,
                    biClrImportant: 0,
                },
                bmiColors: zeroed(),
            };
            let mut bits_ptr: *mut c_void = null_mut();
            let dib = CreateDIBSection(mem_dc, &bmi, DIB_RGB_COLORS, &mut bits_ptr, 0, 0);
            if dib == 0 || bits_ptr.is_null() {
                DeleteDC(mem_dc);
                ReleaseDC(0, screen_dc);
                return Err("CreateDIBSection failed".to_string());
            }
            let old_obj = SelectObject(mem_dc, dib);
            SetStretchBltMode(mem_dc, HALFTONE);
            let _ = SetBrushOrgEx(mem_dc, 0, 0, null_mut());
            Ok(Self {
                target,
                screen_dc,
                mem_dc,
                dib,
                old_obj,
                bits: bits_ptr as *mut u8,
                dst_w,
                dst_h,
            })
        }
    }

    fn capture_rgb(&mut self) -> Result<Vec<u8>, String> {
        unsafe {
            let ok = StretchBlt(
                self.mem_dc,
                0,
                0,
                self.dst_w as i32,
                self.dst_h as i32,
                self.screen_dc,
                self.target.left,
                self.target.top,
                self.target.width,
                self.target.height,
                SRCCOPY,
            );
            if ok == 0 {
                return Err("StretchBlt failed".to_string());
            }
            let total = self.dst_w * self.dst_h * 4;
            let bgra = std::slice::from_raw_parts(self.bits, total);
            let mut rgb = vec![0u8; self.dst_w * self.dst_h * 3];
            for i in 0..(self.dst_w * self.dst_h) {
                rgb[i * 3] = bgra[i * 4 + 2];
                rgb[i * 3 + 1] = bgra[i * 4 + 1];
                rgb[i * 3 + 2] = bgra[i * 4];
            }
            Ok(rgb)
        }
    }
}

fn run_screen_loop<F>(
    target: ScreenDisplayInfo,
    fps: u32,
    dst_w: usize,
    dst_h: usize,
    stop: Arc<AtomicBool>,
    state_ref: Arc<Mutex<ScreenCaptureState>>,
    emit: Arc<Mutex<F>>,
) where
    F: Fn(serde_json::Value) + Send + Sync + 'static,
{
    let frame_interval = Duration::from_millis((1000 / fps.max(1)).max(16) as u64);
    let mut dxgi_cap = DxgiCapturer::new(&target, dst_w, dst_h).ok();
    let mut gdi_cap: Option<GdiCapturer> = None;
    let mut dxgi_errors: u32 = 0;

    if dxgi_cap.is_none() {
        gdi_cap = GdiCapturer::new(target.clone(), dst_w, dst_h).ok();
        if let Ok(mut st) = state_ref.lock() {
            st.backend = if gdi_cap.is_some() { "gdi" } else { "none" }.to_string();
        }
    }

    while !stop.load(Ordering::SeqCst) {
        let tick_start = Instant::now();
        let mut emitted_frame: Option<(&str, Vec<u8>)> = None;

        if let Some(ref mut dc) = dxgi_cap {
            match dc.capture_rgb() {
                Ok(rgb) => {
                    dxgi_errors = 0;
                    emitted_frame = Some(("dxgi", rgb));
                }
                Err(_) => {
                    dxgi_errors += 1;
                    if dxgi_errors >= 3 {
                        dxgi_cap = None;
                        gdi_cap = GdiCapturer::new(target.clone(), dst_w, dst_h).ok();
                        if let Ok(mut st) = state_ref.lock() {
                            st.backend = if gdi_cap.is_some() { "gdi" } else { "none" }.to_string();
                        }
                    }
                }
            }
        } else if let Some(ref mut gc) = gdi_cap {
            if let Ok(rgb) = gc.capture_rgb() {
                emitted_frame = Some(("gdi", rgb));
            }
        } else {
            break;
        }

        if let Some((backend, rgb)) = emitted_frame {
            let packet = json!({
                "type": "screen.frame",
                "backend": backend,
                "displayIndex": target.index,
                "width": dst_w,
                "height": dst_h,
                "rgbBase64": encode_base64(&rgb),
                "ts": now_ms(),
            });
            if let Ok(cb) = emit.lock() {
                cb(packet);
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
    fn encode_base64_matches_rfc4648() {
        assert_eq!(encode_base64(b""), "");
        assert_eq!(encode_base64(b"f"), "Zg==");
        assert_eq!(encode_base64(b"fo"), "Zm8=");
        assert_eq!(encode_base64(b"foo"), "Zm9v");
        assert_eq!(encode_base64(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn downsample_bgra_to_rgb_samples_quadrants() {
        // 2x2 image in BGRA order: TL=Red, TR=Green, BL=Blue, BR=White
        let bgra: Vec<u8> = vec![
            0, 0, 255, 255, 0, 255, 0, 255,
            255, 0, 0, 255, 255, 255, 255, 255,
        ];
        let rgb = downsample_bgra_to_rgb(&bgra, 2, 2, 8, 2, 2);
        assert_eq!(rgb, vec![255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]);
    }

    #[test]
    fn list_displays_returns_valid_geometry() {
        let displays = list_displays();
        for d in displays {
            assert!(d.width > 0 && d.height > 0);
            assert!(d.aspect > 0.0);
        }
    }
}
