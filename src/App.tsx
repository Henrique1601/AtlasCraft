import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Cloud,
  Columns2,
  Copy,
  Edit3,
  Eye,
  FolderPlus,
  PanelLeft,
  Search,
  Star,
  Terminal,
  Trash2,
  Undo2,
} from 'lucide-react';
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
  getQuickAccessPaths,
  indexDirectory,
  isCloudPath,
  listCloudRemotes,
  listDirectory,
  listDrives,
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
  watchDirectory,
  type TransferProgress,
} from './services/fsClient';
import type { DriveInfo, FsEntry, PaneId, QuickAccessItem, SearchHit, SortField, TabState } from './types/fs';
import { getParentWinPath, joinWinPath } from './utils/format';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg']);

type DialogState =
  | { kind: 'new-folder'; value: string }
  | { kind: 'rename'; entry: FsEntry; value: string }
  | { kind: 'bulk-rename'; entries: FsEntry[]; prefix: string }
  | { kind: 'delete'; entries: FsEntry[] }
  | null;

type ToastState = { message: string; isError?: boolean } | null;

type ContextMenuState = { x: number; y: number; entry: FsEntry } | null;

type UndoAction = { kind: 'rename' | 'move'; from: string; to: string };

function createTab(path = 'C:\\'): TabState {
  return {
    id: crypto.randomUUID(),
    path,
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
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [quickAccess, setQuickAccess] = useState<QuickAccessItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('atlascraft:favorites') || '[]') as string[];
    } catch {
      return [];
    }
  });
  const [showSidebar, setShowSidebar] = useState(true);
  const [dualPane, setDualPane] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [activePane, setActivePane] = useState<PaneId>('left');
  const [editingAddress, setEditingAddress] = useState(false);
  const [previewText, setPreviewText] = useState('');
  const [previewImage, setPreviewImage] = useState('');
  const [toast, setToast] = useState<ToastState>(null);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [cloudRemotes, setCloudRemotes] = useState<string[]>([]);
  const [winEEnabled, setWinEEnabled] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const [transfer, setTransfer] = useState<TransferProgress | null>(null);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

  const [panes, setPanes] = useState<Record<PaneId, { tabs: TabState[]; activeTabId: string }>>(() => {
    const savedLeft = localStorage.getItem('atlascraft:leftPath') || 'C:\\';
    const savedRight = localStorage.getItem('atlascraft:rightPath') || 'C:\\Users';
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

  const loadTabPath = useCallback(async (paneId: PaneId, tabId: string, targetPath: string) => {
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        ...prev[paneId],
        tabs: prev[paneId].tabs.map((t) =>
          t.id === tabId ? { ...t, path: targetPath, loading: true, error: null } : t
        ),
      },
    }));

    try {
      const entries = await listDirectory(targetPath);
      const firstPath = entries[0]?.path ?? null;
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  entries,
                  loading: false,
                  selectedPaths: firstPath ? [firstPath] : [],
                  lastSelectedPath: firstPath,
                }
              : t
          ),
        },
      }));
    } catch (err) {
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) =>
            t.id === tabId ? { ...t, loading: false, error: String(err) } : t
          ),
        },
      }));
    }
  }, []);

  useEffect(() => {
    listDrives().then(setDrives).catch(() => setDrives([]));
    getQuickAccessPaths().then(setQuickAccess).catch(() => setQuickAccess([]));
    listCloudRemotes().then(setCloudRemotes).catch(() => setCloudRemotes([]));
    const leftTab = panes.left.tabs[0];
    const rightTab = panes.right.tabs[0];
    void loadTabPath('left', leftTab.id, leftTab.path);
    void loadTabPath('right', rightTab.id, rightTab.path);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentPane = panes[activePane];
  const currentTab = currentPane.tabs.find((t) => t.id === currentPane.activeTabId) ?? currentPane.tabs[0];
  const otherPaneId: PaneId = activePane === 'left' ? 'right' : 'left';
  const otherTab =
    panes[otherPaneId].tabs.find((t) => t.id === panes[otherPaneId].activeTabId) ?? panes[otherPaneId].tabs[0];

  const selectedEntries = currentTab.entries.filter((e) => currentTab.selectedPaths.includes(e.path));
  const primaryEntry =
    currentTab.entries.find((e) => e.path === currentTab.lastSelectedPath) ?? selectedEntries[0] ?? null;

  const refreshActive = useCallback(
    () => loadTabPath(activePane, currentTab.id, currentTab.path),
    [activePane, currentTab.id, currentTab.path, loadTabPath]
  );

  useEffect(() => {
    const leftPath = panes.left.tabs.find((t) => t.id === panes.left.activeTabId)?.path ?? 'C:\\';
    const rightPath = panes.right.tabs.find((t) => t.id === panes.right.activeTabId)?.path ?? 'C:\\Users';
    localStorage.setItem('atlascraft:leftPath', leftPath);
    localStorage.setItem('atlascraft:rightPath', rightPath);
    if (!isCloudPath(leftPath)) void watchDirectory('left', leftPath).catch(() => {});
    if (dualPane && !isCloudPath(rightPath)) {
      void watchDirectory('right', rightPath).catch(() => {});
    }
    let unlistenFs: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;
    void onFsChanged((watched) => {
      (['left', 'right'] as PaneId[]).forEach((pid) => {
        const t = panes[pid].tabs.find((tab) => tab.id === panes[pid].activeTabId);
        if (t && t.path === watched) void loadTabPath(pid, t.id, t.path);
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
  }, [dualPane, loadTabPath, panes]);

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

  const handleCopyToOtherPane = useCallback(async () => {
    if (selectedEntries.length === 0) return;
    try {
      for (const entry of selectedEntries) {
        if (isCloudPath(entry.path) || isCloudPath(otherTab.path)) {
          await copyCloudItem(entry.path, otherTab.path);
        } else {
          await copyItemAsync(entry.path, joinWinPath(otherTab.path, entry.name));
        }
      }
      setTransfer(null);
      notify(`${selectedEntries.length} item(ns) copiado(s)`);
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path);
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
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path);
    } catch (err) {
      notify(String(err), true);
    }
  }, [loadTabPath, notify, otherPaneId, otherTab.id, otherTab.path, refreshActive, selectedEntries]);

  const handleUndo = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    try {
      if (last.kind === 'rename') {
        await renameItem(last.to, last.from);
      } else {
        await moveItem(last.to, last.from);
      }
      setUndoStack((prev) => prev.slice(0, -1));
      notify(`Desfeito (${last.kind})`);
      await refreshActive();
      await loadTabPath(otherPaneId, otherTab.id, otherTab.path);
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

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowSearchModal((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setEditingAddress(true);
        return;
      }
      if (dialog || showSearchModal) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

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
    currentTab,
    dialog,
    handleCopyToOtherPane,
    handleMoveToOtherPane,
    handleUndo,
    loadTabPath,
    navigateUp,
    primaryEntry,
    selectedEntries,
    showSearchModal,
  ]);

  const handleArchiveAction = async () => {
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
  };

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
          const newName = `${dialog.prefix.trim()}${i + 1}${ext}`;
          await renameItem(entry.path, joinWinPath(parent, newName));
        }
        notify(`${dialog.entries.length} itens renomeados em lote`);
      } else if (dialog.kind === 'delete') {
        for (const entry of dialog.entries) {
          await deleteItem(entry.path);
        }
        notify(`${dialog.entries.length} item(ns) enviado(s) para Lixeira`);
      }
      setDialog(null);
      await refreshActive();
    } catch (err) {
      notify(String(err), true);
    }
  };

  const toggleFavorite = (path: string) => {
    setFavorites((prev) => {
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
      localStorage.setItem('atlascraft:favorites', JSON.stringify(next));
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
            const next = exists
              ? t.selectedPaths.filter((p) => p !== entry.path)
              : [...t.selectedPaths, entry.path];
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
          t.id === tabId
            ? {
                ...t,
                sortField: field,
                sortDir: t.sortField === field && t.sortDir === 'asc' ? 'desc' : 'asc',
              }
            : t
        ),
      },
    }));
  };

  const addTab = (paneId: PaneId) => {
    const newTab = createTab('C:\\');
    setPanes((prev) => ({
      ...prev,
      [paneId]: { tabs: [...prev[paneId].tabs, newTab], activeTabId: newTab.id },
    }));
    void loadTabPath(paneId, newTab.id, newTab.path);
  };

  const closeTab = (paneId: PaneId, tabId: string) => {
    setPanes((prev) => {
      const remaining = prev[paneId].tabs.filter((t) => t.id !== tabId);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev[paneId].activeTabId === tabId ? remaining[remaining.length - 1].id : prev[paneId].activeTabId;
      return { ...prev, [paneId]: { tabs: remaining, activeTabId: nextActive } };
    });
  };

  return (
    <div className="atlascraft-root">
      <header className="ac-header">
        <div className="ac-toolbar-group">
          <img src="/icon.svg" alt="AtlasCraft" width={24} height={24} />
          <strong>AtlasCraft</strong>
          <button
            className={`ac-btn ${showSidebar ? 'ac-btn-active' : ''}`}
            onClick={() => setShowSidebar((v) => !v)}
            title="Acesso Rápido"
          >
            <PanelLeft size={14} />
          </button>
          <button
            className={`ac-btn ${favorites.includes(currentTab.path) ? 'ac-btn-active' : ''}`}
            onClick={() => toggleFavorite(currentTab.path)}
            title="Fixar pasta atual nos Favoritos"
          >
            <Star size={14} color={favorites.includes(currentTab.path) ? '#fbbf24' : 'currentColor'} />
          </button>
        </div>

        <div className="ac-toolbar-group">
          <button className="ac-btn" onClick={() => setDialog({ kind: 'new-folder', value: '' })}>
            <FolderPlus size={14} /> <span>Nova Pasta</span>
          </button>
          <button
            className="ac-btn"
            onClick={() => {
              if (selectedEntries.length > 1) {
                setDialog({ kind: 'bulk-rename', entries: selectedEntries, prefix: 'item_' });
              } else if (primaryEntry) {
                setDialog({ kind: 'rename', entry: primaryEntry, value: primaryEntry.name });
              }
            }}
          >
            <Edit3 size={14} /> <span>Renomear</span>
          </button>
          <button className="ac-btn" onClick={() => void handleCopyToOtherPane()}>
            <Copy size={14} /> <span>Copiar</span>
          </button>
          <button className="ac-btn" onClick={() => void handleMoveToOtherPane()}>
            <ArrowRightLeft size={14} /> <span>Mover</span>
          </button>
          <button className="ac-btn" onClick={() => void handleUndo()} disabled={undoStack.length === 0} title="Desfazer (Ctrl+Z)" style={{ opacity: undoStack.length === 0 ? 0.5 : 1 }}>
            <Undo2 size={14} />
          </button>
          <button className="ac-btn" onClick={() => void handleArchiveAction()}>
            <Archive size={14} /> <span>ZIP/Extrair</span>
          </button>
          <button
            className="ac-btn"
            onClick={() => selectedEntries.length > 0 && setDialog({ kind: 'delete', entries: selectedEntries })}
          >
            <Trash2 size={14} /> <span>Lixeira</span>
          </button>
          <button className="ac-btn" onClick={() => void openInTerminal(currentTab.path)} title="Abrir Terminal">
            <Terminal size={14} />
          </button>
          <button className="ac-btn" onClick={() => setShowSearchModal(true)}>
            <Search size={14} /> <span>Buscar</span>
          </button>
          <button className={`ac-btn ${dualPane ? 'ac-btn-active' : ''}`} onClick={() => setDualPane((v) => !v)}>
            <Columns2 size={14} /> <span>Painel Duplo</span>
          </button>
          <button className={`ac-btn ${showPreview ? 'ac-btn-active' : ''}`} onClick={() => setShowPreview((v) => !v)}>
            <Eye size={14} /> <span>Preview</span>
          </button>
        </div>
      </header>

      <main className="ac-main">
        {showSidebar && (
          <Sidebar
            quickAccess={quickAccess}
            drives={drives}
            favorites={favorites}
            cloudRemotes={cloudRemotes}
            onNavigate={(path) => void loadTabPath(activePane, currentTab.id, path)}
          />
        )}

        <FilePane
          paneId="left"
          tabs={panes.left.tabs}
          activeTabId={panes.left.activeTabId}
          isActive={activePane === 'left'}
          editingAddress={editingAddress}
          onStartEditingAddress={() => {
            setActivePane('left');
            setEditingAddress(true);
          }}
          onStopEditingAddress={() => setEditingAddress(false)}
          onActivatePane={() => setActivePane('left')}
          onSelectTab={(tabId) => setPanes((p) => ({ ...p, left: { ...p.left, activeTabId: tabId } }))}
          onAddTab={() => addTab('left')}
          onCloseTab={(tabId) => closeTab('left', tabId)}
          onNavigate={(tabId, path) => void loadTabPath('left', tabId, path)}
          onNavigateUp={(tab) => navigateUp('left', tab)}
          onFilterChange={(tabId, filter) =>
            setPanes((p) => ({
              ...p,
              left: { ...p.left, tabs: p.left.tabs.map((t) => (t.id === tabId ? { ...t, filter } : t)) },
            }))
          }
          onSortChange={(tabId, field) => handleSortChange('left', tabId, field)}
          onSelectEntry={(tabId, entry, multi, range) => handleSelectEntry('left', tabId, entry, multi, range)}
          onOpenEntry={(tabId, entry) => {
            if (entry.isDir) void loadTabPath('left', tabId, entry.path);
            else void openWithDefaultApp(entry.path);
          }}
          onContextMenu={(e, tabId, entry) => {
            e.preventDefault();
            setActivePane('left');
            handleSelectEntry('left', tabId, entry, false, false);
            setContextMenu({ x: e.clientX, y: e.clientY, entry });
          }}
        />

        {dualPane && (
          <FilePane
            paneId="right"
            tabs={panes.right.tabs}
            activeTabId={panes.right.activeTabId}
            isActive={activePane === 'right'}
            editingAddress={editingAddress}
            onStartEditingAddress={() => {
              setActivePane('right');
              setEditingAddress(true);
            }}
            onStopEditingAddress={() => setEditingAddress(false)}
            onActivatePane={() => setActivePane('right')}
            onSelectTab={(tabId) => setPanes((p) => ({ ...p, right: { ...p.right, activeTabId: tabId } }))}
            onAddTab={() => addTab('right')}
            onCloseTab={(tabId) => closeTab('right', tabId)}
            onNavigate={(tabId, path) => void loadTabPath('right', tabId, path)}
            onNavigateUp={(tab) => navigateUp('right', tab)}
            onFilterChange={(tabId, filter) =>
              setPanes((p) => ({
                ...p,
                right: { ...p.right, tabs: p.right.tabs.map((t) => (t.id === tabId ? { ...t, filter } : t)) },
              }))
            }
            onSortChange={(tabId, field) => handleSortChange('right', tabId, field)}
            onSelectEntry={(tabId, entry, multi, range) => handleSelectEntry('right', tabId, entry, multi, range)}
            onOpenEntry={(tabId, entry) => {
              if (entry.isDir) void loadTabPath('right', tabId, entry.path);
              else void openWithDefaultApp(entry.path);
            }}
            onContextMenu={(e, tabId, entry) => {
              e.preventDefault();
              setActivePane('right');
              handleSelectEntry('right', tabId, entry, false, false);
              setContextMenu({ x: e.clientX, y: e.clientY, entry });
            }}
          />
        )}

        {showPreview && (
          <PreviewPanel
            selectedEntry={primaryEntry}
            selectedCount={selectedEntries.length}
            previewImage={previewImage}
            previewText={previewText}
          />
        )}
      </main>

      <footer className="ac-footer">
        <span>
          {currentTab.entries.length} itens · {selectedEntries.length} selecionado(s)
        </span>
        {transfer && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>
              Copiando {transfer.currentFile} ({transfer.doneFiles}/{transfer.totalFiles})
            </span>
            <button className="ac-btn" style={{ padding: '2px 8px' }} onClick={() => void cancelTransfer()}>
              Cancelar
            </button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Cloud size={12} /> Nuvem: {cloudRemotes.length > 0 ? cloudRemotes.join(', ') : 'rclone não configurado'}
          </span>
          <button
            onClick={async () => {
              try {
                const next = !winEEnabled;
                const msg = await registerWinEAutostart(next);
                setWinEEnabled(next);
                notify(msg);
              } catch (err) {
                notify(String(err), true);
              }
            }}
            style={{ color: winEEnabled ? '#818cf8' : 'var(--text-muted)' }}
          >
            Win+E Helper: {winEEnabled ? 'Ativo' : 'Inativo'}
          </button>
        </div>
      </footer>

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
          <button
            className="ac-context-item"
            onClick={() => setDialog({ kind: 'rename', entry: contextMenu.entry, value: contextMenu.entry.name })}
          >
            Renomear (F2)
          </button>
          <button className="ac-context-item" onClick={() => void handleCopyToOtherPane()}>
            Copiar para outro painel (F5)
          </button>
          <button className="ac-context-item" onClick={() => void handleMoveToOtherPane()}>
            Mover para outro painel (F6)
          </button>
          <button className="ac-context-item" onClick={() => void handleArchiveAction()}>
            Compactar / Extrair
          </button>
          <button
            className="ac-context-item"
            style={{ color: '#fca5a5' }}
            onClick={() => setDialog({ kind: 'delete', entries: [contextMenu.entry] })}
          >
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
            </strong>
            {dialog.kind === 'delete' ? (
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
                Cancelar
              </button>
              <button className="ac-btn ac-btn-primary" onClick={() => void handleDialogConfirm()}>
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {showSearchModal && (
        <div className="ac-modal-backdrop" onClick={() => setShowSearchModal(false)}>
          <div className="ac-modal" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                autoFocus
                className="ac-input"
                style={{ flex: 1 }}
                placeholder="Buscar arquivos indexados..."
                value={searchQuery}
                onChange={async (e) => {
                  const q = e.target.value;
                  setSearchQuery(q);
                  setSearchHits(q.trim() ? await searchIndexed(q) : []);
                }}
              />
              <button
                className="ac-btn"
                onClick={async () => {
                  const n = await indexDirectory(currentTab.path);
                  notify(`Indexados ${n} itens de ${currentTab.path}`);
                }}
              >
                Indexar Pasta Atual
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

      {toast && <div className={`ac-toast ${toast.isError ? 'ac-toast-error' : ''}`}>{toast.message}</div>}
    </div>
  );
}

export default App;
