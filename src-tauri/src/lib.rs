mod archive;
mod cloud;
mod fs_ops;
mod search;
mod watcher;
mod win_shell;

use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(watcher::WatcherState(Mutex::new(HashMap::new())))
        .manage(fs_ops::TransferCancelState(Arc::new(AtomicBool::new(false))))
        .invoke_handler(tauri::generate_handler![
            fs_ops::list_drives,
            fs_ops::get_quick_access_paths,
            fs_ops::list_directory,
            fs_ops::read_text_preview,
            fs_ops::read_image_preview,
            fs_ops::create_directory,
            fs_ops::rename_item,
            fs_ops::copy_item,
            fs_ops::copy_item_async,
            fs_ops::cancel_transfer,
            fs_ops::move_item,
            fs_ops::delete_item,
            search::index_directory,
            search::search_indexed,
            archive::compress_to_zip,
            archive::extract_archive,
            cloud::list_cloud_remotes,
            cloud::list_cloud_path,
            cloud::copy_cloud_item,
            watcher::watch_directory,
            win_shell::open_in_terminal,
            win_shell::open_with_default_app,
            win_shell::register_win_e_autostart
        ])
        .run(tauri::generate_context!())
        .expect("error while running AtlasCraft");
}
