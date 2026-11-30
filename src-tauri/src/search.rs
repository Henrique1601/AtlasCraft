use rusqlite::{params, Connection};
use serde::Serialize;
use std::path::Path;
use walkdir::WalkDir;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
}

fn open_index_db(db_path: &Path) -> Result<Connection, String> {
    let conn = Connection::open(db_path).map_err(|e| format!("Erro SQLite: {}", e))?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS files (
            path TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            is_dir INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_files_name ON files(name);",
    )
    .map_err(|e| format!("Erro ao criar schema: {}", e))?;
    Ok(conn)
}

pub fn index_root_to_db(root: &str, db_path: &Path, max_entries: usize) -> Result<usize, String> {
    let mut conn = open_index_db(db_path)?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM files WHERE path LIKE ?1", params![format!("{}%", root)])
        .map_err(|e| e.to_string())?;

    let mut count = 0usize;
    {
        let mut stmt = tx
            .prepare("INSERT OR REPLACE INTO files (path, name, is_dir) VALUES (?1, ?2, ?3)")
            .map_err(|e| e.to_string())?;

        for entry in WalkDir::new(root).max_depth(8).into_iter().flatten() {
            if count >= max_entries {
                break;
            }
            let p = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            let is_dir = if entry.file_type().is_dir() { 1 } else { 0 };
            stmt.execute(params![p.to_string_lossy().to_string(), name, is_dir])
                .map_err(|e| e.to_string())?;
            count += 1;
        }
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(count)
}

pub fn query_index_db(db_path: &Path, query: &str, limit: usize) -> Result<Vec<SearchHit>, String> {
    let conn = open_index_db(db_path)?;
    let pattern = format!("%{}%", query.trim());
    let mut stmt = conn
        .prepare("SELECT name, path, is_dir FROM files WHERE name LIKE ?1 ORDER BY is_dir DESC, name ASC LIMIT ?2")
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![pattern, limit as i64], |row| {
            Ok(SearchHit {
                name: row.get(0)?,
                path: row.get(1)?,
                is_dir: row.get::<_, i64>(2)? != 0,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut hits = Vec::new();
    for r in rows.flatten() {
        hits.push(r);
    }
    Ok(hits)
}

fn default_db_path() -> std::path::PathBuf {
    std::env::temp_dir().join("atlascraft_index.db")
}

#[tauri::command]
pub fn index_directory(root: String) -> Result<usize, String> {
    index_root_to_db(&root, &default_db_path(), 50_000)
}

#[tauri::command]
pub fn search_indexed(query: String) -> Result<Vec<SearchHit>, String> {
    query_index_db(&default_db_path(), &query, 100)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn index_and_search_finds_matching_files() {
        let dir = std::env::temp_dir().join("atlascraft_search_test");
        let db = dir.join("test.db");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("docs")).unwrap();
        fs::write(dir.join("docs/report_2026.txt"), b"ok").unwrap();

        let count = index_root_to_db(dir.to_str().unwrap(), &db, 100).unwrap();
        assert!(count >= 2);

        let hits = query_index_db(&db, "report_2026", 10).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].name, "report_2026.txt");

        let _ = fs::remove_dir_all(&dir);
    }
}
