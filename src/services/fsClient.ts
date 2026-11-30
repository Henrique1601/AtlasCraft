import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { DiskSpaceInfo, DriveInfo, FsEntry, ItemProperties, QuickAccessItem, RcloneItem, SearchHit, TaggedFile } from '../types/fs';

const isTauriRuntime = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const MOCK_ENTRIES: Record<string, FsEntry[]> = {
  'C:\\': [
    { name: 'Program Files', path: 'C:\\Program Files', isDir: true, size: 0, modifiedMs: Date.now() - 86400000, extension: '' },
    { name: 'Users', path: 'C:\\Users', isDir: true, size: 0, modifiedMs: Date.now() - 3600000, extension: '' },
    { name: 'Windows', path: 'C:\\Windows', isDir: true, size: 0, modifiedMs: Date.now() - 172800000, extension: '' },
    { name: 'README.txt', path: 'C:\\README.txt', isDir: false, size: 2048, modifiedMs: Date.now() - 600000, extension: 'txt' },
  ],
  'C:\\Users': [
    { name: 'Documents', path: 'C:\\Users\\Documents', isDir: true, size: 0, modifiedMs: Date.now() - 120000, extension: '' },
    { name: 'Downloads', path: 'C:\\Users\\Downloads', isDir: true, size: 0, modifiedMs: Date.now() - 300000, extension: '' },
    { name: 'notes.md', path: 'C:\\Users\\notes.md', isDir: false, size: 1024, modifiedMs: Date.now() - 50000, extension: 'md' },
  ],
  'C:\\Program Files': [
    { name: 'WindowsApps', path: 'C:\\Program Files\\WindowsApps', isDir: true, size: 0, modifiedMs: Date.now() - 500000, extension: '' },
    { name: 'Common Files', path: 'C:\\Program Files\\Common Files', isDir: true, size: 0, modifiedMs: Date.now() - 900000, extension: '' },
  ],
};

export async function listDrives(): Promise<DriveInfo[]> {
  if (!isTauriRuntime()) {
    return [
      { name: 'Crucial m2', path: 'D:\\', freeBytes: 171 * 1024 ** 3, totalBytes: 1024 * 1024 ** 3 },
      { name: 'C:\\', path: 'C:\\', freeBytes: 376 * 1024 ** 3, totalBytes: 512 * 1024 ** 3 },
    ];
  }
  return invoke<DriveInfo[]>('list_drives');
}

export async function getDiskSpace(path: string): Promise<DiskSpaceInfo> {
  if (!isTauriRuntime()) {
    return { freeBytes: 128 * 1024 ** 3, totalBytes: 512 * 1024 ** 3 };
  }
  return invoke<DiskSpaceInfo>('get_disk_space', { path });
}

export function windowControl(action: 'minimize' | 'maximize' | 'close'): void {
  if (!isTauriRuntime()) return;
  const win = getCurrentWindow();
  if (action === 'minimize') void win.minimize();
  else if (action === 'maximize') void win.toggleMaximize();
  else void win.close();
}

export async function getQuickAccessPaths(): Promise<QuickAccessItem[]> {
  if (!isTauriRuntime()) {
    return [
      { name: 'Downloads', path: 'C:\\Users\\Downloads' },
      { name: 'Documentos', path: 'C:\\Users\\Documents' },
    ];
  }
  return invoke<QuickAccessItem[]>('get_quick_access_paths');
}

export function isCloudPath(path: string): boolean {
  const colonIdx = path.indexOf(':');
  return colonIdx > 1;
}

export async function listDirectory(path: string): Promise<FsEntry[]> {
  if (!isTauriRuntime()) {
    if (path === 'shell:RecycleBinFolder') return [];
    return MOCK_ENTRIES[path] ?? MOCK_ENTRIES['C:\\'];
  }
  if (path === 'shell:RecycleBinFolder') {
    return invoke<FsEntry[]>('list_recycle_bin');
  }
  if (isCloudPath(path)) {
    const items = await listCloudPath(path);
    return items.map((item) => ({
      name: item.Name,
      path: path.endsWith(':') || path.endsWith('/') ? `${path}${item.Name}` : `${path}/${item.Name}`,
      isDir: item.IsDir,
      size: Math.max(0, item.Size),
      modifiedMs: 0,
      extension: item.IsDir ? '' : item.Name.split('.').pop()?.toLowerCase() ?? '',
    }));
  }
  return invoke<FsEntry[]>('list_directory', { path });
}

