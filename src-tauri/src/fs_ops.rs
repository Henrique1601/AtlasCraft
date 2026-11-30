use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::UNIX_EPOCH;
use tauri::{AppHandle, Emitter, State};

pub struct TransferCancelState(pub Arc<AtomicBool>);

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub modified_ms: u128,
    pub extension: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    pub name: String,
    pub path: String,
    pub free_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Serialize)]
pub struct QuickAccessItem {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskSpaceInfo {
    pub free_bytes: u64,
    pub total_bytes: u64,
}

#[cfg(windows)]
#[tauri::command]
pub fn get_disk_space(path: String) -> Result<DiskSpaceInfo, String> {
    use std::os::windows::ffi::OsStrExt;
    extern "system" {
        fn GetDiskFreeSpaceExW(
            lpDirectoryName: *const u16,
            lpFreeBytesAvailableToCaller: *mut u64,
            lpTotalNumberOfBytes: *mut u64,
            lpTotalNumberOfFreeBytes: *mut u64,
        ) -> i32;
    }

    let root = path.get(..3).unwrap_or("C:\\");
    let wide: Vec<u16> = std::ffi::OsStr::new(root).encode_wide().chain(Some(0)).collect();
    let mut free_avail = 0u64;
    let mut total = 0u64;
    let mut total_free = 0u64;
    let ok = unsafe {
        GetDiskFreeSpaceExW(wide.as_ptr(), &mut free_avail, &mut total, &mut total_free)
    };
    if ok == 0 {
        return Err("Falha ao consultar espaço em disco".to_string());
    }
    Ok(DiskSpaceInfo {
        free_bytes: free_avail,
        total_bytes: total,
    })
}

#[cfg(not(windows))]
#[tauri::command]
pub fn get_disk_space(_path: String) -> Result<DiskSpaceInfo, String> {
    Ok(DiskSpaceInfo {
        free_bytes: 0,
        total_bytes: 0,
    })
}

#[tauri::command]
pub fn get_quick_access_paths() -> Vec<QuickAccessItem> {
    let Ok(home) = std::env::var("USERPROFILE") else {
        return Vec::new();
    };
    let candidates = [
        ("Área de Trabalho", "Desktop"),
        ("Documentos", "Documents"),
        ("Downloads", "Downloads"),
        ("Imagens", "Pictures"),
        ("Músicas", "Music"),
        ("Vídeos", "Videos"),
    ];
    let mut items = vec![QuickAccessItem {
        name: "Início".to_string(),
        path: home.clone(),
    }];
    for (label, folder) in candidates {
        let p = Path::new(&home).join(folder);
        if p.exists() {
            items.push(QuickAccessItem {
                name: label.to_string(),
                path: p.to_string_lossy().to_string(),
            });
        }
    }
    items
}

#[cfg(windows)]
fn get_volume_label(root: &str) -> Option<String> {
    use std::os::windows::ffi::OsStrExt;
    extern "system" {
        fn GetVolumeInformationW(
            lpRootPathName: *const u16,
            lpVolumeNameBuffer: *mut u16,
            nVolumeNameSize: u32,
            lpVolumeSerialNumber: *mut u32,
            lpMaximumComponentLength: *mut u32,
            lpFileSystemFlags: *mut u32,
            lpFileSystemNameBuffer: *mut u16,
            nFileSystemNameSize: u32,
        ) -> i32;
    }
    let wide: Vec<u16> = std::ffi::OsStr::new(root).encode_wide().chain(Some(0)).collect();
    let mut buf = [0u16; 260];
    let ok = unsafe {
        GetVolumeInformationW(
            wide.as_ptr(),
            buf.as_mut_ptr(),
            buf.len() as u32,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            0,
        )
    };
    if ok == 0 {
        return None;
    }
    let len = buf.iter().position(|&c| c == 0).unwrap_or(0);
    let label = String::from_utf16_lossy(&buf[..len]).trim().to_string();
    if label.is_empty() {
        None
    } else {
        Some(label)
    }
}

#[cfg(not(windows))]
fn get_volume_label(_root: &str) -> Option<String> {
    None
}

#[tauri::command]
pub fn list_drives() -> Vec<DriveInfo> {
    let mut drives = Vec::new();
    for letter in b'A'..=b'Z' {
        let drive_path = format!("{}:\\", letter as char);
        if Path::new(&drive_path).exists() {
            let space = get_disk_space(drive_path.clone()).unwrap_or(DiskSpaceInfo {
                free_bytes: 0,
                total_bytes: 0,
            });
            let name = get_volume_label(&drive_path).unwrap_or_else(|| drive_path.clone());
            drives.push(DriveInfo {
                name,
                path: drive_path,
                free_bytes: space.free_bytes,
                total_bytes: space.total_bytes,
            });
        }
    }
    drives
}

#[tauri::command]
pub fn list_recycle_bin() -> Result<Vec<FsEntry>, String> {
    let items = trash::os_limited::list().map_err(|e| format!("Erro ao ler Lixeira: {}", e))?;
    Ok(items
        .into_iter()
        .map(|item| {
            let name = item.name.to_string_lossy().to_string();
            let path = item.original_path().to_string_lossy().to_string();
            let ext = Path::new(&name)
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_lowercase();
            FsEntry {
                name,
                path,
                is_dir: ext.is_empty(),
                size: 0,
                modified_ms: (item.time_deleted.max(0) as u128) * 1000,
                extension: ext,
            }
        })
        .collect())
}

#[tauri::command]
pub fn list_directory(path: String) -> Result<Vec<FsEntry>, String> {
    let dir_entries = fs::read_dir(&path).map_err(|e| format!("Falha ao ler '{}': {}", path, e))?;
    let mut entries = Vec::new();

    for entry in dir_entries.flatten() {
        let entry_path = entry.path();
        let metadata = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let modified_ms = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);

        let is_dir = metadata.is_dir();
        let extension = if is_dir {
            String::new()
        } else {
            entry_path
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_lowercase()
        };

        entries.push(FsEntry {
            name: entry.file_name().to_string_lossy().to_string(),
            path: entry_path.to_string_lossy().to_string(),
            is_dir,
            size: if is_dir { 0 } else { metadata.len() },
            modified_ms,
            extension,
        });
    }

