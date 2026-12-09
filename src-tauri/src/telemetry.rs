use serde::Serialize;
use std::sync::{Mutex, OnceLock};
use sysinfo::{Disks, System};

#[derive(Serialize)]
pub struct DiskTelemetry {
    pub name: String,
    pub mount_point: String,
    pub total_gb: f64,
    pub available_gb: f64,
    pub used_percent: f64,
}

#[derive(Serialize)]
pub struct SystemTelemetry {
    pub cpu_brand: String,
    pub cpu_usage_percent: f32,
    pub cpu_temperature_c: Option<f32>,
    pub cpu_temperature_status: String,
    pub gpu_name: String,
    pub gpu_usage_percent: Option<f32>,
    pub gpu_temperature_c: Option<f32>,
    pub gpu_temperature_status: String,
    pub ram_total_gb: f64,
    pub ram_used_gb: f64,
    pub ram_available_gb: f64,
    pub ram_usage_percent: f64,
    pub os_name: String,
    pub os_version: String,
    pub architecture: String,
    pub disks: Vec<DiskTelemetry>,
}

// sysinfo calculates CPU utilization from two samples. Keeping the same System
// instance between calls prevents every dashboard poll from starting at zero.
static SYSTEM: OnceLock<Mutex<System>> = OnceLock::new();

pub fn collect_telemetry() -> SystemTelemetry {
    let system = SYSTEM.get_or_init(|| Mutex::new(System::new_all()));
    let mut sys = system.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    sys.refresh_cpu_usage();
    sys.refresh_memory();

    let cpu_brand = sys
        .cpus()
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Processador não identificado".to_string());
    let cpu_usage = sys.global_cpu_usage().clamp(0.0, 100.0);

    let total_bytes = sys.total_memory() as f64;
    let used_bytes = sys.used_memory() as f64;
    let avail_bytes = sys.available_memory() as f64;
    let to_gb = |b: f64| (b / 1_073_741_824.0 * 100.0).round() / 100.0;

    let ram_total_gb = to_gb(total_bytes);
    let ram_used_gb = to_gb(used_bytes);
    let ram_available_gb = to_gb(avail_bytes);
    let ram_usage_percent = if total_bytes > 0.0 {
        ((used_bytes / total_bytes) * 1000.0).round() / 10.0
    } else {
        0.0
    }.clamp(0.0, 100.0);

    let os_name = System::name().unwrap_or_else(|| "Windows".to_string());
    let os_version = System::os_version().unwrap_or_else(|| "Desconhecida".to_string());
    drop(sys);

    let disks_list = Disks::new_with_refreshed_list();
    let disks: Vec<DiskTelemetry> = disks_list
        .iter()
        .map(|d| {
            let total = d.total_space() as f64;
            let avail = d.available_space() as f64;
            let used = (total - avail).max(0.0);
            DiskTelemetry {
                name: d.name().to_string_lossy().to_string(),
                mount_point: d.mount_point().to_string_lossy().to_string(),
                total_gb: to_gb(total),
                available_gb: to_gb(avail),
                used_percent: if total > 0.0 {
                    (((used / total) * 1000.0).round() / 10.0).clamp(0.0, 100.0)
                } else {
                    0.0
                },
            }
        })
        .collect();

    let sensor_unavailable = "Sensor indisponível neste hardware ou driver.".to_string();

    SystemTelemetry {
        cpu_brand,
        cpu_usage_percent: (cpu_usage * 10.0).round() / 10.0,
        cpu_temperature_c: None,
        cpu_temperature_status: sensor_unavailable.clone(),
        gpu_name: "Consulte Diagnóstico do Sistema / DirectX".to_string(),
        gpu_usage_percent: None,
        gpu_temperature_c: None,
        gpu_temperature_status: sensor_unavailable,
        ram_total_gb,
        ram_used_gb,
        ram_available_gb,
        ram_usage_percent,
        os_name,
        os_version,
        architecture: std::env::consts::ARCH.to_string(),
        disks,
    }
}
