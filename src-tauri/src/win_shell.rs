use std::process::Command;

#[tauri::command]
pub fn open_in_terminal(path: String) -> Result<(), String> {
    Command::new("cmd")
        .args(["/c", "start", "wt", "-d", &path])
        .spawn()
        .or_else(|_| Command::new("cmd").args(["/c", "start", "cmd", "/k", "cd", "/d", &path]).spawn())
        .map_err(|e| format!("Falha ao abrir terminal: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn open_with_default_app(path: String) -> Result<(), String> {
    Command::new("cmd")
        .args(["/c", "start", "", &path])
        .spawn()
        .map_err(|e| format!("Falha ao abrir arquivo: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn register_win_e_autostart(enabled: bool) -> Result<String, String> {
    let exe = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .to_string_lossy()
        .to_string();

    let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    let status = if enabled {
        Command::new("reg")
            .args(["add", key, "/v", "AtlasCraftWinE", "/t", "REG_SZ", "/d", &format!("\"{}\" --win-e-helper", exe), "/f"])
            .status()
    } else {
        Command::new("reg")
            .args(["delete", key, "/v", "AtlasCraftWinE", "/f"])
            .status()
    }
    .map_err(|e| format!("Erro ao acessar registro: {}", e))?;

    if status.success() {
        Ok(if enabled { "Atalho Win+E helper ativado" } else { "Atalho Win+E helper desativado" }.to_string())
    } else {
        Err("Não foi possível atualizar o registro do Windows".to_string())
    }
}

#[cfg(windows)]
#[tauri::command]
pub fn show_native_context_menu(window: tauri::Window, path: String) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows::core::{PCSTR, PCWSTR};
    use windows::Win32::Foundation::{HWND, POINT};
    use windows::Win32::System::Com::{CoInitializeEx, CoTaskMemFree, CoUninitialize, COINIT_APARTMENTTHREADED};
    use windows::Win32::UI::Shell::{
        IContextMenu, IShellFolder, SHBindToParent, SHParseDisplayName, CMF_EXPLORE, CMF_NORMAL,
        CMINVOKECOMMANDINFO,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreatePopupMenu, DestroyMenu, GetCursorPos, TrackPopupMenuEx, SW_SHOWNORMAL, TPM_LEFTALIGN,
        TPM_RETURNCMD, TPM_RIGHTBUTTON,
    };

    let hwnd_raw = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    let hwnd = HWND(hwnd_raw as *mut std::ffi::c_void);
    let wide: Vec<u16> = std::ffi::OsStr::new(&path).encode_wide().chain(Some(0)).collect();

    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let mut pidl = std::ptr::null_mut();
        if SHParseDisplayName(PCWSTR(wide.as_ptr()), None, &mut pidl, 0, None).is_err() || pidl.is_null() {
            CoUninitialize();
            return Err(format!("Caminho inválido para menu de contexto: {}", path));
        }

        let mut child_pidl = std::ptr::null_mut();
        let folder_res: windows::core::Result<IShellFolder> = SHBindToParent(pidl, Some(&mut child_pidl));
        let Ok(folder) = folder_res else {
            CoTaskMemFree(Some(pidl as *const _));
            CoUninitialize();
            return Err("Falha ao vincular pasta pai no Shell".to_string());
        };

        let child_slice = [child_pidl as *const _];
        let ctx_menu: IContextMenu = folder
            .GetUIObjectOf(hwnd, &child_slice, None)
            .map_err(|e| format!("Erro GetUIObjectOf: {}", e))?;

        let hmenu = CreatePopupMenu().map_err(|e| format!("Erro CreatePopupMenu: {}", e))?;
        let _ = ctx_menu.QueryContextMenu(hmenu, 0, 1, 0x7FFF, CMF_NORMAL | CMF_EXPLORE);

        let mut pt = POINT::default();
        let _ = GetCursorPos(&mut pt);
        let cmd = TrackPopupMenuEx(
            hmenu,
            (TPM_LEFTALIGN | TPM_RIGHTBUTTON | TPM_RETURNCMD).0,
            pt.x,
            pt.y,
            hwnd,
            None,
        );

        if cmd.as_bool() {
            let id = (cmd.0 as usize).saturating_sub(1);
            let ici = CMINVOKECOMMANDINFO {
                cbSize: std::mem::size_of::<CMINVOKECOMMANDINFO>() as u32,
                hwnd,
                lpVerb: PCSTR(id as *const u8),
                nShow: SW_SHOWNORMAL.0,
                ..Default::default()
            };
            let _ = ctx_menu.InvokeCommand(&ici);
        }

        let _ = DestroyMenu(hmenu);
        CoTaskMemFree(Some(pidl as *const _));
        CoUninitialize();
    }
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn show_native_context_menu(_window: tauri::Window, _path: String) -> Result<(), String> {
    Ok(())
}