export async function copyCloudItem(source: string, dest: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('copy_cloud_item', { source, dest });
}

export async function readTextPreview(path: string, maxBytes = 16384): Promise<string> {
  if (!isTauriRuntime()) {
    return `Preview indisponível no modo navegador para: ${path}`;
  }
  return invoke<string>('read_text_preview', { path, maxBytes });
}

export async function readImagePreview(path: string, maxBytes = 4 * 1024 * 1024): Promise<string> {
  if (!isTauriRuntime()) return '';
  return invoke<string>('read_image_preview', { path, maxBytes });
}

export function getMediaAssetUrl(path: string): string {
  if (!isTauriRuntime()) return '';
  return convertFileSrc(path);
}

export async function getItemProperties(path: string): Promise<ItemProperties> {
  if (!isTauriRuntime()) {
    return {
      name: path.split('\\').pop() || path,
      path,
      isDir: !path.includes('.'),
      totalBytes: 2048,
      fileCount: 1,
      modifiedMs: Date.now(),
      readonly: false,
      sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    };
  }
  return invoke<ItemProperties>('get_item_properties', { path });
}

export async function setFileTag(path: string, tag: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('set_file_tag', { path, tag });
}

export async function removeFileTag(path: string, tag: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('remove_file_tag', { path, tag });
}

export async function listTaggedFiles(tag: string): Promise<TaggedFile[]> {
  if (!isTauriRuntime()) return [];
  return invoke<TaggedFile[]>('list_tagged_files', { tag });
}

export async function createDirectory(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('create_directory', { path });
}

export interface TransferProgress {
  currentFile: string;
  doneFiles: number;
  totalFiles: number;
}

export async function copyItem(from: string, to: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('copy_item', { from, to });
}

export async function copyItemAsync(from: string, to: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('copy_item_async', { from, to });
}

export async function cancelTransfer(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('cancel_transfer');
}

export async function onTransferProgress(cb: (p: TransferProgress) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  return listen<TransferProgress>('transfer-progress', (event) => cb(event.payload));
}

export async function moveItem(from: string, to: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('move_item', { from, to });
}

export async function renameItem(from: string, to: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('rename_item', { from, to });
}

export async function deleteItem(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('delete_item', { path });
}

export async function watchDirectory(paneId: string, path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('watch_directory', { paneId, path });
}

export async function onFsChanged(cb: (watchedPath: string) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  return listen<string>('fs-changed', (event) => cb(event.payload));
}

export async function indexDirectory(root: string): Promise<number> {
  if (!isTauriRuntime()) return 4;
  return invoke<number>('index_directory', { root });
}

export async function searchIndexed(query: string): Promise<SearchHit[]> {
  if (!isTauriRuntime()) {
    const all = Object.values(MOCK_ENTRIES).flat();
    return all
      .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
      .map((e) => ({ name: e.name, path: e.path, isDir: e.isDir }));
  }
  return invoke<SearchHit[]>('search_indexed', { query });
}

export async function compressToZip(sourcePath: string, destZip: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('compress_to_zip', { sourcePath, destZip });
}

export async function extractArchive(archivePath: string, destDir: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('extract_archive', { archivePath, destDir });
}

export async function listCloudRemotes(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  return invoke<string[]>('list_cloud_remotes');
}

export async function listCloudPath(remotePath: string): Promise<RcloneItem[]> {
  if (!isTauriRuntime()) return [];
  return invoke<RcloneItem[]>('list_cloud_path', { remotePath });
}

export async function openInTerminal(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('open_in_terminal', { path });
}

export async function openWithDefaultApp(path: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke('open_with_default_app', { path });
}

export async function registerWinEAutostart(enabled: boolean): Promise<string> {
  if (!isTauriRuntime()) return 'Disponível apenas no app desktop';
  return invoke<string>('register_win_e_autostart', { enabled });
}

export async function showNativeContextMenu(path: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  await invoke('show_native_context_menu', { path });
  return true;
}
