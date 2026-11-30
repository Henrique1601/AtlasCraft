import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Columns2,
  Command,
  Copy,
  Edit3,
  File,
  Folder,
  FolderPlus,
  GitCompare,
  Info,
  LayoutGrid,
  List,
  Minus,
  PanelLeftOpen,
  Plus,
  Search,
  Square,
  Star,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { FilePane } from './components/FilePane';
import { PreviewPanel } from './components/PreviewPanel';
import { Sidebar } from './components/Sidebar';
import {
  cancelTransfer,
  compressToZip,
  copyCloudItem,
  copyItemAsync,
  createDirectory,
  deleteItem,
  extractArchive,
  getItemProperties,
  getQuickAccessPaths,
  indexDirectory,
  isCloudPath,
  listCloudRemotes,
  listDirectory,
  listDrives,
  listTaggedFiles,
  moveItem,
  onFsChanged,
  onTransferProgress,
  openInTerminal,
  openWithDefaultApp,
  readImagePreview,
  readTextPreview,
  registerWinEAutostart,
  renameItem,
  searchIndexed,
  setFileTag,
  showNativeContextMenu,
  watchDirectory,
  windowControl,
  type TransferProgress,
} from './services/fsClient';
import type {
  AccentColor,
  AppSettings,
  DensityMode,
  DriveInfo,
  FsEntry,
  ItemProperties,
  PaneId,
  QuickAccessItem,
  SearchHit,
  SortField,
  TabState,
} from './types/fs';
import { formatBytes, formatDate, getParentWinPath, joinWinPath } from './utils/format';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg']);

type DialogState =
  | { kind: 'new-folder'; value: string }
  | { kind: 'rename'; entry: FsEntry; value: string }
  | { kind: 'bulk-rename'; entries: FsEntry[]; prefix: string }
  | { kind: 'delete'; entries: FsEntry[] }
  | { kind: 'properties'; props: ItemProperties }
  | { kind: 'settings' }
  | { kind: 'about' }
  | null;

type ToastState = { message: string; isError?: boolean } | null;
type ContextMenuState = { x: number; y: number; entry: FsEntry } | null;
type UndoAction = { kind: 'rename' | 'move'; from: string; to: string };
type ClipboardState = { mode: 'copy' | 'cut'; entries: FsEntry[] } | null;

const DEFAULT_SETTINGS: AppSettings = { accent: 'blue', density: 'comfortable', autoIndex: true };

function profileKey(profile: string, key: string): string {
  return `atlascraft:profile:${profile}:${key}`;
}

function loadProfileFavorites(profile: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(profileKey(profile, 'favorites')) || '[]') as string[];
  } catch {
    return [];
  }
}

function loadProfileSettings(profile: string): AppSettings {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(profileKey(profile, 'settings')) || '{}') as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function createTab(path = 'C:\\'): TabState {
  return {
    id: crypto.randomUUID(),
    path,
    history: [path],
    historyIndex: 0,
    viewMode: 'list',
    entries: [],
    selectedPaths: [],
    lastSelectedPath: null,
    filter: '',
    sortField: 'name',
    sortDir: 'asc',
    loading: true,
    error: null,
  };
}

