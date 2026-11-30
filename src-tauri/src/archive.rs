use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::Path;
use std::process::Command;
use walkdir::WalkDir;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

#[tauri::command]
pub fn compress_to_zip(source_path: String, dest_zip: String) -> Result<(), String> {
    let src = Path::new(&source_path);
    if !src.exists() {
        return Err(format!("Origem não encontrada: {}", source_path));
    }

    let file = File::create(&dest_zip).map_err(|e| format!("Falha ao criar zip: {}", e))?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    if src.is_file() {
        let name = src.file_name().and_then(|n| n.to_str()).unwrap_or("file");
        zip.start_file(name, options).map_err(|e| e.to_string())?;
        let mut f = File::open(src).map_err(|e| e.to_string())?;
        let mut buf = Vec::new();
        f.read_to_end(&mut buf).map_err(|e| e.to_string())?;
        zip.write_all(&buf).map_err(|e| e.to_string())?;
    } else {
        let base = src.parent().unwrap_or(src);
        for entry in WalkDir::new(src).into_iter().flatten() {
            let path = entry.path();
            let rel = path.strip_prefix(base).unwrap_or(path);
            let name = rel.to_string_lossy().replace('\\', "/");
            if path.is_dir() {
                let _ = zip.add_directory(format!("{}/", name), options);
            } else {
                zip.start_file(name, options).map_err(|e| e.to_string())?;
                let mut f = File::open(path).map_err(|e| e.to_string())?;
                let mut buf = Vec::new();
                f.read_to_end(&mut buf).map_err(|e| e.to_string())?;
                zip.write_all(&buf).map_err(|e| e.to_string())?;
            }
        }
    }

    zip.finish().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn extract_archive(archive_path: String, dest_dir: String) -> Result<(), String> {
    let lower = archive_path.to_lowercase();
    fs::create_dir_all(&dest_dir).map_err(|e| e.to_string())?;

    if lower.ends_with(".zip") {
        let file = File::open(&archive_path).map_err(|e| e.to_string())?;
        let mut archive = ZipArchive::new(file).map_err(|e| e.to_string())?;
        for i in 0..archive.len() {
            let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
            let Some(enclosed) = entry.enclosed_name() else {
                continue;
            };
            let out_path = Path::new(&dest_dir).join(enclosed);
            if entry.is_dir() {
                fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
            } else {
                if let Some(p) = out_path.parent() {
                    fs::create_dir_all(p).map_err(|e| e.to_string())?;
                }
                let mut out_file = File::create(&out_path).map_err(|e| e.to_string())?;
                std::io::copy(&mut entry, &mut out_file).map_err(|e| e.to_string())?;
            }
        }
        return Ok(());
    }

    // Fallback para .rar / .7z via 7z ou UnRAR instalado no sistema
    let tool = if lower.ends_with(".rar") { "UnRAR" } else { "7z" };
    let status = Command::new(tool)
        .args(["x", "-y", &archive_path, &dest_dir])
        .status()
        .map_err(|e| format!("{} não encontrado no PATH ({})", tool, e))?;
    if !status.success() {
        return Err(format!("Falha ao extrair {} com {}", archive_path, tool));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compress_and_extract_zip_roundtrip() {
        let base = std::env::temp_dir().join("atlascraft_zip_test");
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        let src_file = base.join("hello.txt");
        let zip_file = base.join("out.zip");
        let out_dir = base.join("extracted");
        fs::write(&src_file, b"atlascraft zip test").unwrap();

        compress_to_zip(src_file.to_string_lossy().to_string(), zip_file.to_string_lossy().to_string()).unwrap();
        extract_archive(zip_file.to_string_lossy().to_string(), out_dir.to_string_lossy().to_string()).unwrap();

        let extracted = fs::read_to_string(out_dir.join("hello.txt")).unwrap();
        assert_eq!(extracted, "atlascraft zip test");

        let _ = fs::remove_dir_all(&base);
    }
}
