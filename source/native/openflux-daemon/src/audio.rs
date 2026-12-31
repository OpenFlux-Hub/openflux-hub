use crate::fft::StereoSpectrumAnalyzer;
use crate::watcher::query_process_image_path;
use serde::Serialize;
use serde_json::json;
use std::collections::HashSet;
use std::ffi::{c_void, OsString};
use std::mem::{size_of, zeroed};
use std::os::windows::ffi::OsStringExt;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use windows_sys::core::GUID;
use windows_sys::Win32::Foundation::{CloseHandle, S_FALSE, S_OK};
use windows_sys::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
    COINIT_MULTITHREADED,
};
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows_sys::Win32::System::Threading::{CreateEventW, SetEvent, WaitForSingleObject, INFINITE};

// Standard Win32 WASAPI / Core Audio GUIDs
const CLSID_MMDEVICE_ENUMERATOR: GUID = GUID {
    data1: 0xBCDE0395,
    data2: 0xE52F,
    data3: 0x467C,
    data4: [0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E],
};
const IID_IMMDEVICE_ENUMERATOR: GUID = GUID {
    data1: 0xA95664D2,
    data2: 0x9614,
    data3: 0x4F35,
    data4: [0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6],
};
const IID_IAUDIO_CLIENT: GUID = GUID {
    data1: 0x1CB9AD4C,
    data2: 0xDBFA,
    data3: 0x4C32,
    data4: [0xB1, 0x78, 0xC2, 0xF5, 0x68, 0xA7, 0x03, 0xB2],
};
const IID_IAUDIO_CAPTURE_CLIENT: GUID = GUID {
    data1: 0xC8ADBD64,
    data2: 0xE71E,
    data3: 0x48A0,
    data4: [0xA4, 0xDE, 0x18, 0x5C, 0x39, 0x5C, 0xD3, 0x17],
};
const IID_IAUDIO_SESSION_MANAGER2: GUID = GUID {
    data1: 0x77AA99A0,
    data2: 0x1BD6,
    data3: 0x484F,
    data4: [0x8B, 0xC7, 0x2C, 0x65, 0x4C, 0x9A, 0x9B, 0x6F],
};
const IID_IAUDIO_SESSION_CONTROL2: GUID = GUID {
    data1: 0xBFB7FF88,
    data2: 0x7239,
    data3: 0x4FC9,
    data4: [0x8F, 0xA2, 0x07, 0xC9, 0x50, 0xBE, 0x9C, 0x6D],
};
const IID_IUNKNOWN: GUID = GUID {
    data1: 0x00000000,
    data2: 0x0000,
    data3: 0x0000,
    data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
};
const IID_IAGILE_OBJECT: GUID = GUID {
    data1: 0x94EA2B94,
    data2: 0xE9CC,
    data3: 0x49E0,
    data4: [0xC0, 0xFF, 0xEE, 0x64, 0xCA, 0x8F, 0x5B, 0x90],
};
const IID_IACTIVATE_AUDIO_INTERFACE_COMPLETION_HANDLER: GUID = GUID {
    data1: 0x41D949AB,
    data2: 0x9862,
    data3: 0x444A,
    data4: [0x80, 0xF6, 0xC2, 0x61, 0x33, 0x4D, 0xA5, 0xEB],
};

// Property key: PKEY_Device_FriendlyName
#[repr(C)]
#[derive(Copy, Clone)]
struct PropertyKey {
    fmtid: GUID,
    pid: u32,
}

const PKEY_DEVICE_FRIENDLY_NAME: PropertyKey = PropertyKey {
    fmtid: GUID {
        data1: 0xA45C254E,
        data2: 0xDF1C,
        data3: 0x4EFD,
        data4: [0x80, 0x20, 0x67, 0xD1, 0x46, 0xA8, 0x50, 0xE0],
    },
    pid: 14,
};

const E_RENDER: i32 = 0;
const E_CAPTURE: i32 = 1;
const E_CONSOLE: i32 = 0;
const DEVICE_STATE_ACTIVE: u32 = 1;
const STGM_READ: u32 = 0;
const VT_LPWSTR: u16 = 31;
const VT_BLOB: u16 = 65;

const AUDCLNT_SHAREMODE_SHARED: i32 = 0;
const AUDCLNT_STREAMFLAGS_LOOPBACK: u32 = 0x0002_0000;
const AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM: u32 = 0x8000_0000;
const AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY: u32 = 0x0800_0000;
const AUDCLNT_BUFFERFLAGS_SILENT: u32 = 0x2;

const WAVE_FORMAT_PCM: u16 = 1;
const WAVE_FORMAT_IEEE_FLOAT: u16 = 3;
const WAVE_FORMAT_EXTENSIBLE: u16 = 0xFFFE;
const KSDATAFORMAT_SUBTYPE_IEEE_FLOAT_DATA1: u32 = 0x0000_0003;
const KSDATAFORMAT_SUBTYPE_PCM_DATA1: u32 = 0x0000_0001;

const AUDIO_SESSION_STATE_ACTIVE: i32 = 1;
const AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK: u32 = 1;
const PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE: u32 = 0;

#[repr(C)]
#[derive(Copy, Clone)]
struct WaveFormatEx {
    w_format_tag: u16,
    n_channels: u16,
    n_samples_per_sec: u32,
    n_avg_bytes_per_sec: u32,
    n_block_align: u16,
    w_bits_per_sample: u16,
    cb_size: u16,
}

