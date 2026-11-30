use notify::{Config, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

pub struct WatcherState(pub Mutex<HashMap<String, RecommendedWatcher>>);

#[tauri::command]
pub fn watch_directory(
    app: AppHandle,
    state: State<'_, WatcherState>,
    pane_id: String,
    path: String,
) -> Result<(), String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    guard.remove(&pane_id);

    let app_handle = app.clone();
    let watched_path = path.clone();
    let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));

    let mut watcher = RecommendedWatcher::new(
        move |res: Result<notify::Event, notify::Error>| {
            if res.is_ok() {
                if let Ok(mut last) = last_emit.lock() {
                    if last.elapsed() >= Duration::from_millis(150) {
                        *last = Instant::now();
                        let _ = app_handle.emit("fs-changed", &watched_path);
                    }
                }
            }
        },
        Config::default(),
    )
    .map_err(|e| format!("Falha ao iniciar watcher: {}", e))?;

    watcher
        .watch(Path::new(&path), RecursiveMode::NonRecursive)
        .map_err(|e| format!("Falha ao observar '{}': {}", path, e))?;

    guard.insert(pane_id, watcher);
    Ok(())
}
