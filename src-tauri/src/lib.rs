mod archive;
mod cloud;
mod fs_ops;
mod search;
mod tags;
mod watcher;
mod win_shell;

use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(watcher::WatcherState(Mutex::new(HashMap::new())))
        .manage(fs_ops::TransferCancelState(Arc::new(AtomicBool::new(false))))
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "Abrir AtlasCraft", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _tray = tray_builder.build(app)?;

            if std::env::args().any(|a| a == "--win-e-helper") {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.hide();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            fs_ops::list_drives,
            fs_ops::list_recycle_bin,
            fs_ops::get_disk_space,
            fs_ops::get_quick_access_paths,
            fs_ops::list_directory,
            fs_ops::get_item_properties,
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
            tags::set_file_tag,
            tags::remove_file_tag,
            tags::list_tagged_files,
            archive::compress_to_zip,
            archive::extract_archive,
            cloud::list_cloud_remotes,
            cloud::list_cloud_path,
            cloud::copy_cloud_item,
            watcher::watch_directory,
            win_shell::open_in_terminal,
            win_shell::open_with_default_app,
            win_shell::register_win_e_autostart,
            win_shell::show_native_context_menu
        ])
        .run(tauri::generate_context!())
        .expect("error while running AtlasCraft");
}
