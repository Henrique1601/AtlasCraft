import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  File,
  FileArchive,
  FileCode,
  FileImage,
  FileText,
  Film,
  Filter,
  Folder,
  Music,
  RefreshCw,
} from 'lucide-react';
import type { FsEntry, PaneId, SortField, TabState } from '../types/fs';
import { readImagePreview } from '../services/fsClient';
import { formatBytes, formatDate, formatFriendlyType } from '../utils/format';

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'jfif']);
const thumbCache = new Map<string, string>();

function EntryThumb({ entry, size }: { entry: FsEntry; size: number }) {
  const [src, setSrc] = useState<string>(() => thumbCache.get(entry.path) ?? '');
  const isImg = !entry.isDir && IMAGE_EXTS.has(entry.extension);

  useEffect(() => {
    if (!isImg || src) return;
    let active = true;
    readImagePreview(entry.path, 512 * 1024)
      .then((url) => {
        if (active && url) {
          thumbCache.set(entry.path, url);
          setSrc(url);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [entry.path, isImg, src]);

  if (src) {
    return (
      <img
        src={src}
        alt={entry.name}
        style={{ width: size, height: size, objectFit: 'cover', borderRadius: 4, background: 'var(--bg-base)', flexShrink: 0 }}
      />
    );
  }
  return getFileIcon(entry, size);
}

interface FilePaneProps {
  paneId: PaneId;
  tab: TabState;
  isActive: boolean;
  editingAddress: boolean;
  showPreview: boolean;
  compact: boolean;
  diffPaths?: Set<string>;
  onStopEditingAddress: () => void;
  onStartEditingAddress: () => void;
  onActivatePane: () => void;
  onNavigate: (tabId: string, path: string) => void;
  onBack: (tab: TabState) => void;
  onForward: (tab: TabState) => void;
  onNavigateUp: (tab: TabState) => void;
  onTogglePreview: () => void;
  onFilterChange: (tabId: string, filter: string) => void;
  onSortChange: (tabId: string, field: SortField) => void;
  onSelectEntry: (tabId: string, entry: FsEntry, multi: boolean, range: boolean) => void;
  onToggleAll: (tabId: string) => void;
  onOpenEntry: (tabId: string, entry: FsEntry) => void;
  onContextMenu: (e: React.MouseEvent, tabId: string, entry: FsEntry) => void;
  onDropFromOtherPane: (sourcePath: string, targetDir: string) => void;
}

const ROW_HEIGHT = 28;
const VIRTUALIZE_THRESHOLD = 150;

function getFileIcon(entry: FsEntry, size = 15) {
  if (entry.isDir) return <Folder size={size} color="#9ca3af" />;
  const ext = entry.extension;
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return <FileArchive size={size} color="#eab308" />;
  if (['mp4', 'mkv', 'webm', 'mov', 'avi'].includes(ext)) return <Film size={size} color="#60a5fa" />;
  if (['mp3', 'wav', 'flac', 'ogg', 'm4a'].includes(ext)) return <Music size={size} color="#a78bfa" />;
  if (['exe', 'msi'].includes(ext)) return <AppWindow size={size} color="#94a3b8" />;
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'jfif'].includes(ext)) return <FileImage size={size} color="#34d399" />;
  if (['ts', 'tsx', 'js', 'rs', 'py', 'json', 'toml', 'css', 'html'].includes(ext)) return <FileCode size={size} color="#fbbf24" />;
  if (['md', 'txt', 'log', 'pdf'].includes(ext)) return <FileText size={size} color="#60a5fa" />;
  return <File size={size} color="#8b8d94" />;
}

export function FilePane({
  paneId,
  tab,
  isActive,
  editingAddress,
  showPreview,
  compact,
  diffPaths,
  onStopEditingAddress,
  onStartEditingAddress,
  onActivatePane,
  onNavigate,
  onBack,
  onForward,
  onNavigateUp,
  onTogglePreview,
  onFilterChange,
  onSortChange,
  onSelectEntry,
  onToggleAll,
  onOpenEntry,
  onContextMenu,
  onDropFromOtherPane,
}: FilePaneProps) {
  const [addressDraft, setAddressDraft] = useState(tab.path);
  const [showInlineFilter, setShowInlineFilter] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(500);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAddressDraft(tab.path);
  }, [tab.path]);

  useEffect(() => {
    if (isActive && editingAddress) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isActive, editingAddress]);

  const sortedEntries = useMemo(() => {
    const q = tab.filter.trim().toLowerCase();
    const list = tab.entries.filter((e) => e.name.toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      let cmp = 0;
      if (tab.sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (tab.sortField === 'extension') cmp = a.extension.localeCompare(b.extension);
      else if (tab.sortField === 'size') cmp = a.size - b.size;
      else cmp = a.modifiedMs - b.modifiedMs;
      return tab.sortDir === 'asc' ? cmp : -cmp;
    });
  }, [tab.entries, tab.filter, tab.sortDir, tab.sortField]);

  const breadcrumbs = useMemo(() => {
    const parts = tab.path.split('\\').filter(Boolean);
    return parts.map((part, idx) => {
      const target = idx === 0 ? `${part}\\` : parts.slice(0, idx + 1).join('\\');
      return { label: part, target };
    });
  }, [tab.path]);

  const rowHeight = compact ? 24 : ROW_HEIGHT;
  const shouldVirtualize = tab.viewMode === 'list' && sortedEntries.length > VIRTUALIZE_THRESHOLD;
  const startIdx = shouldVirtualize ? Math.max(0, Math.floor(scrollTop / rowHeight) - 8) : 0;
  const visibleCount = shouldVirtualize ? Math.ceil(viewportHeight / rowHeight) + 16 : sortedEntries.length;
  const visibleEntries = shouldVirtualize
    ? sortedEntries.slice(startIdx, startIdx + visibleCount)
    : sortedEntries;
  const topPad = shouldVirtualize ? startIdx * rowHeight : 0;
  const bottomPad = shouldVirtualize
    ? Math.max(0, (sortedEntries.length - (startIdx + visibleEntries.length)) * rowHeight)
    : 0;

  const canBack = tab.historyIndex > 0;
  const canForward = tab.historyIndex < tab.history.length - 1;

  const renderSortIcon = (field: SortField) => {
    if (tab.sortField !== field) return null;
    return tab.sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />;
  };

  return (
    <section
      className="ac-pane"
      onClick={onActivatePane}
      data-testid={`pane-${paneId}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const sourcePath = e.dataTransfer.getData('text/atlascraft-path');
        if (sourcePath) onDropFromOtherPane(sourcePath, tab.path);
      }}
    >
      <div className="ac-address-bar">
        <button onClick={() => onBack(tab)} disabled={!canBack} className="ac-icon-btn" style={{ opacity: canBack ? 1 : 0.35 }} title="Voltar (Alt+←)">
          <ArrowLeft size={14} />
        </button>
        <button onClick={() => onForward(tab)} disabled={!canForward} className="ac-icon-btn" style={{ opacity: canForward ? 1 : 0.35 }} title="Avançar (Alt+→)">
          <ArrowRight size={14} />
        </button>
        <button onClick={() => onNavigateUp(tab)} className="ac-icon-btn" title="Subir (Backspace)">
          <ArrowUp size={14} />
        </button>

        {isActive && editingAddress ? (
          <input
            ref={inputRef}
            aria-label={`Caminho ${paneId}`}
            className="ac-input"
            style={{ flex: 1, borderRadius: 999 }}
            value={addressDraft}
            onChange={(e) => setAddressDraft(e.target.value)}
            onBlur={onStopEditingAddress}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onStopEditingAddress();
                onNavigate(tab.id, addressDraft);
              } else if (e.key === 'Escape') {
                setAddressDraft(tab.path);
                onStopEditingAddress();
              }
            }}
          />
        ) : (
          <div
            className="ac-breadcrumbs"
            onClick={(e) => {
              if (e.target === e.currentTarget) onStartEditingAddress();
            }}
            title="Clique ou pressione Ctrl+L para editar caminho"
          >
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.target} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                {i > 0 && <span style={{ color: 'var(--text-muted)' }}>›</span>}
                <button
                  className="ac-crumb"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate(tab.id, crumb.target);
                  }}
                >
                  {crumb.label}
                </button>
              </span>
            ))}
          </div>
        )}

        {showInlineFilter && (
          <input
            autoFocus
            className="ac-input"
            style={{ width: 130 }}
            placeholder="Filtrar..."
            value={tab.filter}
            onChange={(e) => onFilterChange(tab.id, e.target.value)}
          />
        )}
        <button className="ac-icon-btn" onClick={() => setShowInlineFilter((v) => !v)} title="Filtrar pasta">
          <Filter size={14} />
        </button>
        <button className="ac-icon-btn" onClick={() => onNavigate(tab.id, tab.path)} title="Atualizar">
          <RefreshCw size={14} />
        </button>
        <button
          className="ac-icon-btn"
          onClick={onTogglePreview}
          title="Alternar Inspetor / Preview (Ctrl+I)"
          aria-label="Preview"
          style={{ color: showPreview ? '#60a5fa' : 'var(--text-muted)' }}
        >
          <Eye size={14} />
        </button>
      </div>

      {tab.viewMode === 'list' && (
        <div className="ac-table-header">
          <input
            type="checkbox"
            className="ac-checkbox"
            checked={sortedEntries.length > 0 && tab.selectedPaths.length === sortedEntries.length}
            onChange={() => onToggleAll(tab.id)}
            aria-label="Selecionar todos"
          />
          <button className={`ac-col-btn ${tab.sortField === 'name' ? 'ac-col-active' : ''}`} onClick={() => onSortChange(tab.id, 'name')}>
            Nome {renderSortIcon('name')}
          </button>
          <button className={`ac-col-btn ${tab.sortField === 'size' ? 'ac-col-active' : ''}`} onClick={() => onSortChange(tab.id, 'size')}>
            Tamanho {renderSortIcon('size')}
          </button>
          <button className={`ac-col-btn ac-col-hide-sm ${tab.sortField === 'modifiedMs' ? 'ac-col-active' : ''}`} onClick={() => onSortChange(tab.id, 'modifiedMs')}>
            Modificado em {renderSortIcon('modifiedMs')}
          </button>
          <button className={`ac-col-btn ac-col-hide-sm ${tab.sortField === 'extension' ? 'ac-col-active' : ''}`} onClick={() => onSortChange(tab.id, 'extension')}>
            Tipo {renderSortIcon('extension')}
          </button>
        </div>
      )}

      <div
        className="ac-list"
        onScroll={(e) => {
          setScrollTop(e.currentTarget.scrollTop);
          setViewportHeight(e.currentTarget.clientHeight);
        }}
      >
        {tab.error && <div style={{ color: '#f87171', padding: 12 }}>{tab.error}</div>}
        {!tab.error && sortedEntries.length === 0 && (
          <div style={{ color: 'var(--text-muted)', padding: 16 }}>Pasta vazia ou nenhum item encontrado.</div>
        )}
        {tab.viewMode === 'grid' ? (
          <div className="ac-grid">
            {sortedEntries.map((entry) => {
              const selected = tab.selectedPaths.includes(entry.path);
              return (
                <div
                  key={entry.path}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/atlascraft-path', entry.path)}
                  className={`ac-grid-card ${selected ? 'ac-grid-card-selected' : ''}`}
                  onClick={(e) => onSelectEntry(tab.id, entry, e.ctrlKey || e.metaKey, e.shiftKey)}
                  onDoubleClick={() => onOpenEntry(tab.id, entry)}
                  onContextMenu={(e) => onContextMenu(e, tab.id, entry)}
                >
                  <EntryThumb entry={entry} size={36} />
                  <span style={{ fontSize: 12, textAlign: 'center', wordBreak: 'break-word', maxWidth: '100%' }}>
                    {entry.name}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {topPad > 0 && <div style={{ height: topPad }} />}
            {visibleEntries.map((entry) => {
              const selected = tab.selectedPaths.includes(entry.path);
              const isDiff = diffPaths?.has(entry.path);
              return (
                <div
                  key={entry.path}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/atlascraft-path', entry.path)}
                  className={`ac-row ${selected ? 'ac-row-selected' : ''} ${isDiff ? 'ac-row-diff' : ''}`}
                  style={{ height: rowHeight }}
                  onClick={(e) => onSelectEntry(tab.id, entry, e.ctrlKey || e.metaKey, e.shiftKey)}
                  onDoubleClick={() => onOpenEntry(tab.id, entry)}
                  onContextMenu={(e) => onContextMenu(e, tab.id, entry)}
                >
                  <input
                    type="checkbox"
                    className="ac-checkbox"
                    checked={selected}
                    onChange={() => {}}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEntry(tab.id, entry, true, false);
                    }}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <EntryThumb entry={entry} size={17} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entry.name}
                    </span>
                  </div>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'right' }}>
                    {entry.isDir ? '—' : formatBytes(entry.size)}
                  </span>
                  <span className="ac-col-hide-sm" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    {formatDate(entry.modifiedMs)}
                  </span>
                  <span className="ac-col-hide-sm" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    {formatFriendlyType(entry.isDir, entry.extension)}
                  </span>
                </div>
              );
            })}
            {bottomPad > 0 && <div style={{ height: bottomPad }} />}
          </>
        )}
      </div>
    </section>
  );
}
