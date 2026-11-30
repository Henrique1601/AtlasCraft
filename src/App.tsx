import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Cloud,
  Columns2,
  Copy,
  Edit3,
  Eye,
  File,
  Folder,
  FolderPlus,
  HardDrive,
  Plus,
  RefreshCw,
  Search,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  compressToZip,
  copyItem,
  createDirectory,
  deleteItem,
  extractArchive,
  indexDirectory,
  listCloudRemotes,
  listDirectory,
  listDrives,
  moveItem,
  onFsChanged,
  openInTerminal,
  openWithDefaultApp,
  readImagePreview,
  readTextPreview,
  registerWinEAutostart,
  renameItem,
  searchIndexed,
  watchDirectory,
} from './services/fsClient';
import type { DriveInfo, FsEntry, PaneId, SearchHit, TabState } from './types/fs';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg']);

type DialogState =
  | { kind: 'new-folder'; value: string }
  | { kind: 'rename'; entry: FsEntry; value: string }
  | { kind: 'delete'; entry: FsEntry }
  | null;

function formatBytes(bytes: number): string {
  if (bytes === 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function createTab(path = 'C:\\'): TabState {
  return {
    id: crypto.randomUUID(),
    path,
    entries: [],
    selectedPath: null,
    filter: '',
    loading: true,
    error: null,
  };
}

function joinWinPath(base: string, name: string): string {
  return base.endsWith('\\') ? `${base}${name}` : `${base}\\${name}`;
}

export function App() {
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [dualPane, setDualPane] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [activePane, setActivePane] = useState<PaneId>('left');
  const [previewText, setPreviewText] = useState<string>('');
  const [previewImage, setPreviewImage] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('Pronto');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [cloudRemotes, setCloudRemotes] = useState<string[]>([]);
  const [winEEnabled, setWinEEnabled] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);

  const [panes, setPanes] = useState<Record<PaneId, { tabs: TabState[]; activeTabId: string }>>(() => {
    const leftTab = createTab('C:\\');
    const rightTab = createTab('C:\\Users');
    return {
      left: { tabs: [leftTab], activeTabId: leftTab.id },
      right: { tabs: [rightTab], activeTabId: rightTab.id },
    };
  });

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
      setPanes((prev) => ({
        ...prev,
        [paneId]: {
          ...prev[paneId],
          tabs: prev[paneId].tabs.map((t) =>
            t.id === tabId ? { ...t, entries, loading: false, selectedPath: entries[0]?.path ?? null } : t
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
  const selectedEntry = currentTab?.entries.find((e) => e.path === currentTab.selectedPath) ?? null;

  const refreshActive = useCallback(
    () => loadTabPath(activePane, currentTab.id, currentTab.path),
    [activePane, currentTab.id, currentTab.path, loadTabPath]
  );

  useEffect(() => {
    void watchDirectory(currentTab.path).catch(() => {});
    let unlisten: (() => void) | undefined;
    void onFsChanged((watched) => {
      if (watched === currentTab.path) {
        void loadTabPath(activePane, currentTab.id, currentTab.path);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [activePane, currentTab.id, currentTab.path, loadTabPath]);

  useEffect(() => {
    if (!showPreview || !selectedEntry || selectedEntry.isDir) {
      setPreviewText('');
      setPreviewImage('');
      return;
    }
    if (IMAGE_EXTENSIONS.has(selectedEntry.extension)) {
      setPreviewText('');
      readImagePreview(selectedEntry.path).then(setPreviewImage).catch(() => setPreviewImage(''));
    } else {
      setPreviewImage('');
      readTextPreview(selectedEntry.path).then(setPreviewText).catch(() => setPreviewText(''));
    }
  }, [showPreview, selectedEntry]);

  const handleCopyToOtherPane = useCallback(async () => {
    if (!selectedEntry) return;
    const dest = joinWinPath(otherTab.path, selectedEntry.name);
    await copyItem(selectedEntry.path, dest);
    setStatusMsg(`Copiado para ${dest}`);
    await loadTabPath(otherPaneId, otherTab.id, otherTab.path);
  }, [loadTabPath, otherPaneId, otherTab.id, otherTab.path, selectedEntry]);

  const handleMoveToOtherPane = useCallback(async () => {
    if (!selectedEntry) return;
    const dest = joinWinPath(otherTab.path, selectedEntry.name);
    await moveItem(selectedEntry.path, dest);
    setStatusMsg(`Movido para ${dest}`);
    await refreshActive();
    await loadTabPath(otherPaneId, otherTab.id, otherTab.path);
  }, [loadTabPath, otherPaneId, otherTab.id, otherTab.path, refreshActive, selectedEntry]);

  const navigateUp = useCallback(
    (paneId: PaneId, tab: TabState) => {
      const cleaned = tab.path.replace(/[\\/]+$/, '');
      const idx = Math.max(cleaned.lastIndexOf('\\'), cleaned.lastIndexOf('/'));
      if (idx <= 2) return;
      void loadTabPath(paneId, tab.id, cleaned.slice(0, idx) || 'C:\\');
    },
    [loadTabPath]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowSearchModal((v) => !v);
        return;
      }
      if (dialog || showSearchModal) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const filtered = currentTab.entries.filter((item) =>
        item.name.toLowerCase().includes(currentTab.filter.trim().toLowerCase())
      );
      const currentIdx = filtered.findIndex((item) => item.path === currentTab.selectedPath);

      if (e.key === 'ArrowDown' && filtered.length > 0) {
        e.preventDefault();
        const next = filtered[Math.min(currentIdx + 1, filtered.length - 1)];
        setPanes((prev) => ({
          ...prev,
          [activePane]: {
            ...prev[activePane],
            tabs: prev[activePane].tabs.map((t) =>
              t.id === currentTab.id ? { ...t, selectedPath: next.path } : t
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
              t.id === currentTab.id ? { ...t, selectedPath: prevItem.path } : t
            ),
          },
        }));
      } else if (e.key === 'Enter' && selectedEntry) {
        if (selectedEntry.isDir) void loadTabPath(activePane, currentTab.id, selectedEntry.path);
        else void openWithDefaultApp(selectedEntry.path);
      } else if (e.key === 'Backspace') {
        navigateUp(activePane, currentTab);
      } else if (e.key === 'F2' && selectedEntry) {
        setDialog({ kind: 'rename', entry: selectedEntry, value: selectedEntry.name });
      } else if (e.key === 'F5') {
        e.preventDefault();
        void handleCopyToOtherPane();
      } else if (e.key === 'F6') {
        e.preventDefault();
        void handleMoveToOtherPane();
      } else if (e.key === 'Delete' && selectedEntry) {
        setDialog({ kind: 'delete', entry: selectedEntry });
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
    loadTabPath,
    navigateUp,
    selectedEntry,
    showSearchModal,
  ]);

  const handleArchiveAction = async () => {
    if (!selectedEntry) return;
    const lower = selectedEntry.name.toLowerCase();
    if (lower.endsWith('.zip') || lower.endsWith('.rar') || lower.endsWith('.7z')) {
      const dest = joinWinPath(currentTab.path, selectedEntry.name.replace(/\.[^.]+$/, ''));
      await extractArchive(selectedEntry.path, dest);
      setStatusMsg(`Extraído em ${dest}`);
    } else {
      const destZip = `${selectedEntry.path}.zip`;
      await compressToZip(selectedEntry.path, destZip);
      setStatusMsg(`Compactado: ${destZip}`);
    }
    await refreshActive();
  };

  const handleDialogConfirm = async () => {
    if (!dialog) return;
    if (dialog.kind === 'new-folder' && dialog.value.trim()) {
      await createDirectory(joinWinPath(currentTab.path, dialog.value.trim()));
      setStatusMsg(`Pasta criada: ${dialog.value.trim()}`);
    } else if (dialog.kind === 'rename' && dialog.value.trim()) {
      const parent = dialog.entry.path.slice(0, dialog.entry.path.lastIndexOf('\\')) || currentTab.path;
      const dest = joinWinPath(parent, dialog.value.trim());
      await renameItem(dialog.entry.path, dest);
      setStatusMsg(`Renomeado para ${dialog.value.trim()}`);
    } else if (dialog.kind === 'delete') {
      await deleteItem(dialog.entry.path);
      setStatusMsg(`Enviado para Lixeira: ${dialog.entry.name}`);
    }
    setDialog(null);
    await refreshActive();
  };

  const handleRunSearch = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchHits([]);
      return;
    }
    const hits = await searchIndexed(q);
    setSearchHits(hits);
  };

  const addTab = (paneId: PaneId) => {
    const newTab = createTab('C:\\');
    setPanes((prev) => ({
      ...prev,
      [paneId]: {
        tabs: [...prev[paneId].tabs, newTab],
        activeTabId: newTab.id,
      },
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

  const renderPane = (paneId: PaneId) => {
    const pane = panes[paneId];
    const tab = pane.tabs.find((t) => t.id === pane.activeTabId) ?? pane.tabs[0];
    const isActive = activePane === paneId;
    const filtered = tab.entries.filter((e) =>
      e.name.toLowerCase().includes(tab.filter.trim().toLowerCase())
    );

    return (
      <section
        key={paneId}
        onClick={() => setActivePane(paneId)}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          border: `1px solid ${isActive ? 'var(--border-active)' : 'var(--border-subtle)'}`,
          borderRadius: 8,
          background: 'var(--bg-surface)',
          overflow: 'hidden',
          minWidth: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px', borderBottom: '1px solid var(--border-subtle)' }}>
          {pane.tabs.map((t) => (
            <div
              key={t.id}
              onClick={(e) => {
                e.stopPropagation();
                setActivePane(paneId);
                setPanes((prev) => ({ ...prev, [paneId]: { ...prev[paneId], activeTabId: t.id } }));
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 6,
                background: t.id === tab.id ? 'var(--bg-elevated)' : 'transparent',
                color: t.id === tab.id ? 'var(--text-primary)' : 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <Folder size={13} />
              <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {t.path.split('\\').filter(Boolean).pop() || t.path}
              </span>
              {pane.tabs.length > 1 && (
                <button
                  aria-label="Fechar aba"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(paneId, t.id);
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
          <button aria-label="Nova aba" onClick={() => addTab(paneId)} style={{ padding: 4, color: 'var(--text-muted)' }}>
            <Plus size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '8px', borderBottom: '1px solid var(--border-subtle)' }}>
          <button
            onClick={() => navigateUp(paneId, tab)}
            style={{ padding: '4px 8px', borderRadius: 4, background: 'var(--bg-elevated)' }}
            title="Subir diretório (Backspace)"
          >
            ..
          </button>
          <input
            aria-label={`Caminho ${paneId}`}
            value={tab.path}
            onChange={(e) => {
              const val = e.target.value;
              setPanes((prev) => ({
                ...prev,
                [paneId]: {
                  ...prev[paneId],
                  tabs: prev[paneId].tabs.map((t) => (t.id === tab.id ? { ...t, path: val } : t)),
                },
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadTabPath(paneId, tab.id, tab.path);
            }}
            style={{
              flex: 1,
              background: 'var(--bg-base)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 4,
              padding: '4px 8px',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg-base)', border: '1px solid var(--border-subtle)', borderRadius: 4, padding: '0 8px' }}>
            <Search size={13} color="#a1a1aa" />
            <input
              placeholder="Filtrar..."
              value={tab.filter}
              onChange={(e) => {
                const filter = e.target.value;
                setPanes((prev) => ({
                  ...prev,
                  [paneId]: {
                    ...prev[paneId],
                    tabs: prev[paneId].tabs.map((t) => (t.id === tab.id ? { ...t, filter } : t)),
                  },
                }));
              }}
              style={{ background: 'transparent', border: 0, outline: 'none', width: 110 }}
            />
          </div>
          <button onClick={() => void loadTabPath(paneId, tab.id, tab.path)} title="Atualizar">
            <RefreshCw size={14} />
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 4 }}>
          {tab.error && <div style={{ color: '#f87171', padding: 12 }}>{tab.error}</div>}
          {!tab.error && filtered.length === 0 && (
            <div style={{ color: 'var(--text-muted)', padding: 16 }}>Pasta vazia ou nenhum item encontrado.</div>
          )}
          {filtered.map((entry: FsEntry) => {
            const selected = tab.selectedPath === entry.path;
            return (
              <div
                key={entry.path}
                onClick={() =>
                  setPanes((prev) => ({
                    ...prev,
                    [paneId]: {
                      ...prev[paneId],
                      tabs: prev[paneId].tabs.map((t) =>
                        t.id === tab.id ? { ...t, selectedPath: entry.path } : t
                      ),
                    },
                  }))
                }
                onDoubleClick={() => {
                  if (entry.isDir) {
                    void loadTabPath(paneId, tab.id, entry.path);
                  } else {
                    void openWithDefaultApp(entry.path);
                  }
                }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 90px',
                  alignItems: 'center',
                  padding: '6px 10px',
                  borderRadius: 5,
                  background: selected ? 'rgba(99, 102, 241, 0.18)' : 'transparent',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  {entry.isDir ? <Folder size={15} color="#818cf8" /> : <File size={15} color="#a1a1aa" />}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {entry.name}
                  </span>
                </div>
                <span style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: 12 }}>
                  {entry.isDir ? 'Pasta' : formatBytes(entry.size)}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="atlascraft-root" style={{ display: 'flex', flexDirection: 'column', height: '100vh', padding: 10, gap: 8 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="/icon.svg" alt="AtlasCraft" width={24} height={24} />
          <strong>AtlasCraft</strong>
          <div style={{ display: 'flex', gap: 6, marginLeft: 8 }}>
            {drives.map((d) => (
              <button
                key={d.path}
                onClick={() => void loadTabPath(activePane, currentTab.id, d.path)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 6,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <HardDrive size={13} />
                <span>{d.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => setDialog({ kind: 'new-folder', value: '' })} title="Nova Pasta" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <FolderPlus size={14} /> <span>Nova Pasta</span>
          </button>
          <button onClick={() => selectedEntry && setDialog({ kind: 'rename', entry: selectedEntry, value: selectedEntry.name })} title="Renomear (F2)" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Edit3 size={14} /> <span>Renomear</span>
          </button>
          <button onClick={() => void handleCopyToOtherPane()} title="Copiar para outro painel (F5)" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Copy size={14} /> <span>Copiar</span>
          </button>
          <button onClick={() => void handleMoveToOtherPane()} title="Mover para outro painel (F6)" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <ArrowRightLeft size={14} /> <span>Mover</span>
          </button>
          <button onClick={() => void handleArchiveAction()} title="Compactar/Extrair" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Archive size={14} /> <span>ZIP/Extrair</span>
          </button>
          <button onClick={() => selectedEntry && setDialog({ kind: 'delete', entry: selectedEntry })} title="Enviar para Lixeira (Del)" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Trash2 size={14} /> <span>Lixeira</span>
          </button>
          <button onClick={() => void openInTerminal(currentTab.path)} title="Abrir Terminal" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Terminal size={14} />
          </button>
          <button onClick={() => setShowSearchModal(true)} title="Busca Global (Ctrl+P)" style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: 'var(--bg-surface)' }}>
            <Search size={14} /> <span>Buscar</span>
          </button>
          <button onClick={() => setDualPane((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: dualPane ? 'var(--bg-elevated)' : 'var(--bg-surface)' }}>
            <Columns2 size={14} /> <span>Painel Duplo</span>
          </button>
          <button onClick={() => setShowPreview((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 9px', borderRadius: 6, background: showPreview ? 'var(--bg-elevated)' : 'var(--bg-surface)' }}>
            <Eye size={14} /> <span>Preview</span>
          </button>
        </div>
      </header>

      <main style={{ flex: 1, display: 'flex', gap: 10, minHeight: 0 }}>
        {renderPane('left')}
        {dualPane && renderPane('right')}
        {showPreview && (
          <aside
            style={{
              width: 280,
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              background: 'var(--bg-surface)',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              overflow: 'auto',
            }}
          >
            <div style={{ fontWeight: 600 }}>Preview</div>
            {!selectedEntry && <div style={{ color: 'var(--text-muted)' }}>Selecione um arquivo.</div>}
            {selectedEntry && (
              <>
                <div style={{ wordBreak: 'break-all' }}>{selectedEntry.name}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  {selectedEntry.isDir ? 'Diretório' : `Tamanho: ${formatBytes(selectedEntry.size)}`}
                </div>
                {previewImage && (
                  <img
                    src={previewImage}
                    alt={selectedEntry.name}
                    style={{ maxWidth: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 6, background: 'var(--bg-base)' }}
                  />
                )}
                {previewText && (
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12, color: '#d4d4d8' }}>
                    {previewText}
                  </pre>
                )}
              </>
            )}
          </aside>
        )}
      </main>

      <footer style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-muted)', padding: '2px 6px' }}>
        <span>{statusMsg}</span>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Cloud size={12} /> Nuvem: {cloudRemotes.length > 0 ? cloudRemotes.join(', ') : 'rclone não configurado'}
          </span>
          <button
            onClick={async () => {
              const next = !winEEnabled;
              const msg = await registerWinEAutostart(next);
              setWinEEnabled(next);
              setStatusMsg(msg);
            }}
            style={{ color: winEEnabled ? '#818cf8' : 'var(--text-muted)' }}
          >
            Win+E Helper: {winEEnabled ? 'Ativo' : 'Inativo'}
          </button>
        </div>
      </footer>

      {dialog && (
        <div
          onClick={() => setDialog(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: 380, background: 'var(--bg-surface)', border: '1px solid var(--border-active)', borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <strong>
              {dialog.kind === 'new-folder' && 'Nova Pasta'}
              {dialog.kind === 'rename' && 'Renomear Item'}
              {dialog.kind === 'delete' && 'Enviar para Lixeira'}
            </strong>
            {dialog.kind === 'delete' ? (
              <div style={{ color: 'var(--text-muted)' }}>
                Mover <strong>{dialog.entry.name}</strong> para a Lixeira do Windows?
              </div>
            ) : (
              <input
                autoFocus
                value={dialog.value}
                onChange={(e) => setDialog({ ...dialog, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleDialogConfirm();
                  if (e.key === 'Escape') setDialog(null);
                }}
                style={{ background: 'var(--bg-base)', border: '1px solid var(--border-subtle)', borderRadius: 6, padding: '6px 10px' }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => setDialog(null)} style={{ padding: '6px 12px', borderRadius: 6, background: 'var(--bg-elevated)' }}>
                Cancelar
              </button>
              <button onClick={() => void handleDialogConfirm()} style={{ padding: '6px 12px', borderRadius: 6, background: 'var(--accent)', color: '#fff' }}>
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {showSearchModal && (
        <div
          onClick={() => setShowSearchModal(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: 80 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: 520, background: 'var(--bg-surface)', border: '1px solid var(--border-active)', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                autoFocus
                placeholder="Buscar arquivos indexados..."
                value={searchQuery}
                onChange={(e) => void handleRunSearch(e.target.value)}
                style={{ flex: 1, background: 'var(--bg-base)', border: '1px solid var(--border-subtle)', borderRadius: 6, padding: '6px 10px' }}
              />
              <button
                onClick={async () => {
                  const n = await indexDirectory(currentTab.path);
                  setStatusMsg(`Indexados ${n} itens de ${currentTab.path}`);
                }}
                style={{ padding: '6px 10px', borderRadius: 6, background: 'var(--bg-elevated)' }}
              >
                Indexar Pasta Atual
              </button>
            </div>
            <div style={{ maxHeight: 280, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {searchHits.map((h) => (
                <button
                  key={h.path}
                  onClick={() => {
                    const targetDir = h.isDir ? h.path : h.path.slice(0, h.path.lastIndexOf('\\')) || 'C:\\';
                    void loadTabPath(activePane, currentTab.id, targetDir);
                    setShowSearchModal(false);
                  }}
                  style={{ textAlign: 'left', padding: '6px 8px', borderRadius: 5, background: 'var(--bg-base)' }}
                >
                  <div>{h.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.path}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
