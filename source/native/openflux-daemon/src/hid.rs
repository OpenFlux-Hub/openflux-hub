use crate::lighting::decode_base64;
use crate::screen::encode_base64;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::ffi::{c_void, OsString};
use std::mem::{size_of, zeroed};
use std::os::windows::ffi::OsStringExt;
use std::ptr::{null, null_mut};
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::Duration;
use windows_sys::core::GUID;
use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};

const DIGCF_PRESENT: u32 = 0x0000_0002;
const DIGCF_DEVICEINTERFACE: u32 = 0x0000_0010;
const INVALID_HANDLE_VALUE: *mut c_void = -1isize as *mut c_void;
const FILE_SHARE_READ: u32 = 0x0000_0001;
const FILE_SHARE_WRITE: u32 = 0x0000_0002;
const GENERIC_READ: u32 = 0x8000_0000;
const GENERIC_WRITE: u32 = 0x4000_0000;
const OPEN_EXISTING: u32 = 3;
const FILE_FLAG_OVERLAPPED: u32 = 0x4000_0000;
const HIDP_STATUS_SUCCESS: i32 = 0x0011_0000;
const ERROR_IO_PENDING: u32 = 997;
const WAIT_OBJECT_0: u32 = 0;
const WAIT_TIMEOUT: u32 = 258;
const MAX_REPORT_PAYLOAD: usize = 4096;
const MAX_TIMEOUT_MS: u32 = 1200;
const MAX_DELAY_MS: u32 = 150;

#[repr(C)]
#[derive(Clone, Copy, Debug)]
struct HiddAttributes {
    size: u32,
    vendor_id: u16,
    product_id: u16,
    version_number: u16,
}