#[repr(C)]
#[derive(Copy, Clone)]
struct WaveFormatExtensible {
    format: WaveFormatEx,
    w_valid_bits_per_sample: u16,
    dw_channel_mask: u32,
    sub_format: GUID,
}

#[repr(C)]
struct PropVariantRaw {
    vt: u16,
    reserved1: u16,
    reserved2: u16,
    reserved3: u16,
    data1: usize,
    data2: usize,
}

#[repr(C)]
struct AudioClientProcessLoopbackParams {
    target_process_id: u32,
    process_loopback_mode: u32,
}

#[repr(C)]
struct AudioClientActivationParams {
    activation_type: u32,
    process_loopback_params: AudioClientProcessLoopbackParams,
}

// --- Minimal COM VTable definitions (exact x86_64 Windows order) ---

#[repr(C)]
struct IUnknownVtbl {
    query_interface: unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> i32,
    add_ref: unsafe extern "system" fn(*mut c_void) -> u32,
    release: unsafe extern "system" fn(*mut c_void) -> u32,
}

#[repr(C)]
struct ComPtr(*mut c_void);

unsafe impl Send for ComPtr {}

impl ComPtr {
    fn as_ptr(&self) -> *mut c_void {
        self.0
    }
    fn vtbl<T>(&self) -> &T {
        unsafe { &*(*(self.0 as *mut *const T)) }
    }
}

impl Drop for ComPtr {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                let vtbl = &*(*(self.0 as *mut *const IUnknownVtbl));
                (vtbl.release)(self.0);
            }
            self.0 = null_mut();
        }
    }
}

#[repr(C)]
struct IMMDeviceEnumeratorVtbl {
    base: IUnknownVtbl,
    enum_audio_endpoints: unsafe extern "system" fn(*mut c_void, i32, u32, *mut *mut c_void) -> i32,
    get_default_audio_endpoint: unsafe extern "system" fn(*mut c_void, i32, i32, *mut *mut c_void) -> i32,
    get_device: unsafe extern "system" fn(*mut c_void, *const u16, *mut *mut c_void) -> i32,
    register_endpoint_notification_callback: *const c_void,
    unregister_endpoint_notification_callback: *const c_void,
}

#[repr(C)]
struct IMMDeviceCollectionVtbl {
    base: IUnknownVtbl,
    get_count: unsafe extern "system" fn(*mut c_void, *mut u32) -> i32,
    item: unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> i32,
}

#[repr(C)]
struct IMMDeviceVtbl {
    base: IUnknownVtbl,
    activate: unsafe extern "system" fn(*mut c_void, *const GUID, u32, *mut c_void, *mut *mut c_void) -> i32,
    open_property_store: unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> i32,
    get_id: unsafe extern "system" fn(*mut c_void, *mut *mut u16) -> i32,
    get_state: unsafe extern "system" fn(*mut c_void, *mut u32) -> i32,
}

#[repr(C)]
struct IPropertyStoreVtbl {
    base: IUnknownVtbl,
    get_count: *const c_void,
    get_at: *const c_void,
    get_value: unsafe extern "system" fn(*mut c_void, *const PropertyKey, *mut PropVariantRaw) -> i32,
}

#[repr(C)]
struct IAudioClientVtbl {
    base: IUnknownVtbl,
    initialize: unsafe extern "system" fn(*mut c_void, i32, u32, i64, i64, *const WaveFormatEx, *const GUID) -> i32,
    get_buffer_size: unsafe extern "system" fn(*mut c_void, *mut u32) -> i32,
    get_stream_latency: *const c_void,
    get_current_padding: *const c_void,
    is_format_supported: *const c_void,
    get_mix_format: unsafe extern "system" fn(*mut c_void, *mut *mut WaveFormatEx) -> i32,
    get_device_period: *const c_void,
    start: unsafe extern "system" fn(*mut c_void) -> i32,
    stop: unsafe extern "system" fn(*mut c_void) -> i32,
    reset: *const c_void,
    set_event_handle: *const c_void,
    get_service: unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> i32,
}

#[repr(C)]
struct IAudioCaptureClientVtbl {
    base: IUnknownVtbl,
    get_buffer: unsafe extern "system" fn(*mut c_void, *mut *mut u8, *mut u32, *mut u32, *mut u64, *mut u64) -> i32,
    release_buffer: unsafe extern "system" fn(*mut c_void, u32) -> i32,
    get_next_packet_size: unsafe extern "system" fn(*mut c_void, *mut u32) -> i32,
}

#[repr(C)]
struct IAudioSessionManager2Vtbl {
    base: IUnknownVtbl,
    get_audio_session_control: *const c_void,
    get_simple_audio_volume: *const c_void,
    get_session_enumerator: unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> i32,
}

#[repr(C)]
struct IAudioSessionEnumeratorVtbl {
    base: IUnknownVtbl,
    get_count: unsafe extern "system" fn(*mut c_void, *mut i32) -> i32,
    get_session: unsafe extern "system" fn(*mut c_void, i32, *mut *mut c_void) -> i32,
}

#[repr(C)]
struct IAudioSessionControlVtbl {
    base: IUnknownVtbl,
    get_state: unsafe extern "system" fn(*mut c_void, *mut i32) -> i32,
    get_display_name: unsafe extern "system" fn(*mut c_void, *mut *mut u16) -> i32,
}

