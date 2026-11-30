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

export interface QuickAccessItem {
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

export type SortField = 'name' | 'extension' | 'size' | 'modifiedMs';
export type SortDir = 'asc' | 'desc';

export interface TabState {
  id: string;
  path: string;
  entries: FsEntry[];
  selectedPaths: string[];
  lastSelectedPath: string | null;
  filter: string;
  sortField: SortField;
  sortDir: SortDir;
  loading: boolean;
  error: string | null;
}

export type PaneId = 'left' | 'right';