#[repr(C)]
#[derive(Clone, Copy, Debug)]
struct HidpCaps {
    usage: u16,
    usage_page: u16,
    input_report_byte_length: u16,
    output_report_byte_length: u16,
    feature_report_byte_length: u16,
    reserved: [u16; 17],
    number_link_collection_nodes: u16,
    number_input_button_caps: u16,
    number_input_value_caps: u16,
    number_input_data_indices: u16,
    number_output_button_caps: u16,
    number_output_value_caps: u16,
    number_output_data_indices: u16,
    number_feature_button_caps: u16,
    number_feature_value_caps: u16,
    number_feature_data_indices: u16,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct SpDeviceInterfaceData {
    cb_size: u32,
    interface_class_guid: GUID,
    flags: u32,
    reserved: usize,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Overlapped {
    internal: usize,
    internal_high: usize,
    offset: u32,
    offset_high: u32,
    h_event: *mut c_void,
}

type HidDGetHidGuidFn = unsafe extern "system" fn(*mut GUID);
type HidDGetAttributesFn = unsafe extern "system" fn(*mut c_void, *mut HiddAttributes) -> u8;
type HidDGetPreparsedDataFn = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> u8;
type HidDFreePreparsedDataFn = unsafe extern "system" fn(*mut c_void) -> u8;
type HidPGetCapsFn = unsafe extern "system" fn(*mut c_void, *mut HidpCaps) -> i32;
type HidDGetStringFn = unsafe extern "system" fn(*mut c_void, *mut c_void, u32) -> u8;
type HidDSetFeatureFn = unsafe extern "system" fn(*mut c_void, *const c_void, u32) -> u8;
type HidDGetFeatureFn = unsafe extern "system" fn(*mut c_void, *mut c_void, u32) -> u8;

type SetupDiGetClassDevsWFn =
    unsafe extern "system" fn(*const GUID, *const u16, *mut c_void, u32) -> *mut c_void;
type SetupDiEnumDeviceInterfacesFn =
    unsafe extern "system" fn(*mut c_void, *mut c_void, *const GUID, u32, *mut SpDeviceInterfaceData) -> i32;
type SetupDiGetDeviceInterfaceDetailWFn = unsafe extern "system" fn(
    *mut c_void,
    *mut SpDeviceInterfaceData,
    *mut u8,
    u32,
    *mut u32,
    *mut c_void,
) -> i32;
type SetupDiDestroyDeviceInfoListFn = unsafe extern "system" fn(*mut c_void) -> i32;

type CreateFileWFn = unsafe extern "system" fn(
    *const u16,
    u32,
    u32,
    *mut c_void,
    u32,
    u32,
    *mut c_void,
) -> *mut c_void;
type CloseHandleFn = unsafe extern "system" fn(*mut c_void) -> i32;
type ReadFileFn =
    unsafe extern "system" fn(*mut c_void, *mut u8, u32, *mut u32, *mut Overlapped) -> i32;
type WriteFileFn =
    unsafe extern "system" fn(*mut c_void, *const u8, u32, *mut u32, *mut Overlapped) -> i32;
type CreateEventWFn = unsafe extern "system" fn(*mut c_void, i32, i32, *const u16) -> *mut c_void;
type WaitForSingleObjectFn = unsafe extern "system" fn(*mut c_void, u32) -> u32;
type GetOverlappedResultFn =
    unsafe extern "system" fn(*mut c_void, *mut Overlapped, *mut u32, i32) -> i32;
type CancelIoExFn = unsafe extern "system" fn(*mut c_void, *mut Overlapped) -> i32;
type GetLastErrorFn = unsafe extern "system" fn() -> u32;

struct WinHidApi {
    get_hid_guid: HidDGetHidGuidFn,
    get_attributes: HidDGetAttributesFn,
    get_preparsed_data: HidDGetPreparsedDataFn,
    free_preparsed_data: HidDFreePreparsedDataFn,
    get_caps: HidPGetCapsFn,
    get_product_string: HidDGetStringFn,
    get_manufacturer_string: HidDGetStringFn,
    set_feature: HidDSetFeatureFn,
    get_feature: HidDGetFeatureFn,
    setup_get_class_devs: SetupDiGetClassDevsWFn,
    setup_enum_interfaces: SetupDiEnumDeviceInterfacesFn,
    setup_get_detail: SetupDiGetDeviceInterfaceDetailWFn,
    setup_destroy_list: SetupDiDestroyDeviceInfoListFn,
    create_file: CreateFileWFn,
    close_handle: CloseHandleFn,
    read_file: ReadFileFn,
    write_file: WriteFileFn,
    create_event: CreateEventWFn,
    wait_single: WaitForSingleObjectFn,
    get_overlapped_result: GetOverlappedResultFn,
    cancel_io_ex: Option<CancelIoExFn>,
    get_last_error: GetLastErrorFn,
}

// Function pointers loaded once from system DLLs are safe to share across threads.
unsafe impl Send for WinHidApi {}
unsafe impl Sync for WinHidApi {}

fn to_wide_null(s: &str) -> Vec<u16> {
    let mut v: Vec<u16> = s.encode_utf16().collect();
    v.push(0);
    v
}

unsafe fn load_sym<T: Copy>(module: isize, name: &[u8]) -> Result<T, String> {
    let proc = GetProcAddress(module, name.as_ptr()).ok_or_else(|| {
        let label = String::from_utf8_lossy(&name[..name.len().saturating_sub(1)]);
        format!("Missing Win32 symbol: {}", label)
    })?;
    Ok(std::mem::transmute_copy(&proc))
}

unsafe fn load_opt_sym<T: Copy>(module: isize, name: &[u8]) -> Option<T> {
    GetProcAddress(module, name.as_ptr()).map(|proc| std::mem::transmute_copy(&proc))
}

fn api() -> Result<&'static WinHidApi, String> {
    static API: OnceLock<Result<WinHidApi, String>> = OnceLock::new();
    let res = API.get_or_init(|| unsafe {
        let hid_dll = to_wide_null("hid.dll");
        let setup_dll = to_wide_null("setupapi.dll");
        let k32_dll = to_wide_null("kernel32.dll");

        let h_hid = LoadLibraryW(hid_dll.as_ptr());
        if h_hid == 0 {
            return Err("Failed to load hid.dll".to_string());
        }
        let h_setup = LoadLibraryW(setup_dll.as_ptr());
        if h_setup == 0 {
            return Err("Failed to load setupapi.dll".to_string());
        }
        let h_k32 = LoadLibraryW(k32_dll.as_ptr());
        if h_k32 == 0 {
            return Err("Failed to load kernel32.dll".to_string());
        }

        Ok(WinHidApi {
            get_hid_guid: load_sym(h_hid, b"HidD_GetHidGuid\0")?,
            get_attributes: load_sym(h_hid, b"HidD_GetAttributes\0")?,
            get_preparsed_data: load_sym(h_hid, b"HidD_GetPreparsedData\0")?,
            free_preparsed_data: load_sym(h_hid, b"HidD_FreePreparsedData\0")?,
            get_caps: load_sym(h_hid, b"HidP_GetCaps\0")?,
            get_product_string: load_sym(h_hid, b"HidD_GetProductString\0")?,
            get_manufacturer_string: load_sym(h_hid, b"HidD_GetManufacturerString\0")?,
            set_feature: load_sym(h_hid, b"HidD_SetFeature\0")?,
            get_feature: load_sym(h_hid, b"HidD_GetFeature\0")?,
            setup_get_class_devs: load_sym(h_setup, b"SetupDiGetClassDevsW\0")?,
            setup_enum_interfaces: load_sym(h_setup, b"SetupDiEnumDeviceInterfaces\0")?,
            setup_get_detail: load_sym(h_setup, b"SetupDiGetDeviceInterfaceDetailW\0")?,
            setup_destroy_list: load_sym(h_setup, b"SetupDiDestroyDeviceInfoList\0")?,
            create_file: load_sym(h_k32, b"CreateFileW\0")?,
            close_handle: load_sym(h_k32, b"CloseHandle\0")?,
            read_file: load_sym(h_k32, b"ReadFile\0")?,
            write_file: load_sym(h_k32, b"WriteFile\0")?,
            create_event: load_sym(h_k32, b"CreateEventW\0")?,
            wait_single: load_sym(h_k32, b"WaitForSingleObject\0")?,
            get_overlapped_result: load_sym(h_k32, b"GetOverlappedResult\0")?,
            cancel_io_ex: load_opt_sym(h_k32, b"CancelIoEx\0"),
            get_last_error: load_sym(h_k32, b"GetLastError\0")?,
        })
    });
    res.as_ref().map_err(|e| e.clone())
}

fn hid_io_lock() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}

