export interface FsEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modifiedMs: number;
  extension: string;
}

export interface DriveInfo {
  name: string;
  path: string;
}

export interface SearchHit {
  name: string;
  path: string;
  isDir: boolean;
}

export interface RcloneItem {
  Name: string;
  Path: string;
  Size: number;
  IsDir: boolean;
}

export interface TabState {
  id: string;
  path: string;
  entries: FsEntry[];
  selectedPath: string | null;
  filter: string;
  loading: boolean;
  error: string | null;
}

export type PaneId = 'left' | 'right';
