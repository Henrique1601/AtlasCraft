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
