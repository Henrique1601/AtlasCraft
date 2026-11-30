use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaggedFile {
    pub path: String,
    pub tag: String,
}

fn open_tags_db(db_path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("Erro SQLite tags: {}", e))?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS file_tags (
            path TEXT NOT NULL,
            tag TEXT NOT NULL,
            PRIMARY KEY (path, tag)
        );",
    )
    .map_err(|e| e.to_string())?;
    Ok(conn)
}

fn default_tags_db() -> std::path::PathBuf {
    std::env::temp_dir().join("atlascraft_tags.db")
}

pub fn set_tag_in_db(db_path: &Path, path: &str, tag: &str) -> Result<(), String> {
    let conn = open_tags_db(db_path)?;
    conn.execute(
        "INSERT OR IGNORE INTO file_tags (path, tag) VALUES (?1, ?2)",
        params![path, tag],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn remove_tag_in_db(db_path: &Path, path: &str, tag: &str) -> Result<(), String> {
    let conn = open_tags_db(db_path)?;
    conn.execute(
        "DELETE FROM file_tags WHERE path = ?1 AND tag = ?2",
        params![path, tag],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn list_by_tag_in_db(db_path: &Path, tag: &str) -> Result<Vec<TaggedFile>, String> {
    let conn = open_tags_db(db_path)?;
    let mut stmt = conn
        .prepare("SELECT path, tag FROM file_tags WHERE tag = ?1 ORDER BY path ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![tag], |r| {
            Ok(TaggedFile {
                path: r.get(0)?,
                tag: r.get(1)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.flatten().collect())
}

#[tauri::command]
pub fn set_file_tag(path: String, tag: String) -> Result<(), String> {
    set_tag_in_db(&default_tags_db(), &path, &tag)
}

#[tauri::command]
pub fn remove_file_tag(path: String, tag: String) -> Result<(), String> {
    remove_tag_in_db(&default_tags_db(), &path, &tag)
}

#[tauri::command]
pub fn list_tagged_files(tag: String) -> Result<Vec<TaggedFile>, String> {
    list_by_tag_in_db(&default_tags_db(), &tag)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn tags_crud_works() {
        let dir = std::env::temp_dir().join("atlascraft_tags_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let db = dir.join("tags.db");

        set_tag_in_db(&db, "C:\\a.txt", "Trabalho").unwrap();
        let items = list_by_tag_in_db(&db, "Trabalho").unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].path, "C:\\a.txt");

        remove_tag_in_db(&db, "C:\\a.txt", "Trabalho").unwrap();
        assert!(list_by_tag_in_db(&db, "Trabalho").unwrap().is_empty());

        let _ = fs::remove_dir_all(&dir);
    }
}