#[repr(C)]
struct IAudioSessionControl2Vtbl {
    base: IAudioSessionControlVtbl,
    set_display_name: *const c_void,
    get_icon_path: *const c_void,
    set_icon_path: *const c_void,
    get_grouping_param: *const c_void,
    set_grouping_param: *const c_void,
    register_audio_session_notification: *const c_void,
    unregister_audio_session_notification: *const c_void,
    get_session_identifier: *const c_void,
    get_session_instance_identifier: *const c_void,
    get_process_id: unsafe extern "system" fn(*mut c_void, *mut u32) -> i32,
    is_system_sounds_session: unsafe extern "system" fn(*mut c_void) -> i32,
}

#[repr(C)]
struct IActivateAudioInterfaceAsyncOperationVtbl {
    base: IUnknownVtbl,
    get_activate_result: unsafe extern "system" fn(*mut c_void, *mut i32, *mut *mut c_void) -> i32,
}

#[repr(C)]
struct CompletionHandlerVtbl {
    query_interface: unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> i32,
    add_ref: unsafe extern "system" fn(*mut c_void) -> u32,
    release: unsafe extern "system" fn(*mut c_void) -> u32,
    activate_completed: unsafe extern "system" fn(*mut c_void, *mut c_void) -> i32,
}

#[repr(C)]
struct CompletionHandlerObj {
    vtbl: *const CompletionHandlerVtbl,
    ref_count: std::sync::atomic::AtomicU32,
    event: isize,
}

unsafe extern "system" fn handler_qi(this: *mut c_void, riid: *const GUID, out: *mut *mut c_void) -> i32 {
    if out.is_null() || riid.is_null() {
        return -2147024809; // E_INVALIDARG
    }
    let id = &*riid;
    let eq = |g: &GUID| g.data1 == id.data1 && g.data2 == id.data2 && g.data3 == id.data3 && g.data4 == id.data4;
    if eq(&IID_IUNKNOWN) || eq(&IID_IAGILE_OBJECT) || eq(&IID_IACTIVATE_AUDIO_INTERFACE_COMPLETION_HANDLER) {
        handler_add_ref(this);
        *out = this;
        S_OK
    } else {
        *out = null_mut();
        -2147467262 // E_NOINTERFACE
    }
}

unsafe extern "system" fn handler_add_ref(this: *mut c_void) -> u32 {
    let obj = &*(this as *mut CompletionHandlerObj);
    obj.ref_count.fetch_add(1, Ordering::Relaxed) + 1
}

unsafe extern "system" fn handler_release(this: *mut c_void) -> u32 {
    let obj = &*(this as *mut CompletionHandlerObj);
    let prev = obj.ref_count.fetch_sub(1, Ordering::Release);
    if prev == 1 {
        std::sync::atomic::fence(Ordering::Acquire);
        let _ = Box::from_raw(this as *mut CompletionHandlerObj);
    }
    prev - 1
}

unsafe extern "system" fn handler_activate_completed(this: *mut c_void, _op: *mut c_void) -> i32 {
    let obj = &*(this as *mut CompletionHandlerObj);
    if obj.event != 0 {
        SetEvent(obj.event);
    }
    S_OK
}

static COMPLETION_VTBL: CompletionHandlerVtbl = CompletionHandlerVtbl {
    query_interface: handler_qi,
    add_ref: handler_add_ref,
    release: handler_release,
    activate_completed: handler_activate_completed,
};

type ActivateAudioInterfaceAsyncFn = unsafe extern "system" fn(
    device_interface_path: *const u16,
    riid: *const GUID,
    activation_params: *const PropVariantRaw,
    completion_handler: *mut c_void,
    activation_operation: *mut *mut c_void,
) -> i32;

fn resolve_activate_async() -> Option<ActivateAudioInterfaceAsyncFn> {
    unsafe {
        let mut dll_name: Vec<u16> = "mmdevapi.dll".encode_utf16().collect();
        dll_name.push(0);
        let module = LoadLibraryW(dll_name.as_ptr());
        if module == 0 {
            return None;
        }
        let proc = GetProcAddress(module, b"ActivateAudioInterfaceAsync\0".as_ptr())?;
        Some(std::mem::transmute::<_, ActivateAudioInterfaceAsyncFn>(proc))
    }
}

pub fn is_process_loopback_supported() -> bool {
    resolve_activate_async().is_some()
}

struct ComGuard {
    should_uninit: bool,
}

impl ComGuard {
    fn init() -> Self {
        unsafe {
            let hr = CoInitializeEx(null(), COINIT_MULTITHREADED as u32);
            Self {
                should_uninit: hr == S_OK || hr == S_FALSE,
            }
        }
    }
}

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.should_uninit {
            unsafe {
                CoUninitialize();
            }
        }
    }
}