    entries.sort_by(|a, b| match (a.is_dir, b.is_dir) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(entries)
}

#[tauri::command]
pub fn read_text_preview(path: String, max_bytes: usize) -> Result<String, String> {
    let file = fs::File::open(&path).map_err(|e| format!("Erro ao abrir '{}': {}", path, e))?;
    let mut buffer = Vec::new();
    file.take(max_bytes as u64)
        .read_to_end(&mut buffer)
        .map_err(|e| format!("Erro ao ler '{}': {}", path, e))?;
    Ok(String::from_utf8_lossy(&buffer).to_string())
}

#[tauri::command]
pub fn create_directory(path: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| format!("Erro ao criar '{}': {}", path, e))
}

#[tauri::command]
pub fn rename_item(from: String, to: String) -> Result<(), String> {
    fs::rename(&from, &to).map_err(|e| format!("Erro ao renomear '{}' para '{}': {}", from, to, e))
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferProgress {
    pub current_file: String,
    pub done_files: usize,
    pub total_files: usize,
}

#[tauri::command]
pub fn cancel_transfer(state: State<'_, TransferCancelState>) {
    state.0.store(true, Ordering::Relaxed);
}

#[tauri::command]
pub async fn copy_item_async(
    app: AppHandle,
    state: State<'_, TransferCancelState>,
    from: String,
    to: String,
) -> Result<(), String> {
    let cancel = state.0.clone();
    cancel.store(false, Ordering::Relaxed);

    tauri::async_runtime::spawn_blocking(move || {
        let src = Path::new(&from);
        if src.is_file() {
            let _ = app.emit(
                "transfer-progress",
                TransferProgress {
                    current_file: src.file_name().and_then(|n| n.to_str()).unwrap_or("").to_string(),
                    done_files: 0,
                    total_files: 1,
                },
            );
            fs::copy(src, &to).map_err(|e| format!("Erro ao copiar '{}': {}", from, e))?;
            let _ = app.emit(
                "transfer-progress",
                TransferProgress {
                    current_file: String::new(),
                    done_files: 1,
                    total_files: 1,
                },
            );
            return Ok(());
        }

        if src.is_dir() {
            let files: Vec<_> = walkdir::WalkDir::new(src).into_iter().flatten().collect();
            let total_files = files.iter().filter(|e| e.file_type().is_file()).count().max(1);
            let mut done_files = 0usize;
            fs::create_dir_all(&to).map_err(|e| e.to_string())?;

            for entry in files {
                if cancel.load(Ordering::Relaxed) {
                    return Err("Transferência cancelada pelo usuário".to_string());
                }
                let rel = entry.path().strip_prefix(src).map_err(|e| e.to_string())?;
                let target = Path::new(&to).join(rel);
                if entry.file_type().is_dir() {
                    fs::create_dir_all(&target).map_err(|e| e.to_string())?;
                } else {
                    if let Some(p) = target.parent() {
                        fs::create_dir_all(p).map_err(|e| e.to_string())?;
                    }
                    let _ = app.emit(
                        "transfer-progress",
                        TransferProgress {
                            current_file: entry.file_name().to_string_lossy().to_string(),
                            done_files,
                            total_files,
                        },
                    );
                    fs::copy(entry.path(), &target).map_err(|e| e.to_string())?;
                    done_files += 1;
                }
            }
            return Ok(());
        }
        Err(format!("Caminho não encontrado: {}", from))
    })
    .await
    .map_err(|e| format!("Erro de thread: {}", e))?
}

#[tauri::command]
pub fn copy_item(from: String, to: String) -> Result<(), String> {
    let src = Path::new(&from);
    if src.is_file() {
        fs::copy(src, &to).map_err(|e| format!("Erro ao copiar '{}': {}", from, e))?;
        return Ok(());
    }
    if src.is_dir() {
        fs::create_dir_all(&to).map_err(|e| e.to_string())?;
        for entry in walkdir::WalkDir::new(src).into_iter().flatten() {
            let rel = entry.path().strip_prefix(src).map_err(|e| e.to_string())?;
            let target = Path::new(&to).join(rel);
            if entry.file_type().is_dir() {
                fs::create_dir_all(&target).map_err(|e| e.to_string())?;
            } else {
                if let Some(p) = target.parent() {
                    fs::create_dir_all(p).map_err(|e| e.to_string())?;
                }
                fs::copy(entry.path(), &target).map_err(|e| e.to_string())?;
            }
        }
        return Ok(());
    }
    Err(format!("Caminho não encontrado: {}", from))
}

#[tauri::command]
pub fn move_item(from: String, to: String) -> Result<(), String> {
    if fs::rename(&from, &to).is_ok() {
        return Ok(());
    }
    copy_item(from.clone(), to)?;
    let p = Path::new(&from);
    if p.is_dir() {
        fs::remove_dir_all(p).map_err(|e| format!("Erro ao finalizar movimentação '{}': {}", from, e))
    } else {
        fs::remove_file(p).map_err(|e| format!("Erro ao finalizar movimentação '{}': {}", from, e))
    }
}

#[tauri::command]
pub fn delete_item(path: String) -> Result<(), String> {
    trash::delete(&path).map_err(|e| format!("Erro ao enviar '{}' para a Lixeira: {}", path, e))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemProperties {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub total_bytes: u64,
    pub file_count: usize,
    pub modified_ms: u128,
    pub readonly: bool,
    pub sha256: Option<String>,
}

#[tauri::command]
pub async fn get_item_properties(path: String) -> Result<ItemProperties, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = Path::new(&path);
        let meta = fs::metadata(p).map_err(|e| format!("Erro ao ler '{}': {}", path, e))?;
        let modified_ms = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let name = p
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| path.clone());

        if meta.is_dir() {
            let mut total_bytes = 0u64;
            let mut file_count = 0usize;
            for entry in walkdir::WalkDir::new(p).into_iter().flatten() {
                if entry.file_type().is_file() {
                    file_count += 1;
                    total_bytes += entry.metadata().map(|m| m.len()).unwrap_or(0);
                }
            }
            return Ok(ItemProperties {
                name,
                path,
                is_dir: true,
                total_bytes,
                file_count,
                modified_ms,
                readonly: meta.permissions().readonly(),
                sha256: None,
            });
        }

        let sha256 = if meta.len() <= 50 * 1024 * 1024 {
            let mut file = fs::File::open(p).map_err(|e| e.to_string())?;
            let mut hasher = Sha256::new();
            let mut buf = [0u8; 8192];
            while let Ok(n) = file.read(&mut buf) {
                if n == 0 {
                    break;
                }
                hasher.update(&buf[..n]);
            }
            Some(format!("{:x}", hasher.finalize()))
        } else {
            None
        };

        Ok(ItemProperties {
            name,
            path,
            is_dir: false,
            total_bytes: meta.len(),
            file_count: 1,
            modified_ms,
            readonly: meta.permissions().readonly(),
            sha256,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn read_image_preview(path: String, max_bytes: usize) -> Result<String, String> {
    let ext = Path::new(&path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "svg" => "image/svg+xml",
        _ => return Err("Formato de imagem não suportado".to_string()),
    };

    let metadata = fs::metadata(&path).map_err(|e| e.to_string())?;
    if metadata.len() > max_bytes as u64 {
        return Err("Imagem muito grande para preview".to_string());
    }

    let bytes = fs::read(&path).map_err(|e| format!("Erro ao ler imagem '{}': {}", path, e))?;
    Ok(format!("data:{};base64,{}", mime, STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_directory_returns_sorted_entries() {
        let temp_dir = std::env::temp_dir().join("atlascraft_test_dir");
        let _ = fs::remove_dir_all(&temp_dir);
        fs::create_dir_all(temp_dir.join("sub_folder")).unwrap();
        fs::write(temp_dir.join("alpha.txt"), b"hello").unwrap();

        let entries = list_directory(temp_dir.to_string_lossy().to_string()).unwrap();
        assert_eq!(entries.len(), 2);
        assert!(entries[0].is_dir);
        assert_eq!(entries[0].name, "sub_folder");
        assert_eq!(entries[1].name, "alpha.txt");

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn copy_rename_move_and_image_preview_work() {
        let temp_dir = std::env::temp_dir().join("atlascraft_ops_test_v2");
        let _ = fs::remove_dir_all(&temp_dir);
        fs::create_dir_all(&temp_dir).unwrap();

        let a = temp_dir.join("a.txt");
        let b = temp_dir.join("b.txt");
        let c = temp_dir.join("c.txt");
        let d = temp_dir.join("d.txt");
        let svg = temp_dir.join("icon.svg");
        fs::write(&a, b"data").unwrap();
        fs::write(&svg, b"<svg/>").unwrap();

        copy_item(a.to_string_lossy().to_string(), b.to_string_lossy().to_string()).unwrap();
        assert!(b.exists());

        rename_item(b.to_string_lossy().to_string(), c.to_string_lossy().to_string()).unwrap();
        assert!(!b.exists());
        assert!(c.exists());

        move_item(c.to_string_lossy().to_string(), d.to_string_lossy().to_string()).unwrap();
        assert!(!c.exists());
        assert!(d.exists());

        let data_url = read_image_preview(svg.to_string_lossy().to_string(), 1024 * 1024).unwrap();
        assert!(data_url.starts_with("data:image/svg+xml;base64,"));

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