struct ScopedHandle {
    handle: *mut c_void,
    close_fn: CloseHandleFn,
}

impl Drop for ScopedHandle {
    fn drop(&mut self) {
        if !self.handle.is_null() && self.handle != INVALID_HANDLE_VALUE {
            unsafe {
                let _ = (self.close_fn)(self.handle);
            }
        }
    }
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHidFilter {
    pub vendor_id: u16,
    pub product_id: u16,
    #[serde(default)]
    pub usage_page: Option<u16>,
    #[serde(default)]
    pub usage: Option<u16>,
    #[serde(default)]
    pub interface_number: Option<u32>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHidDeviceInfo {
    pub path: String,
    pub vendor_id: u16,
    pub product_id: u16,
    pub version_number: u16,
    pub usage_page: u16,
    pub usage: u16,
    pub interface_number: Option<u32>,
    pub input_report_byte_length: u16,
    pub output_report_byte_length: u16,
    pub feature_report_byte_length: u16,
    pub product_name: String,
    pub manufacturer_name: String,
    pub system_input_collection: bool,
    pub vendor_rw_allowed: bool,
}

pub fn is_system_input_collection(usage_page: u16, usage: u16) -> bool {
    usage_page == 0x0001 && matches!(usage, 0x0002 | 0x0004 | 0x0005 | 0x0006)
}

pub fn is_vendor_rw_allowed(usage_page: u16, usage: u16) -> bool {
    if is_system_input_collection(usage_page, usage) {
        return false;
    }
    usage_page >= 0xFF00 || (usage_page == 0x0001 && usage == 0x0000)
}

pub fn validate_filters(filters: &[NativeHidFilter]) -> Result<(), String> {
    if filters.is_empty() {
        return Err("nativeHid filters must not be empty".to_string());
    }
    for f in filters {
        if f.vendor_id == 0 || f.product_id == 0 {
            return Err(
                "nativeHid filter must specify exact non-zero vendorId and productId".to_string(),
            );
        }
    }
    Ok(())
}

pub fn validate_hid_path(path: &str) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("HID device path must not be empty".to_string());
    }
    if trimmed.chars().any(|c| c.is_control()) {
        return Err("HID device path contains invalid control characters".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    if !lower.starts_with("\\\\?\\hid#") {
        return Err("HID device path must start with \\\\?\\HID#".to_string());
    }
    if lower.contains("..\\") || lower.contains("/..") {
        return Err("HID device path contains forbidden traversal sequence".to_string());
    }
    Ok(())
}

pub fn parse_interface_number(path: &str) -> Option<u32> {
    let lower = path.to_ascii_lowercase();
    let idx = lower.find("mi_")?;
    let hex_part = &lower[idx + 3..];
    let digits: String = hex_part
        .chars()
        .take_while(|c| c.is_ascii_hexdigit())
        .collect();
    if digits.is_empty() {
        return None;
    }
    u32::from_str_radix(&digits, 16).ok()
}

pub fn matches_any_filter(
    vid: u16,
    pid: u16,
    usage_page: u16,
    usage: u16,
    interface_number: Option<u32>,
    filters: &[NativeHidFilter],
) -> bool {
    filters.iter().any(|f| {
        if f.vendor_id != vid || f.product_id != pid {
            return false;
        }
        if let Some(up) = f.usage_page {
            if usage_page != up {
                return false;
            }
        }
        if let Some(u) = f.usage {
            if usage != u {
                return false;
            }
        }
        if let Some(mi) = f.interface_number {
            if interface_number != Some(mi) {
                return false;
            }
        }
        true
    })
}

fn read_hid_string(
    func: HidDGetStringFn,
    handle: *mut c_void,
) -> String {
    let mut buf = [0u16; 128];
    let ok = unsafe { func(handle, buf.as_mut_ptr() as *mut c_void, (buf.len() * 2) as u32) };
    if ok == 0 {
        return String::new();
    }
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    OsString::from_wide(&buf[..len])
        .to_string_lossy()
        .trim()
        .to_string()
}

fn open_hid_handle(api: &WinHidApi, path: &str, access: u32, flags: u32) -> Result<ScopedHandle, String> {
    let wide = to_wide_null(path);
    let h = unsafe {
        (api.create_file)(
            wide.as_ptr(),
            access,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            null_mut(),
            OPEN_EXISTING,
            flags,
            null_mut(),
        )
    };
    if h.is_null() || h == INVALID_HANDLE_VALUE {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("Failed to open HID handle (Win32 error {})", code));
    }
    Ok(ScopedHandle {
        handle: h,
        close_fn: api.close_handle,
    })
}

fn query_attributes_and_caps(api: &WinHidApi, handle: *mut c_void) -> Result<(HiddAttributes, HidpCaps), String> {
    let mut attrs = HiddAttributes {
        size: size_of::<HiddAttributes>() as u32,
        vendor_id: 0,
        product_id: 0,
        version_number: 0,
    };
    let ok_attr = unsafe { (api.get_attributes)(handle, &mut attrs) };
    if ok_attr == 0 {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_GetAttributes failed (Win32 error {})", code));
    }

    let mut preparsed: *mut c_void = null_mut();
    let ok_pp = unsafe { (api.get_preparsed_data)(handle, &mut preparsed) };
    if ok_pp == 0 || preparsed.is_null() {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_GetPreparsedData failed (Win32 error {})", code));
    }

    let mut caps: HidpCaps = unsafe { zeroed() };
    let status = unsafe { (api.get_caps)(preparsed, &mut caps) };
    unsafe {
        let _ = (api.free_preparsed_data)(preparsed);
    }
    if status != HIDP_STATUS_SUCCESS {
        return Err(format!("HidP_GetCaps failed (status 0x{:08X})", status as u32));
    }

    Ok((attrs, caps))
}

fn verify_handle_against_filters(
    api: &WinHidApi,
    path: &str,
    handle: *mut c_void,
    allowed_filters: &[NativeHidFilter],
) -> Result<(HiddAttributes, HidpCaps), String> {
    let (attrs, caps) = query_attributes_and_caps(api, handle)?;
    let iface = parse_interface_number(path);
    if !matches_any_filter(
        attrs.vendor_id,
        attrs.product_id,
        caps.usage_page,
        caps.usage,
        iface,
        allowed_filters,
    ) {
        return Err(format!(
            "Blocked: device 0x{:04X}:0x{:04X} (UP=0x{:04X} U=0x{:04X}) is outside approved nativeHidFilters",
            attrs.vendor_id, attrs.product_id, caps.usage_page, caps.usage
        ));
    }
    Ok((attrs, caps))
}

fn parse_bytes_payload(payload: &Value) -> Result<Vec<u8>, String> {
    if let Some(arr) = payload.get("bytes").and_then(|v| v.as_array()) {
        if arr.len() > MAX_REPORT_PAYLOAD {
            return Err("HID payload exceeds maximum allowed size".to_string());
        }
        let mut out = Vec::with_capacity(arr.len());
        for item in arr {
            let n = item
                .as_u64()
                .ok_or_else(|| "HID bytes array must contain integers 0..255".to_string())?;
            if n > 255 {
                return Err("HID byte value out of range 0..255".to_string());
            }
            out.push(n as u8);
        }
        return Ok(out);
    }
    if let Some(b64) = payload.get("dataBase64").and_then(|v| v.as_str()) {
        let decoded = decode_base64(b64).ok_or_else(|| "Invalid base64 HID payload".to_string())?;
        if decoded.len() > MAX_REPORT_PAYLOAD {
            return Err("HID payload exceeds maximum allowed size".to_string());
        }
        return Ok(decoded);
    }
    Ok(Vec::new())
}

fn parse_filters_field(payload: &Value, key: &str) -> Result<Vec<NativeHidFilter>, String> {
    let raw = payload
        .get(key)
        .cloned()
        .ok_or_else(|| format!("Missing required field: {}", key))?;
    let filters: Vec<NativeHidFilter> =
        serde_json::from_value(raw).map_err(|e| format!("Invalid {}: {}", key, e))?;
    validate_filters(&filters)?;
    Ok(filters)
}

pub fn enumerate_hid_devices(filters: &[NativeHidFilter]) -> Result<Vec<NativeHidDeviceInfo>, String> {
    validate_filters(filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    let mut hid_guid: GUID = unsafe { zeroed() };
    unsafe {
        (api.get_hid_guid)(&mut hid_guid);
    }

    let dev_info = unsafe {
        (api.setup_get_class_devs)(&hid_guid, null(), null_mut(), DIGCF_PRESENT | DIGCF_DEVICEINTERFACE)
    };
    if dev_info.is_null() || dev_info == INVALID_HANDLE_VALUE {
        return Err("SetupDiGetClassDevsW failed".to_string());
    }

    struct InfoSetGuard(*mut c_void, SetupDiDestroyDeviceInfoListFn);
    impl Drop for InfoSetGuard {
        fn drop(&mut self) {
            unsafe {
                let _ = (self.1)(self.0);
            }
        }
    }
    let _info_guard = InfoSetGuard(dev_info, api.setup_destroy_list);

    let mut results = Vec::new();
    let mut index: u32 = 0;

    loop {
        let mut iface_data = SpDeviceInterfaceData {
            cb_size: size_of::<SpDeviceInterfaceData>() as u32,
            interface_class_guid: unsafe { zeroed() },
            flags: 0,
            reserved: 0,
        };
        let ok_enum = unsafe {
            (api.setup_enum_interfaces)(dev_info, null_mut(), &hid_guid, index, &mut iface_data)
        };
        if ok_enum == 0 {
            break;
        }
        index += 1;

        let mut required: u32 = 0;
        unsafe {
            let _ = (api.setup_get_detail)(dev_info, &mut iface_data, null_mut(), 0, &mut required, null_mut());
        }
        if required < 6 || required > 4096 {
            continue;
        }

        let mut buf = vec![0u8; required as usize];
        let detail_cb_size: u32 = if size_of::<usize>() == 8 { 8 } else { 6 };
        buf[0..4].copy_from_slice(&detail_cb_size.to_le_bytes());

        let ok_detail = unsafe {
            (api.setup_get_detail)(
                dev_info,
                &mut iface_data,
                buf.as_mut_ptr(),
                required,
                &mut required,
                null_mut(),
            )
        };
        if ok_detail == 0 {
            continue;
        }

        // UTF-16 null-terminated device path starts at byte offset 4
        let path_bytes = &buf[4..];
        let u16_count = path_bytes.len() / 2;
        let mut wide = Vec::with_capacity(u16_count);
        for chunk in path_bytes.chunks_exact(2) {
            let unit = u16::from_le_bytes([chunk[0], chunk[1]]);
            if unit == 0 {
                break;
            }
            wide.push(unit);
        }
        let path = OsString::from_wide(&wide).to_string_lossy().to_string();
        if validate_hid_path(&path).is_err() {
            continue;
        }

        // Strictly zero-access open: bypasses Windows mouhid/kbdhid exclusive locks and never reads input reports.
        let Ok(handle) = open_hid_handle(api, &path, 0, 0) else {
            continue;
        };
        let Ok((attrs, caps)) = query_attributes_and_caps(api, handle.handle) else {
            continue;
        };
        let iface_num = parse_interface_number(&path);
        if !matches_any_filter(
            attrs.vendor_id,
            attrs.product_id,
            caps.usage_page,
            caps.usage,
            iface_num,
            filters,
        ) {
            continue;
        }

        let product_name = read_hid_string(api.get_product_string, handle.handle);
        let manufacturer_name = read_hid_string(api.get_manufacturer_string, handle.handle);

        results.push(NativeHidDeviceInfo {
            path,
            vendor_id: attrs.vendor_id,
            product_id: attrs.product_id,
            version_number: attrs.version_number,
            usage_page: caps.usage_page,
            usage: caps.usage,
            interface_number: iface_num,
            input_report_byte_length: caps.input_report_byte_length,
            output_report_byte_length: caps.output_report_byte_length,
            feature_report_byte_length: caps.feature_report_byte_length,
            product_name,
            manufacturer_name,
            system_input_collection: is_system_input_collection(caps.usage_page, caps.usage),
            vendor_rw_allowed: is_vendor_rw_allowed(caps.usage_page, caps.usage),
        });
    }

    Ok(results)
}

pub fn send_feature_report(
    path: &str,
    report_id: u8,
    data: &[u8],
    allowed_filters: &[NativeHidFilter],
) -> Result<usize, String> {
    validate_hid_path(path)?;
    validate_filters(allowed_filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    let handle = open_hid_handle(api, path, 0, 0)?;
    let (_attrs, caps) = verify_handle_against_filters(api, path, handle.handle, allowed_filters)?;
    let feat_len = caps.feature_report_byte_length as usize;
    if feat_len == 0 {
        return Err("Target HID collection exposes no Feature Report (length 0)".to_string());
    }
    if data.len() > feat_len.saturating_sub(1) {
        return Err(format!(
            "Feature report payload too large: {} > {} bytes",
            data.len(),
            feat_len.saturating_sub(1)
        ));
    }

    let mut buf = vec![0u8; feat_len];
    buf[0] = report_id;
    buf[1..1 + data.len()].copy_from_slice(data);

    let ok = unsafe { (api.set_feature)(handle.handle, buf.as_ptr() as *const c_void, feat_len as u32) };
    if ok == 0 {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_SetFeature failed (Win32 error {})", code));
    }
    Ok(feat_len)
}

pub fn get_feature_report(
    path: &str,
    report_id: u8,
    requested_len: Option<usize>,
    allowed_filters: &[NativeHidFilter],
) -> Result<Vec<u8>, String> {
    validate_hid_path(path)?;
    validate_filters(allowed_filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    let handle = open_hid_handle(api, path, 0, 0)?;
    let (_attrs, caps) = verify_handle_against_filters(api, path, handle.handle, allowed_filters)?;
    let cap_len = caps.feature_report_byte_length as usize;
    if cap_len == 0 {
        return Err("Target HID collection exposes no Feature Report (length 0)".to_string());
    }
    let buf_len = match requested_len {
        Some(n) if n > 0 && n <= cap_len => n,
        Some(n) if n > cap_len => cap_len,
        _ => cap_len,
    };

    let mut buf = vec![0u8; buf_len];
    buf[0] = report_id;

    let ok = unsafe { (api.get_feature)(handle.handle, buf.as_mut_ptr() as *mut c_void, buf_len as u32) };
    if ok == 0 {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_GetFeature failed (Win32 error {})", code));
    }
    Ok(buf)
}

pub fn exchange_feature_report(
    path: &str,
    report_id: u8,
    data: &[u8],
    delay_ms: u32,
    allowed_filters: &[NativeHidFilter],
) -> Result<Vec<u8>, String> {
    validate_hid_path(path)?;
    validate_filters(allowed_filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    let handle = open_hid_handle(api, path, 0, 0)?;
    let (_attrs, caps) = verify_handle_against_filters(api, path, handle.handle, allowed_filters)?;
    let feat_len = caps.feature_report_byte_length as usize;
    if feat_len == 0 {
        return Err("Target HID collection exposes no Feature Report (length 0)".to_string());
    }
    if data.len() > feat_len.saturating_sub(1) {
        return Err(format!(
            "Feature report payload too large: {} > {} bytes",
            data.len(),
            feat_len.saturating_sub(1)
        ));
    }

    let mut out_buf = vec![0u8; feat_len];
    out_buf[0] = report_id;
    out_buf[1..1 + data.len()].copy_from_slice(data);

    let ok_set = unsafe { (api.set_feature)(handle.handle, out_buf.as_ptr() as *const c_void, feat_len as u32) };
    if ok_set == 0 {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_SetFeature failed (Win32 error {})", code));
    }

    let bounded_delay = delay_ms.min(MAX_DELAY_MS);
    if bounded_delay > 0 {
        thread::sleep(Duration::from_millis(bounded_delay as u64));
    }

    let mut in_buf = vec![0u8; feat_len];
    in_buf[0] = report_id;
    let ok_get = unsafe { (api.get_feature)(handle.handle, in_buf.as_mut_ptr() as *mut c_void, feat_len as u32) };
    if ok_get == 0 {
        let code = unsafe { (api.get_last_error)() };
        return Err(format!("HidD_GetFeature failed (Win32 error {})", code));
    }

    Ok(in_buf)
}

pub fn send_output_report(
    path: &str,
    report_id: u8,
    data: &[u8],
    timeout_ms: u32,
    allowed_filters: &[NativeHidFilter],
) -> Result<usize, String> {
    validate_hid_path(path)?;
    validate_filters(allowed_filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    // Verify VID:PID & collection safety via zero-access handle first
    let probe = open_hid_handle(api, path, 0, 0)?;
    let (_attrs, caps) = verify_handle_against_filters(api, path, probe.handle, allowed_filters)?;
    if !is_vendor_rw_allowed(caps.usage_page, caps.usage) {
        return Err(
            "Blocked: ReadFile/WriteFile is forbidden on system keyboard/mouse collections; use Feature Report instead"
                .to_string(),
        );
    }
    let out_len = caps.output_report_byte_length as usize;
    if out_len == 0 {
        return Err("Target HID collection exposes no Output Report (length 0)".to_string());
    }
    if data.len() > out_len.saturating_sub(1) {
        return Err(format!(
            "Output report payload too large: {} > {} bytes",
            data.len(),
            out_len.saturating_sub(1)
        ));
    }
    drop(probe);

    let rw = open_hid_handle(api, path, GENERIC_READ | GENERIC_WRITE, FILE_FLAG_OVERLAPPED)?;
    let ev = unsafe { (api.create_event)(null_mut(), 1, 0, null()) };
    if ev.is_null() {
        return Err("CreateEventW failed for HID write".to_string());
    }
    let _ev_guard = ScopedHandle {
        handle: ev,
        close_fn: api.close_handle,
    };

    let mut buf = vec![0u8; out_len];
    buf[0] = report_id;
    buf[1..1 + data.len()].copy_from_slice(data);

    let mut ov = Overlapped {
        internal: 0,
        internal_high: 0,
        offset: 0,
        offset_high: 0,
        h_event: ev,
    };
    let mut written: u32 = 0;
    let ok = unsafe { (api.write_file)(rw.handle, buf.as_ptr(), out_len as u32, &mut written, &mut ov) };
    if ok == 0 {
        let code = unsafe { (api.get_last_error)() };
        if code != ERROR_IO_PENDING {
            return Err(format!("WriteFile failed (Win32 error {})", code));
        }
        let wait_ms = timeout_ms.clamp(10, MAX_TIMEOUT_MS);
        let wait_res = unsafe { (api.wait_single)(ev, wait_ms) };
        if wait_res == WAIT_TIMEOUT {
            if let Some(cancel) = api.cancel_io_ex {
                unsafe {
                    let _ = cancel(rw.handle, &mut ov);
                }
            }
            return Err(format!("HID WriteFile timed out after {}ms", wait_ms));
        }
        if wait_res != WAIT_OBJECT_0 {
            return Err(format!("HID WriteFile wait failed (code {})", wait_res));
        }
        let ok_res = unsafe { (api.get_overlapped_result)(rw.handle, &mut ov, &mut written, 0) };
        if ok_res == 0 {
            let err2 = unsafe { (api.get_last_error)() };
            return Err(format!("HID WriteFile completion failed (Win32 error {})", err2));
        }
    }
    Ok(written as usize)
}

pub fn read_input_report(
    path: &str,
    timeout_ms: u32,
    allowed_filters: &[NativeHidFilter],
) -> Result<Vec<u8>, String> {
    validate_hid_path(path)?;
    validate_filters(allowed_filters)?;
    let _guard = hid_io_lock().lock().unwrap_or_else(|e| e.into_inner());
    let api = api()?;

    // Verify VID:PID & collection safety via zero-access handle first
    let probe = open_hid_handle(api, path, 0, 0)?;
    let (_attrs, caps) = verify_handle_against_filters(api, path, probe.handle, allowed_filters)?;
    if !is_vendor_rw_allowed(caps.usage_page, caps.usage) {
        return Err(
            "Blocked: ReadFile/WriteFile is forbidden on system keyboard/mouse collections; use Feature Report instead"
                .to_string(),
        );
    }
    let in_len = caps.input_report_byte_length as usize;
    if in_len == 0 {
        return Err("Target HID collection exposes no Input Report (length 0)".to_string());
    }
    drop(probe);

    let rw = open_hid_handle(api, path, GENERIC_READ | GENERIC_WRITE, FILE_FLAG_OVERLAPPED)?;
    let ev = unsafe { (api.create_event)(null_mut(), 1, 0, null()) };
    if ev.is_null() {
        return Err("CreateEventW failed for HID read".to_string());
    }
    let _ev_guard = ScopedHandle {
        handle: ev,
        close_fn: api.close_handle,
    };

    let mut buf = vec![0u8; in_len];
    let mut ov = Overlapped {
        internal: 0,
        internal_high: 0,
        offset: 0,
        offset_high: 0,
        h_event: ev,
    };
    let mut read_bytes: u32 = 0;
    let ok = unsafe { (api.read_file)(rw.handle, buf.as_mut_ptr(), in_len as u32, &mut read_bytes, &mut ov) };
    if ok == 0 {
        let code = unsafe { (api.get_last_error)() };
        if code != ERROR_IO_PENDING {
            return Err(format!("ReadFile failed (Win32 error {})", code));
        }
        let wait_ms = timeout_ms.clamp(10, MAX_TIMEOUT_MS);
        let wait_res = unsafe { (api.wait_single)(ev, wait_ms) };
        if wait_res == WAIT_TIMEOUT {
            if let Some(cancel) = api.cancel_io_ex {
                unsafe {
                    let _ = cancel(rw.handle, &mut ov);
                }
            }
            return Err(format!("HID ReadFile timed out after {}ms", wait_ms));
        }
        if wait_res != WAIT_OBJECT_0 {
            return Err(format!("HID ReadFile wait failed (code {})", wait_res));
        }
        let ok_res = unsafe { (api.get_overlapped_result)(rw.handle, &mut ov, &mut read_bytes, 0) };
        if ok_res == 0 {
            let err2 = unsafe { (api.get_last_error)() };
            return Err(format!("HID ReadFile completion failed (Win32 error {})", err2));
        }
    }
    buf.truncate(read_bytes as usize);
    Ok(buf)
}

pub fn handle_enumerate(payload: &Value) -> Result<Value, String> {
    let filters = parse_filters_field(payload, "filters")?;
    let devices = enumerate_hid_devices(&filters)?;
    Ok(json!({ "devices": devices }))
}

pub fn handle_send_feature(payload: &Value) -> Result<Value, String> {
    let path = payload
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing required field: path".to_string())?;
    let report_id = payload
        .get("reportId")
        .and_then(|v| v.as_u64())
        .unwrap_or(0) as u8;
    let bytes = parse_bytes_payload(payload)?;
    let allowed = parse_filters_field(payload, "allowedFilters")?;
    let written = send_feature_report(path, report_id, &bytes, &allowed)?;
    Ok(json!({ "written": written, "reportId": report_id }))
}

pub fn handle_get_feature(payload: &Value) -> Result<Value, String> {
    let path = payload
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing required field: path".to_string())?;
    let report_id = payload
        .get("reportId")
        .and_then(|v| v.as_u64())
        .unwrap_or(0) as u8;
    let length = payload
        .get("length")
        .and_then(|v| v.as_u64())
        .map(|n| n as usize);
    let allowed = parse_filters_field(payload, "allowedFilters")?;
    let buf = get_feature_report(path, report_id, length, &allowed)?;
    let b64 = encode_base64(&buf);
    Ok(json!({
        "reportId": report_id,
        "byteLength": buf.len(),
        "bytes": buf,
        "dataBase64": b64,
    }))
}

pub fn handle_exchange_feature(payload: &Value) -> Result<Value, String> {
    let path = payload
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing required field: path".to_string())?;
    let report_id = payload
        .get("reportId")
        .and_then(|v| v.as_u64())
        .unwrap_or(0) as u8;
    let bytes = parse_bytes_payload(payload)?;
    let delay_ms = payload
        .get("delayMs")
        .and_then(|v| v.as_u64())
        .unwrap_or(10) as u32;
    let allowed = parse_filters_field(payload, "allowedFilters")?;
    let buf = exchange_feature_report(path, report_id, &bytes, delay_ms, &allowed)?;
    let b64 = encode_base64(&buf);
    Ok(json!({
        "reportId": report_id,
        "byteLength": buf.len(),
        "bytes": buf,
        "dataBase64": b64,
    }))
}

pub fn handle_send_output(payload: &Value) -> Result<Value, String> {
    let path = payload
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing required field: path".to_string())?;
    let report_id = payload
        .get("reportId")
        .and_then(|v| v.as_u64())
        .unwrap_or(0) as u8;
    let bytes = parse_bytes_payload(payload)?;
    let timeout_ms = payload
        .get("timeoutMs")
        .and_then(|v| v.as_u64())
        .unwrap_or(500) as u32;
    let allowed = parse_filters_field(payload, "allowedFilters")?;
    let written = send_output_report(path, report_id, &bytes, timeout_ms, &allowed)?;
    Ok(json!({ "written": written, "reportId": report_id }))
}

pub fn handle_read_input(payload: &Value) -> Result<Value, String> {
    let path = payload
        .get("path")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Missing required field: path".to_string())?;
    let timeout_ms = payload
        .get("timeoutMs")
        .and_then(|v| v.as_u64())
        .unwrap_or(500) as u32;
    let allowed = parse_filters_field(payload, "allowedFilters")?;
    let buf = read_input_report(path, timeout_ms, &allowed)?;
    let b64 = encode_base64(&buf);
    Ok(json!({
        "byteLength": buf.len(),
        "bytes": buf,
        "dataBase64": b64,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn win32_struct_sizes_match_abi() {
        assert_eq!(size_of::<HiddAttributes>(), 12);
        assert_eq!(size_of::<HidpCaps>(), 64);
        if size_of::<usize>() == 8 {
            assert_eq!(size_of::<SpDeviceInterfaceData>(), 32);
            assert_eq!(size_of::<Overlapped>(), 32);
        } else {
            assert_eq!(size_of::<SpDeviceInterfaceData>(), 28);
            assert_eq!(size_of::<Overlapped>(), 20);
        }
    }

    #[test]
    fn system_input_and_vendor_rw_guards() {
        assert!(is_system_input_collection(0x0001, 0x0002));
        assert!(is_system_input_collection(0x0001, 0x0004));
        assert!(is_system_input_collection(0x0001, 0x0005));
        assert!(is_system_input_collection(0x0001, 0x0006));
        assert!(!is_system_input_collection(0x0001, 0x0000));
        assert!(!is_system_input_collection(0xFF00, 0x0001));

        assert!(!is_vendor_rw_allowed(0x0001, 0x0002));
        assert!(!is_vendor_rw_allowed(0x0001, 0x0006));
        assert!(is_vendor_rw_allowed(0x0001, 0x0000));
        assert!(is_vendor_rw_allowed(0xFF00, 0x0001));
        assert!(is_vendor_rw_allowed(0xFF60, 0x0061));
        assert!(!is_vendor_rw_allowed(0x000C, 0x0001));
    }

    #[test]
    fn filter_and_path_validation() {
        assert!(validate_filters(&[]).is_err());
        assert!(validate_filters(&[NativeHidFilter {
            vendor_id: 0,
            product_id: 0x00C0,
            usage_page: None,
            usage: None,
            interface_number: None,
        }])
        .is_err());
        assert!(validate_filters(&[NativeHidFilter {
            vendor_id: 0x1532,
            product_id: 0x00C0,
            usage_page: Some(0x0001),
            usage: Some(0x0002),
            interface_number: Some(0),
        }])
        .is_ok());

        assert!(validate_hid_path("").is_err());
        assert!(validate_hid_path("\\\\?\\usb#vid_1532&pid_00c0").is_err());
        assert!(validate_hid_path("\\\\?\\hid#vid_1532&pid_00c0&mi_02#7&1234#").is_ok());
        assert!(validate_hid_path("\\\\?\\hid#..\\evil").is_err());

        assert_eq!(
            parse_interface_number("\\\\?\\hid#vid_1532&pid_00c0&mi_0a#7&1234#"),
            Some(0x0A)
        );
        assert_eq!(parse_interface_number("\\\\?\\hid#vid_1532&pid_00c0#7&1234#"), None);
    }

    #[test]
    fn filter_matching_checks_all_specified_fields() {
        let f = vec![NativeHidFilter {
            vendor_id: 0x1532,
            product_id: 0x00C0,
            usage_page: Some(0x0001),
            usage: Some(0x0002),
            interface_number: Some(0),
        }];
        assert!(matches_any_filter(0x1532, 0x00C0, 0x0001, 0x0002, Some(0), &f));
        assert!(!matches_any_filter(0x1532, 0x00C1, 0x0001, 0x0002, Some(0), &f));
        assert!(!matches_any_filter(0x1532, 0x00C0, 0x0001, 0x0006, Some(0), &f));
        assert!(!matches_any_filter(0x1532, 0x00C0, 0x0001, 0x0002, Some(2), &f));
    }
}
