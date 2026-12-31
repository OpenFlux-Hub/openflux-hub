use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

const COOLDOWN_MS: u64 = 15 * 60 * 1000;
const HYSTERESIS_PCT: u8 = 5;
const STALE_AFTER_MS: u64 = 5 * 60 * 1000;

fn default_warn_threshold() -> u8 {
    20
}

fn default_critical_threshold() -> u8 {
    10
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryConfig {
    #[serde(default)]
    pub cache_path: String,
    #[serde(default = "default_warn_threshold")]
    pub warn_threshold: u8,
    #[serde(default = "default_critical_threshold")]
    pub critical_threshold: u8,
}

impl Default for BatteryConfig {
    fn default() -> Self {
        Self {
            cache_path: String::new(),
            warn_threshold: default_warn_threshold(),
            critical_threshold: default_critical_threshold(),
        }
    }
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryDeviceInput {
    pub device_key: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub brand: String,
    #[serde(default)]
    pub connection_mode: String,
    #[serde(default)]
    pub has_battery: bool,
    #[serde(default)]
    pub battery_percent: Option<i32>,
    #[serde(default)]
    pub charging: bool,
    #[serde(default)]
    pub is_mock: bool,
    #[serde(default)]
    pub is_demo_preview: bool,
    #[serde(default)]
    pub updated_at_ms: Option<u64>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryCacheEntry {
    pub device_key: String,
    pub name: String,
    pub brand: String,
    pub connection_mode: String,
    pub percent: u8,
    pub charging: bool,
    pub updated_at_ms: u64,
    #[serde(default)]
    pub stale: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryAlertEvent {
    pub device_key: String,
    pub name: String,
    pub percent: u8,
    pub severity: String,
}

#[derive(Clone, Debug, Default)]
struct AlertTracker {
    last_warn_ms: u64,
    last_critical_ms: u64,
    warn_locked: bool,
    critical_locked: bool,
}

pub struct BatteryStore {
    config: BatteryConfig,
    entries: HashMap<String, BatteryCacheEntry>,
    alerts: HashMap<String, AlertTracker>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

impl BatteryStore {
    pub fn new() -> Self {
        Self {
            config: BatteryConfig::default(),
            entries: HashMap::new(),
            alerts: HashMap::new(),
        }
    }

    pub fn count(&self) -> usize {
        self.entries.len()
    }

    pub fn configure(&mut self, cfg: BatteryConfig) {
        let mut next = cfg;
        next.warn_threshold = next.warn_threshold.clamp(5, 50);
        next.critical_threshold = next.critical_threshold.clamp(2, next.warn_threshold.saturating_sub(1).max(2));
        let path_changed = next.cache_path != self.config.cache_path;
        self.config = next;
        if path_changed && !self.config.cache_path.is_empty() {
            self.load_from_disk();
        }
    }

    pub fn update_devices(&mut self, inputs: Vec<BatteryDeviceInput>, now: Option<u64>) -> Vec<BatteryAlertEvent> {
        let ts_now = now.unwrap_or_else(now_ms);
        let mut emitted = Vec::new();
        let mut changed = false;

        for dev in inputs {
            if dev.device_key.trim().is_empty()
                || !dev.has_battery
                || dev.is_mock
                || dev.is_demo_preview
            {
                continue;
            }
            let Some(raw_pct) = dev.battery_percent else {
                continue;
            };
            if !(0..=100).contains(&raw_pct) {
                continue;
            }
            let pct = raw_pct as u8;
            let entry_ts = dev.updated_at_ms.unwrap_or(ts_now);
            let entry = BatteryCacheEntry {
                device_key: dev.device_key.clone(),
                name: if dev.name.trim().is_empty() {
                    dev.device_key.clone()
                } else {
                    dev.name.clone()
                },
                brand: dev.brand.clone(),
                connection_mode: dev.connection_mode.clone(),
                percent: pct,
                charging: dev.charging,
                updated_at_ms: entry_ts,
                stale: false,
            };
            self.entries.insert(dev.device_key.clone(), entry.clone());
            changed = true;

            let tracker = self.alerts.entry(dev.device_key.clone()).or_default();
            if dev.charging {
                tracker.warn_locked = false;
                tracker.critical_locked = false;
                continue;
            }
            if pct >= self.config.warn_threshold.saturating_add(HYSTERESIS_PCT) {
                tracker.warn_locked = false;
            }
            if pct >= self.config.critical_threshold.saturating_add(HYSTERESIS_PCT) {
                tracker.critical_locked = false;
            }

            if pct <= self.config.critical_threshold
                && !tracker.critical_locked
                && ts_now.saturating_sub(tracker.last_critical_ms) >= COOLDOWN_MS
            {
                tracker.critical_locked = true;
                tracker.last_critical_ms = ts_now;
                emitted.push(BatteryAlertEvent {
                    device_key: entry.device_key,
                    name: entry.name,
                    percent: pct,
                    severity: "critical".to_string(),
                });
            } else if pct <= self.config.warn_threshold
                && !tracker.warn_locked
                && ts_now.saturating_sub(tracker.last_warn_ms) >= COOLDOWN_MS
            {
                tracker.warn_locked = true;
                tracker.last_warn_ms = ts_now;
                emitted.push(BatteryAlertEvent {
                    device_key: entry.device_key,
                    name: entry.name,
                    percent: pct,
                    severity: "warn".to_string(),
                });
            }
        }

        if changed && !self.config.cache_path.is_empty() {
            let _ = self.persist_to_disk();
        }
        emitted
    }

    pub fn snapshot(&self, now: Option<u64>) -> Vec<BatteryCacheEntry> {
        let ts_now = now.unwrap_or_else(now_ms);
        let mut list: Vec<BatteryCacheEntry> = self
            .entries
            .values()
            .map(|e| {
                let mut cloned = e.clone();
                cloned.stale = ts_now.saturating_sub(e.updated_at_ms) > STALE_AFTER_MS;
                cloned
            })
            .collect();
        list.sort_by(|a, b| a.device_key.cmp(&b.device_key));
        list
    }

    fn load_from_disk(&mut self) {
        let path = Path::new(&self.config.cache_path);
        if !path.exists() {
            return;
        }
        let Ok(raw) = fs::read_to_string(path) else {
            return;
        };
        let Ok(list) = serde_json::from_str::<Vec<BatteryCacheEntry>>(&raw) else {
            return;
        };
        for entry in list {
            if !entry.device_key.is_empty() && entry.percent <= 100 {
                self.entries.insert(entry.device_key.clone(), entry);
            }
        }
    }

    fn persist_to_disk(&self) -> Result<(), String> {
        let path = Path::new(&self.config.cache_path);
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
        }
        let list = self.snapshot(Some(now_ms()));
        let json = serde_json::to_string(&list).map_err(|e| e.to_string())?;
        let tmp = path.with_extension("tmp");
        fs::write(&tmp, json).map_err(|e| e.to_string())?;
        fs::rename(&tmp, path).map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_dev(key: &str, has_bat: bool, pct: Option<i32>, charging: bool, is_mock: bool) -> BatteryDeviceInput {
        BatteryDeviceInput {
            device_key: key.to_string(),
            name: key.to_string(),
            brand: "SparkLink".to_string(),
            connection_mode: "2.4g".to_string(),
            has_battery: has_bat,
            battery_percent: pct,
            charging,
            is_mock,
            is_demo_preview: false,
            updated_at_ms: Some(1_000_000),
        }
    }

    #[test]
    fn rejects_wired_mock_and_invalid_percent() {
        let mut store = BatteryStore::new();
        let alerts = store.update_devices(
            vec![
                mk_dev("wired", false, Some(5), false, false),
                mk_dev("mock", true, Some(5), false, true),
                mk_dev("invalid", true, Some(150), false, false),
                mk_dev("valid", true, Some(78), false, false),
            ],
            Some(1_000_000),
        );
        assert!(alerts.is_empty());
        assert_eq!(store.count(), 1);
        assert_eq!(store.snapshot(Some(1_000_000))[0].device_key, "valid");
    }

    #[test]
    fn triggers_low_battery_alerts_with_cooldown_and_hysteresis() {
        let mut store = BatteryStore::new();
        let a1 = store.update_devices(vec![mk_dev("kb", true, Some(18), false, false)], Some(2_000_000));
        assert_eq!(a1.len(), 1);
        assert_eq!(a1[0].severity, "warn");

        // Same drop within cooldown -> suppressed
        let a2 = store.update_devices(vec![mk_dev("kb", true, Some(17), false, false)], Some(2_010_000));
        assert!(a2.is_empty());

        // Critical threshold triggers immediately
        let a3 = store.update_devices(vec![mk_dev("kb", true, Some(9), false, false)], Some(2_020_000));
        assert_eq!(a3.len(), 1);
        assert_eq!(a3[0].severity, "critical");

        // Charging unlocks trackers
        let a4 = store.update_devices(vec![mk_dev("kb", true, Some(12), true, false)], Some(2_030_000));
        assert!(a4.is_empty());

        // After cooldown + unplug at 19%, warn fires again
        let a5 = store.update_devices(
            vec![mk_dev("kb", true, Some(19), false, false)],
            Some(2_000_000 + COOLDOWN_MS + 1000),
        );
        assert_eq!(a5.len(), 1);
        assert_eq!(a5[0].severity, "warn");
    }

    #[test]
    fn persists_and_reloads_cache_file() {
        let tmp_path = std::env::temp_dir().join(format!("openflux-bat-test-{}.json", now_ms()));
        let path_str = tmp_path.to_string_lossy().to_string();

        let mut store = BatteryStore::new();
        store.configure(BatteryConfig {
            cache_path: path_str.clone(),
            warn_threshold: 20,
            critical_threshold: 10,
        });
        store.update_devices(vec![mk_dev("mouse", true, Some(62), false, false)], Some(now_ms()));

        let mut reloaded = BatteryStore::new();
        reloaded.configure(BatteryConfig {
            cache_path: path_str.clone(),
            warn_threshold: 20,
            critical_threshold: 10,
        });
        let snap = reloaded.snapshot(Some(now_ms()));
        assert_eq!(snap.len(), 1);
        assert_eq!(snap[0].percent, 62);
        let _ = fs::remove_file(tmp_path);
    }
}