export function App() {
  const [profileName, setProfileName] = useState<string>(() => localStorage.getItem('atlascraft:profile') || 'Hbs');
  const [profiles, setProfiles] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('atlascraft:profiles') || '["Hbs","Trabalho","Pessoal"]') as string[];
    } catch {
      return ['Hbs', 'Trabalho', 'Pessoal'];
    }
  });
  const [settings, setSettings] = useState<AppSettings>(() => loadProfileSettings(localStorage.getItem('atlascraft:profile') || 'Hbs'));
  const [favorites, setFavorites] = useState<string[]>(() => loadProfileFavorites(localStorage.getItem('atlascraft:profile') || 'Hbs'));
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [quickAccess, setQuickAccess] = useState<QuickAccessItem[]>([]);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => Number(localStorage.getItem('atlascraft:sidebarWidth')) || 230);
  const [showSidebar, setShowSidebar] = useState(true);
  const [dualPane, setDualPane] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [activePane, setActivePane] = useState<PaneId>('left');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [previewText, setPreviewText] = useState('');
  const [previewImage, setPreviewImage] = useState('');
  const [toast, setToast] = useState<ToastState>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [cloudRemotes, setCloudRemotes] = useState<string[]>([]);
  const [winEEnabled, setWinEEnabled] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [transfer, setTransfer] = useState<TransferProgress | null>(null);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  const [dropzoneItems, setDropzoneItems] = useState<string[]>([]);
  const [clipboard, setClipboard] = useState<ClipboardState>(null);

  const [panes, setPanes] = useState<Record<PaneId, { tabs: TabState[]; activeTabId: string }>>(() => {
    const p = localStorage.getItem('atlascraft:profile') || 'Hbs';
    const savedLeft = localStorage.getItem(profileKey(p, 'leftPath')) || 'C:\\';
    const savedRight = localStorage.getItem(profileKey(p, 'rightPath')) || 'C:\\Users';
    const leftTab = createTab(savedLeft);
    const rightTab = createTab(savedRight);
    return {
      left: { tabs: [leftTab], activeTabId: leftTab.id },
      right: { tabs: [rightTab], activeTabId: rightTab.id },
    };
  });

  const notify = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadTabPath = useCallback(async (paneId: PaneId, tabId: string, targetPath: string, recordHistory = true) => {
    setActiveTag(null);
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        ...prev[paneId],
        tabs: prev[paneId].tabs.map((t) => {
          if (t.id !== tabId) return t;
          if (!recordHistory || t.path === targetPath) return { ...t, path: targetPath, loading: true, error: null };
          const nextHistory = [...t.history.slice(0, t.historyIndex + 1), targetPath];
          return { ...t, path: targetPath, history: nextHistory, historyIndex: nextHistory.length - 1, loading: true, error: null };
        }),
      },
    }));

    try {
      const entries = await listDirectory(targetPath);
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) =>
            t.id === tabId ? { ...t, entries, loading: false, selectedPaths: [], lastSelectedPath: entries[0]?.path ?? null } : t
          ),
        },
      }));
    } catch (err) {
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) => (t.id === tabId ? { ...t, loading: false, error: String(err) } : t)),
        },
      }));
    }
  }, []);

  useEffect(() => {
    listDrives().then(setDrives).catch(() => setDrives([]));
    getQuickAccessPaths()
      .then((qa) => {
        setQuickAccess(qa);
        if (settings.autoIndex) {
          qa.filter((i) => i.name === 'Downloads' || i.name === 'Documentos').forEach((i) => {
            void indexDirectory(i.path).catch(() => {});
          });
        }
      })
      .catch(() => setQuickAccess([]));
    listCloudRemotes().then(setCloudRemotes).catch(() => setCloudRemotes([]));
    const leftTab = panes.left.tabs[0];
    const rightTab = panes.right.tabs[0];
    void loadTabPath('left', leftTab.id, leftTab.path, false);
    void loadTabPath('right', rightTab.id, rightTab.path, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentPane = panes[activePane];
  const currentTab = currentPane.tabs.find((t) => t.id === currentPane.activeTabId) ?? currentPane.tabs[0];
  const otherPaneId: PaneId = activePane === 'left' ? 'right' : 'left';
  const otherTab =
    panes[otherPaneId].tabs.find((t) => t.id === panes[otherPaneId].activeTabId) ?? panes[otherPaneId].tabs[0];

  const selectedEntries = currentTab.entries.filter((e) => currentTab.selectedPaths.includes(e.path));
  const selectedTotalBytes = selectedEntries.reduce((acc, e) => acc + (e.isDir ? 0 : e.size), 0);
  const primaryEntry =
    currentTab.entries.find((e) => e.path === currentTab.lastSelectedPath) ?? selectedEntries[0] ?? null;

  const folderCount = currentTab.entries.filter((e) => e.isDir).length;
  const fileCount = currentTab.entries.length - folderCount;

  const diffMaps = useMemo(() => {
    if (!dualPane || !compareMode) return { left: new Set<string>(), right: new Set<string>() };
    const leftTab = panes.left.tabs.find((t) => t.id === panes.left.activeTabId) ?? panes.left.tabs[0];
    const rightTab = panes.right.tabs.find((t) => t.id === panes.right.activeTabId) ?? panes.right.tabs[0];
    const rightMap = new Map(rightTab.entries.map((e) => [e.name, e.size]));
    const leftMap = new Map(leftTab.entries.map((e) => [e.name, e.size]));
    return {
      left: new Set(leftTab.entries.filter((e) => !rightMap.has(e.name) || rightMap.get(e.name) !== e.size).map((e) => e.path)),
      right: new Set(rightTab.entries.filter((e) => !leftMap.has(e.name) || leftMap.get(e.name) !== e.size).map((e) => e.path)),
    };
  }, [compareMode, dualPane, panes]);

  const refreshActive = useCallback(
    () => loadTabPath(activePane, currentTab.id, currentTab.path, false),
    [activePane, currentTab.id, currentTab.path, loadTabPath]
  );

  useEffect(() => {
    const leftPath = panes.left.tabs.find((t) => t.id === panes.left.activeTabId)?.path ?? 'C:\\';
    const rightPath = panes.right.tabs.find((t) => t.id === panes.right.activeTabId)?.path ?? 'C:\\Users';
    localStorage.setItem(profileKey(profileName, 'leftPath'), leftPath);
    localStorage.setItem(profileKey(profileName, 'rightPath'), rightPath);
    if (!isCloudPath(leftPath)) void watchDirectory('left', leftPath).catch(() => {});
    if (dualPane && !isCloudPath(rightPath)) void watchDirectory('right', rightPath).catch(() => {});

    let unlistenFs: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;
    void onFsChanged((watched) => {
      (['left', 'right'] as PaneId[]).forEach((pid) => {
        const t = panes[pid].tabs.find((tab) => tab.id === panes[pid].activeTabId);
        if (t && t.path === watched) void loadTabPath(pid, t.id, t.path, false);
      });
    }).then((fn) => {
      unlistenFs = fn;
    });
    void onTransferProgress((p) => {
      setTransfer(p.doneFiles >= p.totalFiles ? null : p);
    }).then((fn) => {
      unlistenProgress = fn;
    });
    return () => {
      if (unlistenFs) unlistenFs();
      if (unlistenProgress) unlistenProgress();
    };
  }, [dualPane, loadTabPath, panes, profileName]);

  useEffect(() => {
    if (!showPreview || !primaryEntry || primaryEntry.isDir) {
      setPreviewText('');
      setPreviewImage('');
      return;
    }
    if (IMAGE_EXTENSIONS.has(primaryEntry.extension)) {
      setPreviewText('');
      readImagePreview(primaryEntry.path).then(setPreviewImage).catch(() => setPreviewImage(''));
    } else {
      setPreviewImage('');
      readTextPreview(primaryEntry.path).then(setPreviewText).catch(() => setPreviewText(''));
    }
  }, [showPreview, primaryEntry]);

  const handleOpenProperties = useCallback(
    async (entry: FsEntry) => {
      try {
        const props = await getItemProperties(entry.path);
        setDialog({ kind: 'properties', props });
      } catch (err) {
        notify(String(err), true);
      }
    },
    [notify]
  );

  const handlePasteClipboard = useCallback(async () => {
    if (!clipboard || clipboard.entries.length === 0) return;
    try {
      for (const entry of clipboard.entries) {
        const dest = joinWinPath(currentTab.path, entry.name);
        if (clipboard.mode === 'cut') await moveItem(entry.path, dest);
        else await copyItemAsync(entry.path, dest);
      }
      notify(`${clipboard.entries.length} item(ns) colado(s)`);
      if (clipboard.mode === 'cut') setClipboard(null);
      await refreshActive();
    } catch (err) {
      notify(String(err), true);
    }
  }, [clipboard, currentTab.path, notify, refreshActive]);

  const handleCopyToOtherPane = useCallback(async () => {
    if (selectedEntries.length === 0) return;
    try {
      for (const entry of selectedEntries) {
        if (isCloudPath(entry.path) || isCloudPath(otherTab.path)) await copyCloudItem(entry.path, otherTab.path);
        else await copyItemAsync(entry.path, joinWinPath(otherTab.path, entry.name));
      }
      setTransfer(null);
      notify(`${selectedEntries.length} item(ns) copiado(s)`);
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path, false);
    } catch (err) {
      setTransfer(null);
      notify(String(err), true);
    }
  }, [loadTabPath, notify, otherPaneId, otherTab.id, otherTab.path, selectedEntries]);

  const handleMoveToOtherPane = useCallback(async () => {
    if (selectedEntries.length === 0) return;
    try {
      const recorded: UndoAction[] = [];
      for (const entry of selectedEntries) {
        const dest = joinWinPath(otherTab.path, entry.name);
        await moveItem(entry.path, dest);
        recorded.push({ kind: 'move', from: entry.path, to: dest });
      }
      setUndoStack((prev) => [...prev, ...recorded]);
      notify(`${selectedEntries.length} item(ns) movido(s)`);
      await refreshActive();
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path, false);
    } catch (err) {
      notify(String(err), true);
    }
  }, [loadTabPath, notify, otherPaneId, otherTab.id, otherTab.path, refreshActive, selectedEntries]);

  const handleUndo = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    try {
      if (last.kind === 'rename') await renameItem(last.to, last.from);
      else await moveItem(last.to, last.from);
      setUndoStack((prev) => prev.slice(0, -1));
      notify(`Desfeito (${last.kind})`);
      await refreshActive();
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path, false);
    } catch (err) {
      notify(String(err), true);
    }
  }, [loadTabPath, notify, otherPaneId, otherTab.id, otherTab.path, refreshActive, undoStack]);

  const navigateUp = useCallback(
    (paneId: PaneId, tab: TabState) => {
      const parent = getParentWinPath(tab.path);
      if (parent) void loadTabPath(paneId, tab.id, parent);
    },
    [loadTabPath]
  );

  const navigateHistory = useCallback(
    (paneId: PaneId, tab: TabState, delta: -1 | 1) => {
      const nextIdx = tab.historyIndex + delta;
      if (nextIdx < 0 || nextIdx >= tab.history.length) return;
      const target = tab.history[nextIdx];
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) => (t.id === tab.id ? { ...t, historyIndex: nextIdx } : t)),
        },
      }));
      void loadTabPath(paneId, tab.id, target, false);
    },
    [loadTabPath]
  );

  const addTab = useCallback(
    (paneId: PaneId) => {
      const newTab = createTab('C:\\');
      setPanes((prev) => ({
        ...prev,
        [paneId]: { tabs: [...prev[paneId].tabs, newTab], activeTabId: newTab.id },
      }));
      void loadTabPath(paneId, newTab.id, newTab.path, false);
    },
    [loadTabPath]
  );

  const closeTab = useCallback((paneId: PaneId, tabId: string) => {
    setPanes((prev) => {
      const remaining = prev[paneId].tabs.filter((t) => t.id !== tabId);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev[paneId].activeTabId === tabId ? remaining[remaining.length - 1].id : prev[paneId].activeTabId;
      return { ...prev, [paneId]: { tabs: remaining, activeTabId: nextActive } };
    });
  }, []);

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setShowSidebar((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowPalette((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        setShowSearchModal((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setShowPreview((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setDialog({ kind: 'settings' });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setEditingAddress(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        addTab(activePane);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        closeTab(activePane, currentTab.id);
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateHistory(activePane, currentTab, -1);
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        navigateHistory(activePane, currentTab, 1);
        return;
      }
      if (e.altKey && e.key === 'Enter' && primaryEntry) {
        e.preventDefault();
        void handleOpenProperties(primaryEntry);
        return;
      }
      if (dialog || showSearchModal || showPalette) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Tab' && dualPane) {
        e.preventDefault();
        setActivePane(otherPaneId);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedEntries.length > 0) {
        e.preventDefault();
        setClipboard({ mode: 'copy', entries: selectedEntries });
        notify(`${selectedEntries.length} item(ns) copiado(s) para área interna`);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && selectedEntries.length > 0) {
        e.preventDefault();
        setClipboard({ mode: 'cut', entries: selectedEntries });
        notify(`${selectedEntries.length} item(ns) recortado(s)`);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        void handlePasteClipboard();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        void handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setPanes((prev) => ({
          ...prev,
          [activePane]: {
            ...prev[activePane],
            tabs: prev[activePane].tabs.map((t) =>
              t.id === currentTab.id ? { ...t, selectedPaths: t.entries.map((item) => item.path) } : t
            ),
          },
        }));
        return;
      }

      const filtered = currentTab.entries.filter((item) =>
        item.name.toLowerCase().includes(currentTab.filter.trim().toLowerCase())
      );
      const currentIdx = filtered.findIndex((item) => item.path === currentTab.lastSelectedPath);

      if (e.key === 'ArrowDown' && filtered.length > 0) {
        e.preventDefault();
        const next = filtered[Math.min(currentIdx + 1, filtered.length - 1)];
        setPanes((prev) => ({
          ...prev,
          [activePane]: {
            ...prev[activePane],
            tabs: prev[activePane].tabs.map((t) =>
              t.id === currentTab.id ? { ...t, selectedPaths: [next.path], lastSelectedPath: next.path } : t
            ),
          },
        }));
      } else if (e.key === 'ArrowUp' && filtered.length > 0) {
        e.preventDefault();
        const prevItem = filtered[Math.max(currentIdx - 1, 0)];
        setPanes((prev) => ({
          ...prev,
          [activePane]: {
            ...prev[activePane],
            tabs: prev[activePane].tabs.map((t) =>
              t.id === currentTab.id ? { ...t, selectedPaths: [prevItem.path], lastSelectedPath: prevItem.path } : t
            ),
          },
        }));
      } else if (e.key === 'Enter' && primaryEntry) {
        if (primaryEntry.isDir) void loadTabPath(activePane, currentTab.id, primaryEntry.path);
        else void openWithDefaultApp(primaryEntry.path);
      } else if (e.key === 'Backspace') {
        navigateUp(activePane, currentTab);
      } else if (e.key === 'F2' && selectedEntries.length > 1) {
        setDialog({ kind: 'bulk-rename', entries: selectedEntries, prefix: 'item_' });
      } else if (e.key === 'F2' && primaryEntry) {
        setDialog({ kind: 'rename', entry: primaryEntry, value: primaryEntry.name });
      } else if (e.key === 'F5') {
        e.preventDefault();
        void handleCopyToOtherPane();
      } else if (e.key === 'F6') {
        e.preventDefault();
        void handleMoveToOtherPane();
      } else if (e.key === 'Delete' && selectedEntries.length > 0) {
        setDialog({ kind: 'delete', entries: selectedEntries });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePane,
    addTab,
    closeTab,
    currentTab,
    dialog,
    dualPane,
    handleCopyToOtherPane,
    handleMoveToOtherPane,
    handleOpenProperties,
    handlePasteClipboard,
    handleUndo,
    loadTabPath,
    navigateHistory,
    navigateUp,
    notify,
    otherPaneId,
    primaryEntry,
    selectedEntries,
    showPalette,
    showSearchModal,
  ]);

  const handleArchiveAction = useCallback(async () => {
    if (!primaryEntry) return;
    try {
      const lower = primaryEntry.name.toLowerCase();
      if (lower.endsWith('.zip') || lower.endsWith('.rar') || lower.endsWith('.7z')) {
        const dest = joinWinPath(currentTab.path, primaryEntry.name.replace(/\.[^.]+$/, ''));
        await extractArchive(primaryEntry.path, dest);
        notify(`Extraído em ${dest}`);
      } else {
        const destZip = `${primaryEntry.path}.zip`;
        await compressToZip(primaryEntry.path, destZip);
        notify(`Compactado: ${destZip}`);
      }
      await refreshActive();
    } catch (err) {
      notify(String(err), true);
    }
  }, [currentTab.path, notify, primaryEntry, refreshActive]);

  const handleDialogConfirm = async () => {
    if (!dialog) return;
    try {
      if (dialog.kind === 'new-folder' && dialog.value.trim()) {
        await createDirectory(joinWinPath(currentTab.path, dialog.value.trim()));
        notify(`Pasta criada: ${dialog.value.trim()}`);
      } else if (dialog.kind === 'rename' && dialog.value.trim()) {
        const parent = getParentWinPath(dialog.entry.path) ?? currentTab.path;
        const dest = joinWinPath(parent, dialog.value.trim());
        await renameItem(dialog.entry.path, dest);
        setUndoStack((prev) => [...prev, { kind: 'rename', from: dialog.entry.path, to: dest }]);
        notify(`Renomeado para ${dialog.value.trim()}`);
      } else if (dialog.kind === 'bulk-rename' && dialog.prefix.trim()) {
        for (let i = 0; i < dialog.entries.length; i++) {
          const entry = dialog.entries[i];
          const parent = getParentWinPath(entry.path) ?? currentTab.path;
          const ext = entry.extension ? `.${entry.extension}` : '';
          await renameItem(entry.path, joinWinPath(parent, `${dialog.prefix.trim()}${i + 1}${ext}`));
        }
        notify(`${dialog.entries.length} itens renomeados em lote`);
      } else if (dialog.kind === 'delete') {
        for (const entry of dialog.entries) await deleteItem(entry.path);
        notify(`${dialog.entries.length} item(ns) enviado(s) para Lixeira`);
      }
      setDialog(null);
      await refreshActive();
    } catch (err) {
      notify(String(err), true);
    }
  };

  const switchProfile = (nextProfile: string) => {
    setProfileName(nextProfile);
    localStorage.setItem('atlascraft:profile', nextProfile);
    setFavorites(loadProfileFavorites(nextProfile));
    setSettings(loadProfileSettings(nextProfile));
    const pLeft = localStorage.getItem(profileKey(nextProfile, 'leftPath')) || 'C:\\';
    void loadTabPath(activePane, currentTab.id, pLeft, false);
    notify(`Perfil ativo: ${nextProfile}`);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(profileKey(profileName, 'settings'), JSON.stringify(next));
      return next;
    });
  };

  const toggleFavorite = (path: string) => {
    setFavorites((prev) => {
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
      localStorage.setItem(profileKey(profileName, 'favorites'), JSON.stringify(next));
      return next;
    });
  };

  const handleSelectEntry = (paneId: PaneId, tabId: string, entry: FsEntry, multi: boolean, range: boolean) => {
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        ...prev[paneId],
        tabs: prev[paneId].tabs.map((t) => {
          if (t.id !== tabId) return t;
          if (range && t.lastSelectedPath) {
            const paths = t.entries.map((e) => e.path);
            const a = paths.indexOf(t.lastSelectedPath);
            const b = paths.indexOf(entry.path);
            if (a !== -1 && b !== -1) {
              const [start, end] = a < b ? [a, b] : [b, a];
              return { ...t, selectedPaths: paths.slice(start, end + 1), lastSelectedPath: entry.path };
            }
          }
          if (multi) {
            const exists = t.selectedPaths.includes(entry.path);
            const next = exists ? t.selectedPaths.filter((p) => p !== entry.path) : [...t.selectedPaths, entry.path];
            return { ...t, selectedPaths: next, lastSelectedPath: entry.path };
          }
          return { ...t, selectedPaths: [entry.path], lastSelectedPath: entry.path };
        }),
      },
    }));
  };

  const handleSortChange = (paneId: PaneId, tabId: string, field: SortField) => {
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        ...prev[paneId],
        tabs: prev[paneId].tabs.map((t) =>
          t.id === tabId ? { ...t, sortField: field, sortDir: t.sortField === field && t.sortDir === 'asc' ? 'desc' : 'asc' } : t
        ),
      },
    }));
  };

  const toggleViewMode = (paneId: PaneId, tabId: string) => {
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        ...prev[paneId],
        tabs: prev[paneId].tabs.map((t) => (t.id === tabId ? { ...t, viewMode: t.viewMode === 'list' ? 'grid' : 'list' } : t)),
      },
    }));
  };

  const paletteCommands: PaletteCommand[] = useMemo(
    () => [
      { id: 'new-folder', label: 'Nova Pasta', run: () => setDialog({ kind: 'new-folder', value: '' }) },
      { id: 'search', label: "Abrir Barra 'Ir para' / Busca", shortcut: 'Ctrl+K', run: () => setShowSearchModal(true) },
      { id: 'sidebar', label: 'Recolher / Expandir Sidebar', shortcut: 'Ctrl+Alt+B', run: () => setShowSidebar((v) => !v) },
      { id: 'dual', label: 'Alternar Painel Duplo', run: () => setDualPane((v) => !v) },
      { id: 'compare', label: 'Comparar Pastas (Diff)', run: () => setCompareMode((v) => !v) },
      { id: 'preview', label: 'Alternar Inspetor / Visualizador', shortcut: 'Ctrl+I', run: () => setShowPreview((v) => !v) },
      { id: 'view', label: 'Alternar Lista / Grade', run: () => toggleViewMode(activePane, currentTab.id) },
      { id: 'copy', label: 'Copiar para Outro Painel', shortcut: 'F5', run: () => void handleCopyToOtherPane() },
      { id: 'move', label: 'Mover para Outro Painel', shortcut: 'F6', run: () => void handleMoveToOtherPane() },
      { id: 'zip', label: 'Compactar / Extrair', run: () => void handleArchiveAction() },
      { id: 'term', label: 'Abrir Terminal na Pasta Atual', run: () => void openInTerminal(currentTab.path) },
      { id: 'settings', label: 'Configurações', shortcut: 'Ctrl+,', run: () => setDialog({ kind: 'settings' }) },
      { id: 'undo', label: 'Desfazer Última Ação', shortcut: 'Ctrl+Z', run: () => void handleUndo() },
    ],
    [activePane, currentTab.id, currentTab.path, handleArchiveAction, handleCopyToOtherPane, handleMoveToOtherPane, handleUndo]
  );

  return (
    <div className="atlascraft-root" data-accent={settings.accent} data-density={settings.density}>
      {showSidebar && (
        <Sidebar
          width={sidebarWidth}
          onResizeWidth={(w) => {
            setSidebarWidth(w);
            localStorage.setItem('atlascraft:sidebarWidth', String(w));
          }}
          profileName={profileName}
          profiles={profiles}
          onSwitchProfile={switchProfile}
          onCreateProfile={(name) => {
            const next = [...profiles, name];
            setProfiles(next);
            localStorage.setItem('atlascraft:profiles', JSON.stringify(next));
            switchProfile(name);
          }}
          onDuplicateProfile={() => {
            const copyName = `${profileName} (Cópia)`;
            const next = [...profiles, copyName];
            setProfiles(next);
            localStorage.setItem('atlascraft:profiles', JSON.stringify(next));
            localStorage.setItem(profileKey(copyName, 'favorites'), JSON.stringify(favorites));
            localStorage.setItem(profileKey(copyName, 'settings'), JSON.stringify(settings));
            switchProfile(copyName);
          }}
          onRenameProfile={(newName) => {
            const next = profiles.map((p) => (p === profileName ? newName : p));
            setProfiles(next);
            localStorage.setItem('atlascraft:profiles', JSON.stringify(next));
            localStorage.setItem(profileKey(newName, 'favorites'), JSON.stringify(favorites));
            localStorage.setItem(profileKey(newName, 'settings'), JSON.stringify(settings));
            switchProfile(newName);
          }}
          activePath={currentTab.path}
          activeTag={activeTag}
          onSelectTag={async (tag) => {
            setActiveTag(tag);
            const items = await listTaggedFiles(tag);
            const mapped: FsEntry[] = items.map((item) => ({
              name: item.path.split('\\').pop() || item.path,
              path: item.path,
              isDir: !item.path.includes('.'),
              size: 0,
              modifiedMs: 0,
              extension: item.path.split('.').pop()?.toLowerCase() ?? '',
            }));
            setPanes((prev) => ({
              ...prev,
              [activePane]: {
                ...prev[activePane],
                tabs: prev[activePane].tabs.map((t) =>
                  t.id === currentTab.id ? { ...t, entries: mapped, selectedPaths: [] } : t
                ),
              },
            }));
            notify(`Etiqueta "${tag}": ${mapped.length} item(ns)`);
          }}
          quickAccess={quickAccess}
          drives={drives}
          favorites={favorites}
          cloudRemotes={cloudRemotes}
          dropzoneItems={dropzoneItems}
          onDropToDropzone={(p) => setDropzoneItems((prev) => (prev.includes(p) ? prev : [...prev, p]))}
          onClearDropzone={() => setDropzoneItems([])}
          onCopyDropzoneHere={async () => {
            for (const src of dropzoneItems) {
              const name = src.split('\\').filter(Boolean).pop();
              if (name) await copyItemAsync(src, joinWinPath(currentTab.path, name));
            }
            notify(`${dropzoneItems.length} item(ns) colado(s) da Dropzone`);
            setDropzoneItems([]);
            await refreshActive();
          }}
          onNavigate={(path) => void loadTabPath(activePane, currentTab.id, path)}
          onCollapse={() => setShowSidebar(false)}
          onOpenSearch={() => setShowSearchModal(true)}
          onOpenPalette={() => setShowPalette(true)}
          onTogglePreview={() => setShowPreview((v) => !v)}
          onOpenSettings={() => setDialog({ kind: 'settings' })}
          onOpenAbout={() => setDialog({ kind: 'about' })}
        />
      )}

      <div className="ac-workspace">
        <header className="ac-topbar" data-tauri-drag-region>
          {!showSidebar && (
            <button className="ac-icon-btn" onClick={() => setShowSidebar(true)} title="Expandir Sidebar (Ctrl+Alt+B)" aria-label="Expandir Sidebar" style={{ marginRight: 6 }}>
              <PanelLeftOpen size={14} />
            </button>
          )}
          <div className="ac-tabs" data-tauri-drag-region>
            {currentPane.tabs.map((t) => (
              <div
                key={t.id}
                className={`ac-tab ${t.id === currentTab.id ? 'ac-tab-active' : ''}`}
                onClick={() => setPanes((p) => ({ ...p, [activePane]: { ...p[activePane], activeTabId: t.id } }))}
              >
                <Folder size={13} color="#8b8d94" />
                <span style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.path.split('\\').filter(Boolean).pop() || t.path}
                </span>
                {currentPane.tabs.length > 1 && (
                  <button
                    aria-label="Fechar aba"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(activePane, t.id);
                    }}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            ))}
            <button aria-label="Nova aba" onClick={() => addTab(activePane)} className="ac-icon-btn">
              <Plus size={14} />
            </button>
          </div>

          <div className="ac-win-controls">
            <button className="ac-win-btn" onClick={() => windowControl('minimize')} title="Minimizar" aria-label="Minimizar">
              <Minus size={13} />
            </button>
            <button className="ac-win-btn" onClick={() => windowControl('maximize')} title="Maximizar" aria-label="Maximizar">
              <Square size={11} />
            </button>
            <button className="ac-win-btn ac-win-btn-close" onClick={() => windowControl('close')} title="Fechar" aria-label="Fechar">
              <X size={13} />
            </button>
          </div>
        </header>

        <main className="ac-main">
          {(['left', 'right'] as PaneId[]).map((pid) => {
            if (pid === 'right' && !dualPane) return null;
            const pane = panes[pid];
            const paneTab = pane.tabs.find((t) => t.id === pane.activeTabId) ?? pane.tabs[0];
            return (
              <FilePane
                key={pid}
                paneId={pid}
                tab={paneTab}
                isActive={activePane === pid}
                editingAddress={editingAddress}
                showPreview={showPreview}
                compact={settings.density === 'compact'}
                diffPaths={diffMaps[pid]}
                onStartEditingAddress={() => {
                  setActivePane(pid);
                  setEditingAddress(true);
                }}
                onStopEditingAddress={() => setEditingAddress(false)}
                onActivatePane={() => setActivePane(pid)}
                onNavigate={(tabId, path) => void loadTabPath(pid, tabId, path)}
                onBack={(tab) => navigateHistory(pid, tab, -1)}
                onForward={(tab) => navigateHistory(pid, tab, 1)}
                onNavigateUp={(tab) => navigateUp(pid, tab)}
                onTogglePreview={() => setShowPreview((v) => !v)}
                onFilterChange={(tabId, filter) =>
                  setPanes((p) => ({
                    ...p,
                    [pid]: { ...p[pid], tabs: p[pid].tabs.map((t) => (t.id === tabId ? { ...t, filter } : t)) },
                  }))
                }
                onSortChange={(tabId, field) => handleSortChange(pid, tabId, field)}
                onSelectEntry={(tabId, entry, multi, range) => handleSelectEntry(pid, tabId, entry, multi, range)}
                onToggleAll={(tabId) =>
                  setPanes((p) => ({
                    ...p,
                    [pid]: {
                      ...p[pid],
                      tabs: p[pid].tabs.map((t) =>
                        t.id === tabId
                          ? {
                              ...t,
                              selectedPaths:
                                t.selectedPaths.length === t.entries.length ? [] : t.entries.map((e) => e.path),
                            }
                          : t
                      ),
                    },
                  }))
                }
                onOpenEntry={(tabId, entry) => {
                  if (entry.isDir) void loadTabPath(pid, tabId, entry.path);
                  else void openWithDefaultApp(entry.path);
                }}
                onContextMenu={(e, tabId, entry) => {
                  e.preventDefault();
                  setActivePane(pid);
                  handleSelectEntry(pid, tabId, entry, false, false);
                  if (!e.shiftKey && !isCloudPath(entry.path)) {
                    void showNativeContextMenu(entry.path).then((handled) => {
                      if (!handled) setContextMenu({ x: e.clientX, y: e.clientY, entry });
                    }).catch(() => setContextMenu({ x: e.clientX, y: e.clientY, entry }));
                  } else {
                    setContextMenu({ x: e.clientX, y: e.clientY, entry });
                  }
                }}
                onDropFromOtherPane={async (sourcePath, targetDir) => {
                  const name = sourcePath.split('\\').filter(Boolean).pop();
                  if (!name) return;
                  try {
                    await copyItemAsync(sourcePath, joinWinPath(targetDir, name));
                    notify(`Copiado ${name}`);
                    await loadTabPath(pid, panes[pid].activeTabId, targetDir, false);
                  } catch (err) {
                    notify(String(err), true);
                  }
                }}
              />
            );
          })}

          {showPreview && (
            <PreviewPanel
              selectedEntry={primaryEntry}
              selectedCount={selectedEntries.length}
              previewImage={previewImage}
              previewText={previewText}
              onOpenProperties={(entry) => void handleOpenProperties(entry)}
            />
          )}
        </main>

        {/* Contextual Selection Bar */}
        {selectedEntries.length > 0 && (
          <div className="ac-selection-bar" data-testid="selection-bar">
            <span style={{ fontSize: 12, color: 'var(--text-muted)', paddingRight: 4 }}>
              {selectedEntries.length} selecionado(s)
            </span>
            <button className="ac-icon-btn" onClick={() => void handleCopyToOtherPane()} title="Copiar (F5)">
              <Copy size={13} />
            </button>
            <button className="ac-icon-btn" onClick={() => void handleMoveToOtherPane()} title="Mover (F6)">
              <ArrowRightLeft size={13} />
            </button>
            <button
              className="ac-icon-btn"
              onClick={() => {
                if (selectedEntries.length > 1) setDialog({ kind: 'bulk-rename', entries: selectedEntries, prefix: 'item_' });
                else if (primaryEntry) setDialog({ kind: 'rename', entry: primaryEntry, value: primaryEntry.name });
              }}
              title="Renomear (F2)"
            >
              <Edit3 size={13} />
            </button>
            <button className="ac-icon-btn" onClick={() => void handleArchiveAction()} title="Compactar / Extrair">
              <Archive size={13} />
            </button>
            {primaryEntry && (
              <button className="ac-icon-btn" onClick={() => void handleOpenProperties(primaryEntry)} title="Propriedades (Alt+Enter)">
                <Info size={13} />
              </button>
            )}
            <button
              className="ac-icon-btn"
              style={{ color: '#fca5a5' }}
              onClick={() => setDialog({ kind: 'delete', entries: selectedEntries })}
              title="Lixeira (Del)"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}

        {/* Bottom Floating Pills */}
        <div className="ac-floating-left">
          <button className="ac-icon-btn" onClick={() => setShowSearchModal(true)} title="Busca Global (Ctrl+K)" aria-label="Buscar">
            <Search size={13} />
          </button>
          <button className="ac-icon-btn" onClick={() => setDialog({ kind: 'new-folder', value: '' })} title="Nova Pasta" aria-label="Nova Pasta">
            <FolderPlus size={13} />
          </button>
          <button className="ac-icon-btn" onClick={() => toggleFavorite(currentTab.path)} title="Fixar nos Favoritos">
            <Star size={13} color={favorites.includes(currentTab.path) ? '#fbbf24' : 'currentColor'} />
          </button>
          <button className="ac-icon-btn" onClick={() => void openInTerminal(currentTab.path)} title="Abrir Terminal">
            <Terminal size={13} />
          </button>
          <button className="ac-icon-btn" onClick={() => setShowPalette(true)} title="Paleta de Comandos (Ctrl+Shift+P)" aria-label="Comandos">
            <Command size={13} />
          </button>
        </div>

        <div className="ac-floating-right">
          {transfer && (
            <span style={{ color: '#60a5fa', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {transfer.doneFiles}/{transfer.totalFiles}
              <button onClick={() => void cancelTransfer()} style={{ color: '#fca5a5' }}>
                Cancelar
              </button>
            </span>
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} title="Pastas">
            <Folder size={12} /> {folderCount}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} title="Arquivos">
            <File size={12} /> {fileCount}
          </span>
          {selectedTotalBytes > 0 && <span>· {formatBytes(selectedTotalBytes)}</span>}
          <button
            className="ac-icon-btn"
            onClick={() =>
              setPanes((p) => ({
                ...p,
                [activePane]: {
                  ...p[activePane],
                  tabs: p[activePane].tabs.map((t) => (t.id === currentTab.id ? { ...t, viewMode: 'list' } : t)),
                },
              }))
            }
            title="Visualização em Lista"
            style={{ color: currentTab.viewMode === 'list' ? '#60a5fa' : 'var(--text-muted)' }}
          >
            <List size={13} />
          </button>
          <button
            className="ac-icon-btn"
            onClick={() =>
              setPanes((p) => ({
                ...p,
                [activePane]: {
                  ...p[activePane],
                  tabs: p[activePane].tabs.map((t) => (t.id === currentTab.id ? { ...t, viewMode: 'grid' } : t)),
                },
              }))
            }
            title="Visualização em Grade"
            style={{ color: currentTab.viewMode === 'grid' ? '#60a5fa' : 'var(--text-muted)' }}
          >
            <LayoutGrid size={13} />
          </button>
          {dualPane && (
            <button
              className="ac-icon-btn"
              onClick={() => setCompareMode((v) => !v)}
              title="Comparar Pastas (Diff)"
              style={{ color: compareMode ? '#f59e0b' : 'var(--text-muted)' }}
            >
              <GitCompare size={13} />
            </button>
          )}
          <button
            className="ac-icon-btn"
            onClick={() => setDualPane((v) => !v)}
            title="Alternar Painel Duplo"
            aria-label="Painel Duplo"
            style={{ color: dualPane ? '#60a5fa' : 'var(--text-muted)' }}
          >
            <Columns2 size={13} />
          </button>
        </div>
      </div>

      {contextMenu && (
        <div className="ac-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
          <button
            className="ac-context-item"
            onClick={() => {
              if (contextMenu.entry.isDir) void loadTabPath(activePane, currentTab.id, contextMenu.entry.path);
              else void openWithDefaultApp(contextMenu.entry.path);
            }}
          >
            Abrir
          </button>
          <button
            className="ac-context-item"
            onClick={() => {
              void navigator.clipboard?.writeText(contextMenu.entry.path);
              notify('Caminho copiado');
            }}
          >
            Copiar Caminho
          </button>
          <button className="ac-context-item" onClick={() => setDialog({ kind: 'rename', entry: contextMenu.entry, value: contextMenu.entry.name })}>
            Renomear (F2)
          </button>
          <button className="ac-context-item" onClick={() => void handleOpenProperties(contextMenu.entry)}>
            Propriedades (Alt+Enter)
          </button>
          <button className="ac-context-item" onClick={() => void handleArchiveAction()}>
            Compactar / Extrair
          </button>
          <div className="ac-dropdown-sep" />
          {['Trabalho', 'Projetos', 'Urgente'].map((tag) => (
            <button
              key={tag}
              className="ac-context-item"
              onClick={async () => {
                await setFileTag(contextMenu.entry.path, tag);
                notify(`Etiqueta "${tag}" aplicada`);
              }}
            >
              Etiqueta: {tag}
            </button>
          ))}
          <div className="ac-dropdown-sep" />
          <button className="ac-context-item" style={{ color: '#fca5a5' }} onClick={() => setDialog({ kind: 'delete', entries: [contextMenu.entry] })}>
            Enviar para Lixeira (Del)
          </button>
        </div>
      )}

      {dialog && (
        <div className="ac-modal-backdrop" onClick={() => setDialog(null)}>
          <div className="ac-modal" onClick={(e) => e.stopPropagation()}>
            <strong>
              {dialog.kind === 'new-folder' && 'Nova Pasta'}
              {dialog.kind === 'rename' && 'Renomear Item'}
              {dialog.kind === 'bulk-rename' && `Renomear em Lote (${dialog.entries.length} itens)`}
              {dialog.kind === 'delete' && 'Enviar para Lixeira'}
              {dialog.kind === 'properties' && 'Propriedades'}
              {dialog.kind === 'settings' && 'Configurações'}
              {dialog.kind === 'about' && 'Sobre o AtlasCraft'}
            </strong>
            {dialog.kind === 'properties' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                <div><strong>Nome:</strong> {dialog.props.name}</div>
                <div style={{ wordBreak: 'break-all' }}><strong>Caminho:</strong> {dialog.props.path}</div>
                <div><strong>Tamanho:</strong> {formatBytes(dialog.props.totalBytes)} ({dialog.props.fileCount} arquivo(s))</div>
                <div><strong>Modificado:</strong> {formatDate(dialog.props.modifiedMs)}</div>
                <div><strong>Somente leitura:</strong> {dialog.props.readonly ? 'Sim' : 'Não'}</div>
                {dialog.props.sha256 && (
                  <div style={{ wordBreak: 'break-all', fontSize: 11, color: 'var(--text-muted)' }}>
                    <strong>SHA-256:</strong> {dialog.props.sha256}
                  </div>
                )}
              </div>
            ) : dialog.kind === 'settings' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Cor de destaque</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['blue', 'emerald', 'amber', 'violet'] as AccentColor[]).map((c) => (
                      <button
                        key={c}
                        className={`ac-btn ${settings.accent === c ? 'ac-btn-primary' : ''}`}
                        onClick={() => updateSettings({ accent: c })}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Densidade da lista</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['comfortable', 'compact'] as DensityMode[]).map((d) => (
                      <button
                        key={d}
                        className={`ac-btn ${settings.density === d ? 'ac-btn-primary' : ''}`}
                        onClick={() => updateSettings({ density: d })}
                      >
                        {d === 'comfortable' ? 'Confortável' : 'Compacta'}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Helper de atalho Win+E</span>
                  <button
                    className="ac-btn"
                    onClick={async () => {
                      const next = !winEEnabled;
                      const msg = await registerWinEAutostart(next);
                      setWinEEnabled(next);
                      notify(msg);
                    }}
                  >
                    {winEEnabled ? 'Ativo' : 'Inativo'}
                  </button>
                </div>
              </div>
            ) : dialog.kind === 'about' ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                <strong>AtlasCraft v0.6.0</strong> — Gerenciador de arquivos moderno em Tauri v2 + Rust + React.
                <br />
                Licença MIT · Perfil ativo: <strong>{profileName}</strong>
              </div>
            ) : dialog.kind === 'delete' ? (
              <div style={{ color: 'var(--text-muted)' }}>
                Mover <strong>{dialog.entries.length} item(ns)</strong> para a Lixeira do Windows?
              </div>
            ) : dialog.kind === 'bulk-rename' ? (
              <input
                autoFocus
                className="ac-input"
                placeholder="Prefixo (ex.: foto_)"
                value={dialog.prefix}
                onChange={(e) => setDialog({ ...dialog, prefix: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleDialogConfirm();
                  if (e.key === 'Escape') setDialog(null);
                }}
              />
            ) : (
              <input
                autoFocus
                className="ac-input"
                placeholder={dialog.kind === 'new-folder' ? 'Nome da pasta...' : 'Novo nome...'}
                value={dialog.value}
                onChange={(e) => setDialog({ ...dialog, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleDialogConfirm();
                  if (e.key === 'Escape') setDialog(null);
                }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="ac-btn" onClick={() => setDialog(null)}>
                {dialog.kind === 'settings' || dialog.kind === 'about' || dialog.kind === 'properties' ? 'Fechar' : 'Cancelar'}
              </button>
              {dialog.kind !== 'settings' && dialog.kind !== 'about' && dialog.kind !== 'properties' && (
                <button className="ac-btn ac-btn-primary" onClick={() => void handleDialogConfirm()}>
                  Confirmar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showSearchModal && (
        <div className="ac-modal-backdrop" onClick={() => setShowSearchModal(false)}>
          <div className="ac-modal" style={{ width: 540 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div className="ac-input" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px' }}>
                <Search size={14} color="#8b8d94" />
                <input
                  autoFocus
                  style={{ flex: 1, background: 'transparent', border: 0, outline: 'none' }}
                  placeholder="Ir para pasta ou buscar arquivos indexados..."
                  value={searchQuery}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowSearchModal(false);
                  }}
                  onChange={async (e) => {
                    const q = e.target.value;
                    setSearchQuery(q);
                    setSearchHits(q.trim() ? await searchIndexed(q) : []);
                  }}
                />
              </div>
              <button
                className="ac-btn"
                onClick={async () => {
                  const n = await indexDirectory(currentTab.path);
                  notify(`Indexados ${n} itens de ${currentTab.path}`);
                }}
              >
                Indexar Pasta
              </button>
              <button className="ac-icon-btn" onClick={() => setShowSearchModal(false)} aria-label="Fechar busca">
                <X size={14} />
              </button>
            </div>
            <div style={{ maxHeight: 280, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {searchHits.map((h) => (
                <button
                  key={h.path}
                  className="ac-sidebar-item"
                  style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}
                  onClick={() => {
                    const targetDir = h.isDir ? h.path : getParentWinPath(h.path) ?? 'C:\\';
                    void loadTabPath(activePane, currentTab.id, targetDir);
                    setShowSearchModal(false);
                  }}
                >
                  <span>{h.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.path}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPalette && <CommandPalette commands={paletteCommands} onClose={() => setShowPalette(false)} />}

      {toast && <div className={`ac-toast ${toast.isError ? 'ac-toast-error' : ''}`}>{toast.message}</div>}
    </div>
  );
}

export default App;
