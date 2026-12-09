#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(target_os = "windows")]
fn relaunch_elevated() -> bool {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::{IsUserAnAdmin, ShellExecuteW, SW_SHOWNORMAL};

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
        let result = ShellExecuteW(
            0,
            verb.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        );
        (result as isize) > 32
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
