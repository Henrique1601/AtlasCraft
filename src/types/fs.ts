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
  freeBytes: number;
  totalBytes: number;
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
export type ViewMode = 'list' | 'grid';

export interface DiskSpaceInfo {
  freeBytes: number;
  totalBytes: number;
}

export interface ItemProperties {
  name: string;
  path: string;
  isDir: boolean;
  totalBytes: number;
  fileCount: number;
  modifiedMs: number;
  readonly: boolean;
  sha256: string | null;
}

export interface TaggedFile {
  path: string;
  tag: string;
}

export type AccentColor = 'blue' | 'emerald' | 'amber' | 'violet';
export type DensityMode = 'comfortable' | 'compact';

export interface AppSettings {
  accent: AccentColor;
  density: DensityMode;
  autoIndex: boolean;
}

export interface TabState {
  id: string;
  path: string;
  history: string[];
  historyIndex: number;
  viewMode: ViewMode;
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