fn wide_ptr_to_string(ptr: *mut u16) -> String {
    if ptr.is_null() {
        return String::new();
    }
    unsafe {
        let mut len = 0usize;
        while *ptr.add(len) != 0 && len < 2048 {
            len += 1;
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        OsString::from_wide(slice).to_string_lossy().to_string()
    }
}

fn create_enumerator() -> Result<ComPtr, String> {
    unsafe {
        let mut raw: *mut c_void = null_mut();
        let hr = CoCreateInstance(
            &CLSID_MMDEVICE_ENUMERATOR,
            null_mut(),
            CLSCTX_ALL,
            &IID_IMMDEVICE_ENUMERATOR,
            &mut raw,
        );
        if hr < 0 || raw.is_null() {
            return Err(format!("CoCreateInstance(MMDeviceEnumerator) failed: 0x{:08X}", hr as u32));
        }
        Ok(ComPtr(raw))
    }
}

fn get_device_id(dev: &ComPtr) -> String {
    unsafe {
        let mut id_ptr: *mut u16 = null_mut();
        let hr = (dev.vtbl::<IMMDeviceVtbl>().get_id)(dev.as_ptr(), &mut id_ptr);
        if hr < 0 || id_ptr.is_null() {
            return String::new();
        }
        let s = wide_ptr_to_string(id_ptr);
        CoTaskMemFree(id_ptr as *const c_void);
        s
    }
}

fn get_device_friendly_name(dev: &ComPtr) -> String {
    unsafe {
        let mut store_ptr: *mut c_void = null_mut();
        let hr = (dev.vtbl::<IMMDeviceVtbl>().open_property_store)(dev.as_ptr(), STGM_READ, &mut store_ptr);
        if hr < 0 || store_ptr.is_null() {
            return String::new();
        }
        let store = ComPtr(store_ptr);
        let mut pv: PropVariantRaw = zeroed();
        let hr_val = (store.vtbl::<IPropertyStoreVtbl>().get_value)(
            store.as_ptr(),
            &PKEY_DEVICE_FRIENDLY_NAME,
            &mut pv,
        );
        let name = if hr_val >= 0 && pv.vt == VT_LPWSTR && pv.data1 != 0 {
            let s = wide_ptr_to_string(pv.data1 as *mut u16);
            CoTaskMemFree(pv.data1 as *const c_void);
            s
        } else {
            String::new()
        };
        name
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioEndpointInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioAppSessionInfo {
    pub pid: u32,
    pub exe_name: String,
    pub display_name: String,
    pub active: bool,
    pub is_system_sounds: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceCatalog {
    pub outputs: Vec<AudioEndpointInfo>,
    pub inputs: Vec<AudioEndpointInfo>,
    pub apps: Vec<AudioAppSessionInfo>,
    pub process_loopback_supported: bool,
}

fn enum_endpoints(enumerator: &ComPtr, data_flow: i32) -> Vec<AudioEndpointInfo> {
    let mut results = Vec::new();
    let default_id = unsafe {
        let mut def_ptr: *mut c_void = null_mut();
        let hr = (enumerator.vtbl::<IMMDeviceEnumeratorVtbl>().get_default_audio_endpoint)(
            enumerator.as_ptr(),
            data_flow,
            E_CONSOLE,
            &mut def_ptr,
        );
        if hr >= 0 && !def_ptr.is_null() {
            let dev = ComPtr(def_ptr);
            get_device_id(&dev)
        } else {
            String::new()
        }
    };

    unsafe {
        let mut col_ptr: *mut c_void = null_mut();
        let hr = (enumerator.vtbl::<IMMDeviceEnumeratorVtbl>().enum_audio_endpoints)(
            enumerator.as_ptr(),
            data_flow,
            DEVICE_STATE_ACTIVE,
            &mut col_ptr,
        );
        if hr < 0 || col_ptr.is_null() {
            return results;
        }
        let col = ComPtr(col_ptr);
        let mut count = 0u32;
        if (col.vtbl::<IMMDeviceCollectionVtbl>().get_count)(col.as_ptr(), &mut count) < 0 {
            return results;
        }
        for i in 0..count {
            let mut dev_ptr: *mut c_void = null_mut();
            if (col.vtbl::<IMMDeviceCollectionVtbl>().item)(col.as_ptr(), i, &mut dev_ptr) < 0
                || dev_ptr.is_null()
            {
                continue;
            }
            let dev = ComPtr(dev_ptr);
            let id = get_device_id(&dev);
            if id.is_empty() {
                continue;
            }
            let mut name = get_device_friendly_name(&dev);
            if name.is_empty() {
                name = if data_flow == E_RENDER {
                    format!("播放设备 {}", i + 1)
                } else {
                    format!("输入设备 {}", i + 1)
                };
            }
            results.push(AudioEndpointInfo {
                is_default: !default_id.is_empty() && id == default_id,
                id,
                name,
            });
        }
    }
    results.sort_by(|a, b| b.is_default.cmp(&a.is_default).then_with(|| a.name.cmp(&b.name)));
    results
}

fn enum_audio_sessions(enumerator: &ComPtr) -> Vec<AudioAppSessionInfo> {
    let mut apps = Vec::new();
    let mut seen_pids = HashSet::new();
    let self_pid = std::process::id();

    unsafe {
        let mut def_ptr: *mut c_void = null_mut();
        let hr = (enumerator.vtbl::<IMMDeviceEnumeratorVtbl>().get_default_audio_endpoint)(
            enumerator.as_ptr(),
            E_RENDER,
            E_CONSOLE,
            &mut def_ptr,
        );
        if hr < 0 || def_ptr.is_null() {
            return apps;
        }
        let dev = ComPtr(def_ptr);
        let mut mgr_ptr: *mut c_void = null_mut();
        let hr_mgr = (dev.vtbl::<IMMDeviceVtbl>().activate)(
            dev.as_ptr(),
            &IID_IAUDIO_SESSION_MANAGER2,
            CLSCTX_ALL,
            null_mut(),
            &mut mgr_ptr,
        );
        if hr_mgr < 0 || mgr_ptr.is_null() {
            return apps;
        }
        let mgr = ComPtr(mgr_ptr);
        let mut enum_ptr: *mut c_void = null_mut();
        let hr_enum = (mgr.vtbl::<IAudioSessionManager2Vtbl>().get_session_enumerator)(
            mgr.as_ptr(),
            &mut enum_ptr,
        );
        if hr_enum < 0 || enum_ptr.is_null() {
            return apps;
        }
        let sess_enum = ComPtr(enum_ptr);
        let mut count = 0i32;
        if (sess_enum.vtbl::<IAudioSessionEnumeratorVtbl>().get_count)(sess_enum.as_ptr(), &mut count) < 0 {
            return apps;
        }

        for i in 0..count {
            let mut ctrl_ptr: *mut c_void = null_mut();
            if (sess_enum.vtbl::<IAudioSessionEnumeratorVtbl>().get_session)(
                sess_enum.as_ptr(),
                i,
                &mut ctrl_ptr,
            ) < 0
                || ctrl_ptr.is_null()
            {
                continue;
            }
            let ctrl = ComPtr(ctrl_ptr);
            let mut ctrl2_ptr: *mut c_void = null_mut();
            let hr_qi = (ctrl.vtbl::<IUnknownVtbl>().query_interface)(
                ctrl.as_ptr(),
                &IID_IAUDIO_SESSION_CONTROL2,
                &mut ctrl2_ptr,
            );
            if hr_qi < 0 || ctrl2_ptr.is_null() {
                continue;
            }
            let ctrl2 = ComPtr(ctrl2_ptr);
            let mut pid = 0u32;
            if (ctrl2.vtbl::<IAudioSessionControl2Vtbl>().get_process_id)(ctrl2.as_ptr(), &mut pid) < 0 {
                continue;
            }
            if pid == 0 || pid == self_pid || !seen_pids.insert(pid) {
                continue;
            }
            let mut state = 0i32;
            let _ = (ctrl2.vtbl::<IAudioSessionControl2Vtbl>().base.get_state)(ctrl2.as_ptr(), &mut state);
            let is_sys = (ctrl2.vtbl::<IAudioSessionControl2Vtbl>().is_system_sounds_session)(ctrl2.as_ptr()) == S_OK;
            let mut disp_ptr: *mut u16 = null_mut();
            let disp_name = if (ctrl2.vtbl::<IAudioSessionControl2Vtbl>().base.get_display_name)(
                ctrl2.as_ptr(),
                &mut disp_ptr,
            ) >= 0
                && !disp_ptr.is_null()
            {
                let s = wide_ptr_to_string(disp_ptr);
                CoTaskMemFree(disp_ptr as *const c_void);
                s
            } else {
                String::new()
            };

            let path = query_process_image_path(pid).unwrap_or_default();
            let exe_name = path.rsplit(['\\', '/']).next().unwrap_or("").to_string();
            let clean_disp = if !disp_name.is_empty() && !disp_name.starts_with('@') {
                disp_name
            } else if !exe_name.is_empty() {
                exe_name
                    .strip_suffix(".exe")
                    .or_else(|| exe_name.strip_suffix(".EXE"))
                    .unwrap_or(&exe_name)
                    .to_string()
            } else {
                format!("PID {}", pid)
            };

            if is_sys {
                continue;
            }

            apps.push(AudioAppSessionInfo {
                pid,
                exe_name: if exe_name.is_empty() { clean_disp.clone() } else { exe_name },
                display_name: clean_disp,
                active: state == AUDIO_SESSION_STATE_ACTIVE,
                is_system_sounds: is_sys,
            });
        }
    }

    apps.sort_by(|a, b| b.active.cmp(&a.active).then_with(|| a.display_name.cmp(&b.display_name)));
    apps
}

pub fn list_audio_devices() -> Result<AudioDeviceCatalog, String> {
    let _com = ComGuard::init();
    let enumerator = create_enumerator()?;
    let outputs = enum_endpoints(&enumerator, E_RENDER);
    let inputs = enum_endpoints(&enumerator, E_CAPTURE);
    let apps = enum_audio_sessions(&enumerator);
    Ok(AudioDeviceCatalog {
        outputs,
        inputs,
        apps,
        process_loopback_supported: is_process_loopback_supported(),
    })
}

#[derive(Clone, Debug)]
pub struct AudioStartOptions {
    pub mode: String, // "render_loopback" | "capture" | "process_loopback"
    pub device_id: String,
    pub pid: u32,
    pub fps: u32,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioRuntimeState {
    pub running: bool,
    pub mode: String,
    pub device_id: String,
    pub pid: u32,
    pub sample_rate: u32,
    pub last_error: Option<String>,
}

pub struct AudioCaptureHandle {
    stop_flag: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    state: Arc<Mutex<AudioRuntimeState>>,
}

impl AudioCaptureHandle {
    pub fn new() -> Self {
        Self {
            stop_flag: Arc::new(AtomicBool::new(false)),
            thread: None,
            state: Arc::new(Mutex::new(AudioRuntimeState {
                running: false,
                mode: String::new(),
                device_id: String::new(),
                pid: 0,
                sample_rate: 0,
                last_error: None,
            })),
        }
    }

    pub fn is_running(&self) -> bool {
        self.state.lock().map(|s| s.running).unwrap_or(false)
    }

    pub fn state(&self) -> AudioRuntimeState {
        self.state
            .lock()
            .map(|s| s.clone())
            .unwrap_or(AudioRuntimeState {
                running: false,
                mode: String::new(),
                device_id: String::new(),
                pid: 0,
                sample_rate: 0,
                last_error: None,
            })
    }

    pub fn start<F>(&mut self, opts: AudioStartOptions, emit: F) -> Result<AudioRuntimeState, String>
    where
        F: Fn(serde_json::Value) + Send + Sync + 'static,
    {
        self.stop();
        let mode = match opts.mode.as_str() {
            "render_loopback" | "capture" | "process_loopback" => opts.mode.clone(),
            _ => return Err(format!("Unsupported audio capture mode: {}", opts.mode)),
        };
        if mode == "process_loopback" && opts.pid == 0 {
            return Err("process_loopback mode requires a valid non-zero pid".to_string());
        }
        if mode == "process_loopback" && !is_process_loopback_supported() {
            return Err("Current Windows version does not support process loopback (requires Win10 2004+ / Win11)".to_string());
        }

        let stop = Arc::new(AtomicBool::new(false));
        let stop_thread = stop.clone();
        self.stop_flag = stop.clone();
        let state = self.state.clone();
        let (ready_tx, ready_rx) = std::sync::mpsc::sync_channel::<Result<u32, String>>(1);
        let emit_arc = Arc::new(Mutex::new(emit));
        let opts_clone = opts.clone();

        let handle = thread::spawn(move || {
            let _com = ComGuard::init();
            match open_audio_client(&opts_clone) {
                Ok((client, capture, sample_rate, channels, is_float, bits_per_sample)) => {
                    if let Ok(mut st) = state.lock() {
                        st.running = true;
                        st.mode = opts_clone.mode.clone();
                        st.device_id = opts_clone.device_id.clone();
                        st.pid = opts_clone.pid;
                        st.sample_rate = sample_rate;
                        st.last_error = None;
                    }
                    let _ = ready_tx.send(Ok(sample_rate));
                    run_audio_loop(
                        capture,
                        sample_rate,
                        channels,
                        is_float,
                        bits_per_sample,
                        opts_clone,
                        stop_thread,
                        emit_arc,
                    );
                    unsafe {
                        let _ = (client.vtbl::<IAudioClientVtbl>().stop)(client.as_ptr());
                    }
                    if let Ok(mut st) = state.lock() {
                        st.running = false;
                    }
                }
                Err(err) => {
                    if let Ok(mut st) = state.lock() {
                        st.running = false;
                        st.last_error = Some(err.clone());
                    }
                    let _ = ready_tx.send(Err(err));
                }
            }
        });

        match ready_rx.recv_timeout(Duration::from_secs(4)) {
            Ok(Ok(_sr)) => {
                self.thread = Some(handle);
                Ok(self.state())
            }
            Ok(Err(err)) => {
                let _ = handle.join();
                Err(err)
            }
            Err(_) => {
                stop.store(true, Ordering::SeqCst);
                let _ = handle.join();
                Err("Audio capture initialization timed out".to_string())
            }
        }
    }

    pub fn stop(&mut self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        if let Some(h) = self.thread.take() {
            let _ = h.join();
        }
        if let Ok(mut st) = self.state.lock() {
            st.running = false;
        }
    }
}

impl Drop for AudioCaptureHandle {
    fn drop(&mut self) {
        self.stop();
    }
}

fn open_endpoint_by_id_or_default(enumerator: &ComPtr, data_flow: i32, device_id: &str) -> Result<ComPtr, String> {
    let trimmed = device_id.trim();
    unsafe {
        let mut dev_ptr: *mut c_void = null_mut();
        let hr = if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("default") {
            (enumerator.vtbl::<IMMDeviceEnumeratorVtbl>().get_default_audio_endpoint)(
                enumerator.as_ptr(),
                data_flow,
                E_CONSOLE,
                &mut dev_ptr,
            )
        } else {
            let mut wide: Vec<u16> = trimmed.encode_utf16().collect();
            wide.push(0);
            (enumerator.vtbl::<IMMDeviceEnumeratorVtbl>().get_device)(
                enumerator.as_ptr(),
                wide.as_ptr(),
                &mut dev_ptr,
            )
        };
        if hr < 0 || dev_ptr.is_null() {
            return Err(format!("Failed to open audio endpoint ({}): 0x{:08X}", trimmed, hr as u32));
        }
        Ok(ComPtr(dev_ptr))
    }
}

fn open_process_loopback_client(pid: u32) -> Result<ComPtr, String> {
    let activate_fn = resolve_activate_async()
        .ok_or_else(|| "ActivateAudioInterfaceAsync is unavailable on this OS".to_string())?;
    unsafe {
        let event = CreateEventW(null(), 0, 0, null());
        if event == 0 {
            return Err("CreateEventW failed".to_string());
        }
        let handler_box = Box::new(CompletionHandlerObj {
            vtbl: &COMPLETION_VTBL,
            ref_count: std::sync::atomic::AtomicU32::new(1),
            event,
        });
        let handler_ptr = Box::into_raw(handler_box) as *mut c_void;

        let mut params = AudioClientActivationParams {
            activation_type: AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK,
            process_loopback_params: AudioClientProcessLoopbackParams {
                target_process_id: pid,
                process_loopback_mode: PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE,
            },
        };
        let pv = PropVariantRaw {
            vt: VT_BLOB,
            reserved1: 0,
            reserved2: 0,
            reserved3: 0,
            data1: size_of::<AudioClientActivationParams>(),
            data2: (&mut params as *mut AudioClientActivationParams) as usize,
        };
        let mut device_path: Vec<u16> = "VAD\\Process_Loopback".encode_utf16().collect();
        device_path.push(0);

        let mut op_ptr: *mut c_void = null_mut();
        let hr = activate_fn(
            device_path.as_ptr(),
            &IID_IAUDIO_CLIENT,
            &pv,
            handler_ptr,
            &mut op_ptr,
        );
        if hr < 0 || op_ptr.is_null() {
            handler_release(handler_ptr);
            CloseHandle(event);
            return Err(format!("ActivateAudioInterfaceAsync(pid={}) failed: 0x{:08X}", pid, hr as u32));
        }
        let op = ComPtr(op_ptr);
        WaitForSingleObject(event, INFINITE);
        CloseHandle(event);
        handler_release(handler_ptr);

        let mut act_hr = 0i32;
        let mut unk_ptr: *mut c_void = null_mut();
        let hr_res = (op.vtbl::<IActivateAudioInterfaceAsyncOperationVtbl>().get_activate_result)(
            op.as_ptr(),
            &mut act_hr,
            &mut unk_ptr,
        );
        if hr_res < 0 || act_hr < 0 || unk_ptr.is_null() {
            return Err(format!(
                "Process loopback activation failed (hr=0x{:08X}, actHr=0x{:08X})",
                hr_res as u32, act_hr as u32
            ));
        }
        Ok(ComPtr(unk_ptr))
    }
}

fn open_audio_client(
    opts: &AudioStartOptions,
) -> Result<(ComPtr, ComPtr, u32, u16, bool, u16), String> {
    let client = if opts.mode == "process_loopback" {
        open_process_loopback_client(opts.pid)?
    } else {
        let enumerator = create_enumerator()?;
        let data_flow = if opts.mode == "capture" { E_CAPTURE } else { E_RENDER };
        let dev = open_endpoint_by_id_or_default(&enumerator, data_flow, &opts.device_id)?;
        unsafe {
            let mut client_ptr: *mut c_void = null_mut();
            let hr = (dev.vtbl::<IMMDeviceVtbl>().activate)(
                dev.as_ptr(),
                &IID_IAUDIO_CLIENT,
                CLSCTX_ALL,
                null_mut(),
                &mut client_ptr,
            );
            if hr < 0 || client_ptr.is_null() {
                return Err(format!("IMMDevice::Activate(IAudioClient) failed: 0x{:08X}", hr as u32));
            }
            ComPtr(client_ptr)
        }
    };

    unsafe {
        let fallback = WaveFormatEx {
            w_format_tag: WAVE_FORMAT_IEEE_FLOAT,
            n_channels: 2,
            n_samples_per_sec: 48_000,
            n_avg_bytes_per_sec: 48_000 * 2 * 4,
            n_block_align: 8,
            w_bits_per_sample: 32,
            cb_size: 0,
        };
        let mut mix_ptr: *mut WaveFormatEx = null_mut();
        let hr_mix = (client.vtbl::<IAudioClientVtbl>().get_mix_format)(client.as_ptr(), &mut mix_ptr);

        let (sample_rate, channels, is_float, bits_per_sample, init_fmt_ptr, extra_flags) =
            if hr_mix >= 0 && !mix_ptr.is_null() {
                let wfx = &*mix_ptr;
                let (float_flag, bits) = parse_wave_format(mix_ptr);
                (
                    wfx.n_samples_per_sec,
                    wfx.n_channels.max(1),
                    float_flag,
                    bits,
                    mix_ptr as *const WaveFormatEx,
                    0u32,
                )
            } else {
                // Process loopback devices may not expose mix format; request 48kHz stereo float
                (
                    48_000,
                    2,
                    true,
                    32,
                    &fallback as *const WaveFormatEx,
                    AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
                )
            };

        let mut flags = extra_flags;
        if opts.mode == "render_loopback" || opts.mode == "process_loopback" {
            flags |= AUDCLNT_STREAMFLAGS_LOOPBACK;
        }
        // 50ms buffer duration in 100ns units
        let buffer_duration_hns = 500_000i64;
        let hr_init = (client.vtbl::<IAudioClientVtbl>().initialize)(
            client.as_ptr(),
            AUDCLNT_SHAREMODE_SHARED,
            flags,
            buffer_duration_hns,
            0,
            init_fmt_ptr,
            null(),
        );
        if !mix_ptr.is_null() {
            CoTaskMemFree(mix_ptr as *const c_void);
        }
        if hr_init < 0 {
            return Err(format!("IAudioClient::Initialize failed: 0x{:08X}", hr_init as u32));
        }

        let mut cap_ptr: *mut c_void = null_mut();
        let hr_svc = (client.vtbl::<IAudioClientVtbl>().get_service)(
            client.as_ptr(),
            &IID_IAUDIO_CAPTURE_CLIENT,
            &mut cap_ptr,
        );
        if hr_svc < 0 || cap_ptr.is_null() {
            return Err(format!("IAudioClient::GetService(IAudioCaptureClient) failed: 0x{:08X}", hr_svc as u32));
        }
        let capture = ComPtr(cap_ptr);

        let hr_start = (client.vtbl::<IAudioClientVtbl>().start)(client.as_ptr());
        if hr_start < 0 {
            return Err(format!("IAudioClient::Start failed: 0x{:08X}", hr_start as u32));
        }

        Ok((client, capture, sample_rate, channels, is_float, bits_per_sample))
    }
}

unsafe fn parse_wave_format(ptr: *const WaveFormatEx) -> (bool, u16) {
    let wfx = &*ptr;
    if wfx.w_format_tag == WAVE_FORMAT_IEEE_FLOAT {
        return (true, wfx.w_bits_per_sample);
    }
    if wfx.w_format_tag == WAVE_FORMAT_PCM {
        return (false, wfx.w_bits_per_sample);
    }
    if wfx.w_format_tag == WAVE_FORMAT_EXTENSIBLE && wfx.cb_size >= 22 {
        let ext = &*(ptr as *const WaveFormatExtensible);
        if ext.sub_format.data1 == KSDATAFORMAT_SUBTYPE_IEEE_FLOAT_DATA1 {
            return (true, wfx.w_bits_per_sample);
        }
        if ext.sub_format.data1 == KSDATAFORMAT_SUBTYPE_PCM_DATA1 {
            return (false, wfx.w_bits_per_sample);
        }
    }
    (wfx.w_bits_per_sample == 32, wfx.w_bits_per_sample)
}

#[allow(clippy::too_many_arguments)]
fn run_audio_loop<F>(
    capture: ComPtr,
    sample_rate: u32,
    channels: u16,
    is_float: bool,
    bits_per_sample: u16,
    opts: AudioStartOptions,
    stop: Arc<AtomicBool>,
    emit: Arc<Mutex<F>>,
) where
    F: Fn(serde_json::Value) + Send + Sync + 'static,
{
    let mut analyzer = StereoSpectrumAnalyzer::new(sample_rate as f32);
    analyzer.set_sample_rate(sample_rate as f32);
    let fps = opts.fps.clamp(10, 60);
    let emit_interval = Duration::from_millis((1000 / fps) as u64);
    let mut last_emit = Instant::now();
    let ch = channels.max(1) as usize;
    let bytes_per_sample = (bits_per_sample.max(16) / 8) as usize;
    let frame_bytes = ch * bytes_per_sample;

    while !stop.load(Ordering::Relaxed) {
        unsafe {
            let mut packet_frames = 0u32;
            let hr_next = (capture.vtbl::<IAudioCaptureClientVtbl>().get_next_packet_size)(
                capture.as_ptr(),
                &mut packet_frames,
            );
            if hr_next < 0 {
                break;
            }
            while packet_frames > 0 && !stop.load(Ordering::Relaxed) {
                let mut data_ptr: *mut u8 = null_mut();
                let mut num_frames = 0u32;
                let mut flags = 0u32;
                let mut dev_pos = 0u64;
                let mut qpc_pos = 0u64;
                let hr_buf = (capture.vtbl::<IAudioCaptureClientVtbl>().get_buffer)(
                    capture.as_ptr(),
                    &mut data_ptr,
                    &mut num_frames,
                    &mut flags,
                    &mut dev_pos,
                    &mut qpc_pos,
                );
                if hr_buf < 0 {
                    break;
                }
                if (flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0 || data_ptr.is_null() {
                    for _ in 0..num_frames {
                        analyzer.push_stereo(0.0, 0.0);
                    }
                } else {
                    let total_bytes = num_frames as usize * frame_bytes;
                    let slice = std::slice::from_raw_parts(data_ptr, total_bytes);
                    for f in 0..num_frames as usize {
                        let base = f * frame_bytes;
                        let l = decode_sample(&slice[base..], is_float, bits_per_sample);
                        let r = if ch >= 2 {
                            decode_sample(&slice[base + bytes_per_sample..], is_float, bits_per_sample)
                        } else {
                            l
                        };
                        analyzer.push_stereo(l, r);
                    }
                }
                let _ = (capture.vtbl::<IAudioCaptureClientVtbl>().release_buffer)(
                    capture.as_ptr(),
                    num_frames,
                );
                packet_frames = 0;
                if (capture.vtbl::<IAudioCaptureClientVtbl>().get_next_packet_size)(
                    capture.as_ptr(),
                    &mut packet_frames,
                ) < 0
                {
                    break;
                }
            }
        }

        if last_emit.elapsed() >= emit_interval {
            last_emit = Instant::now();
            let frame = analyzer.compute();
            let round3 = |arr: &[f32; 16]| -> Vec<f32> {
                arr.iter().map(|v| (v * 1000.0).round() / 1000.0).collect()
            };
            if let Ok(guard) = emit.lock() {
                guard(json!({
                    "type": "audio.spectrum",
                    "mode": opts.mode,
                    "deviceId": opts.device_id,
                    "pid": opts.pid,
                    "bands": round3(&frame.bands),
                    "left": round3(&frame.left),
                    "right": round3(&frame.right),
                    "energy": (frame.energy * 1000.0).round() / 1000.0,
                    "beat": (frame.beat * 1000.0).round() / 1000.0,
                }));
            }
        }

        thread::sleep(Duration::from_millis(8));
    }
}

fn decode_sample(bytes: &[u8], is_float: bool, bits: u16) -> f32 {
    if is_float && bits == 32 && bytes.len() >= 4 {
        f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
    } else if !is_float && bits == 16 && bytes.len() >= 2 {
        i16::from_le_bytes([bytes[0], bytes[1]]) as f32 / 32_768.0
    } else if !is_float && bits == 32 && bytes.len() >= 4 {
        i32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as f32 / 2_147_483_648.0
    } else if !is_float && bits == 24 && bytes.len() >= 3 {
        let raw = ((bytes[2] as i32) << 24 | (bytes[1] as i32) << 16 | (bytes[0] as i32) << 8) >> 8;
        raw as f32 / 8_388_608.0
    } else {
        0.0
    }
}
