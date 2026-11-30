use serde::Deserialize;
use serde::Serialize;
use std::process::Command;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct RcloneItem {
    pub name: String,
    pub path: String,
    pub size: i64,
    pub is_dir: bool,
}

#[tauri::command]
pub fn list_cloud_remotes() -> Result<Vec<String>, String> {
    let output = Command::new("rclone")
        .arg("listremotes")
        .output()
        .map_err(|e| format!("rclone não encontrado no PATH: {}", e))?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let remotes = String::from_utf8_lossy(&output.stdout)
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect();
    Ok(remotes)
}

#[tauri::command]
pub fn list_cloud_path(remote_path: String) -> Result<Vec<RcloneItem>, String> {
    let output = Command::new("rclone")
        .args(["lsjson", &remote_path])
        .output()
        .map_err(|e| format!("rclone não encontrado no PATH: {}", e))?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    serde_json::from_slice::<Vec<RcloneItem>>(&output.stdout)
        .map_err(|e| format!("Erro ao parsear saída do rclone: {}", e))
}

#[tauri::command]
pub fn copy_cloud_item(source: String, dest: String) -> Result<(), String> {
    let status = Command::new("rclone")
        .args(["copy", &source, &dest])
        .status()
        .map_err(|e| format!("rclone não encontrado no PATH: {}", e))?;
    if !status.success() {
        return Err(format!("Falha ao copiar '{}' para '{}'", source, dest));
    }
    Ok(())
}
