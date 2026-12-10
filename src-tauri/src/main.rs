#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(target_os = "windows")]
fn relaunch_elevated() -> bool {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::{IsUserAnAdmin, ShellExecuteW};

    unsafe {
        if IsUserAnAdmin() != 0 {
            return true;
        }

        let Ok(executable) = std::env::current_exe() else {
            return false;
        };
        let verb: Vec<u16> = std::ffi::OsStr::new("runas").encode_wide().chain(Some(0)).collect();
        let file: Vec<u16> = executable.as_os_str().encode_wide().chain(Some(0)).collect();

        // J4N Fix does not use command-line arguments for normal startup.
        // The "runas" verb triggers the standard Windows UAC consent prompt.
        let _result = ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            1, // SW_SHOWNORMAL
        );
        // The current non-elevated process must always exit. Only the new UAC-launched
        // process is allowed to continue into the Tauri runtime.
        false
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    {
        if !relaunch_elevated() {
            // Do not start the application with a non-elevated token.
            return;
        }
    }

    j4n_fix::run();
}
