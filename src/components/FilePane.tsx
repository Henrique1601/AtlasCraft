import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  File,
  FileCode,
  FileImage,
  FileText,
  Folder,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { FsEntry, PaneId, SortField, TabState } from '../types/fs';
import { formatBytes, formatDate } from '../utils/format';

interface FilePaneProps {
  paneId: PaneId;
  tabs: TabState[];
  activeTabId: string;
  isActive: boolean;
  editingAddress: boolean;
  onStopEditingAddress: () => void;
  onStartEditingAddress: () => void;
  onActivatePane: () => void;
  onSelectTab: (tabId: string) => void;
  onAddTab: () => void;
  onCloseTab: (tabId: string) => void;
  onNavigate: (tabId: string, path: string) => void;
  onBack: (tab: TabState) => void;
  onForward: (tab: TabState) => void;
  onNavigateUp: (tab: TabState) => void;
  onToggleViewMode: (tabId: string) => void;
  onFilterChange: (tabId: string, filter: string) => void;
  onSortChange: (tabId: string, field: SortField) => void;
  onSelectEntry: (tabId: string, entry: FsEntry, multi: boolean, range: boolean) => void;
  onOpenEntry: (tabId: string, entry: FsEntry) => void;
  onContextMenu: (e: React.MouseEvent, tabId: string, entry: FsEntry) => void;
  onDropFromOtherPane: (sourcePath: string, targetDir: string) => void;
}

const ROW_HEIGHT = 28;
const VIRTUALIZE_THRESHOLD = 150;

function getFileIcon(entry: FsEntry, size = 15) {
  if (entry.isDir) return <Folder size={size} color="#818cf8" />;
  const ext = entry.extension;
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) return <FileImage size={size} color="#34d399" />;
  if (['ts', 'tsx', 'js', 'rs', 'py', 'json', 'toml', 'css', 'html'].includes(ext)) return <FileCode size={size} color="#fbbf24" />;
  if (['md', 'txt', 'log'].includes(ext)) return <FileText size={size} color="#60a5fa" />;
  return <File size={size} color="#a1a1aa" />;
}

export function FilePane({
  paneId,
  tabs,
  activeTabId,
  isActive,
  editingAddress,
  onStopEditingAddress,
  onStartEditingAddress,
  onActivatePane,
  onSelectTab,
  onAddTab,
  onCloseTab,
  onNavigate,
  onBack,
  onForward,
  onNavigateUp,
  onToggleViewMode,
  onFilterChange,
  onSortChange,
  onSelectEntry,
  onOpenEntry,
  onContextMenu,
  onDropFromOtherPane,
}: FilePaneProps) {
  const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressDraft, setAddressDraft] = useState(tab.path);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(500);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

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

  const shouldVirtualize = tab.viewMode === 'list' && sortedEntries.length > VIRTUALIZE_THRESHOLD;
  const startIdx = shouldVirtualize ? Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 8) : 0;
  const visibleCount = shouldVirtualize ? Math.ceil(viewportHeight / ROW_HEIGHT) + 16 : sortedEntries.length;
  const visibleEntries = shouldVirtualize
    ? sortedEntries.slice(startIdx, startIdx + visibleCount)
    : sortedEntries;
  const topPad = shouldVirtualize ? startIdx * ROW_HEIGHT : 0;
  const bottomPad = shouldVirtualize
    ? Math.max(0, (sortedEntries.length - (startIdx + visibleEntries.length)) * ROW_HEIGHT)
    : 0;

  const canBack = tab.historyIndex > 0;
  const canForward = tab.historyIndex < tab.history.length - 1;

  const renderSortIcon = (field: SortField) => {
    if (tab.sortField !== field) return null;
    return tab.sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />;
  };

  return (
    <section
      className={`ac-pane ${isActive ? 'ac-pane-active' : ''}`}
      onClick={onActivatePane}
      data-testid={`pane-${paneId}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const sourcePath = e.dataTransfer.getData('text/atlascraft-path');
        if (sourcePath) onDropFromOtherPane(sourcePath, tab.path);
      }}
    >
      <div className="ac-tabs">
        {tabs.map((t) => (
          <div
            key={t.id}
            className={`ac-tab ${t.id === tab.id ? 'ac-tab-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onActivatePane();
              onSelectTab(t.id);
            }}
          >
            <Folder size={13} />
            <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t.path.split('\\').filter(Boolean).pop() || t.path}
            </span>
            {tabs.length > 1 && (
              <button
                aria-label="Fechar aba"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(t.id);
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>
        ))}
        <button aria-label="Nova aba" onClick={onAddTab} style={{ padding: 4, color: 'var(--text-muted)' }}>
          <Plus size={14} />
        </button>
      </div>

      <div className="ac-address-bar">
        <button
          onClick={() => onBack(tab)}
          disabled={!canBack}
          className="ac-btn"
          style={{ padding: '4px 6px', opacity: canBack ? 1 : 0.4 }}
          title="Voltar (Alt+←)"
        >
          <ArrowLeft size={13} />
        </button>
        <button
          onClick={() => onForward(tab)}
          disabled={!canForward}
          className="ac-btn"
          style={{ padding: '4px 6px', opacity: canForward ? 1 : 0.4 }}
          title="Avançar (Alt+→)"
        >
          <ArrowRight size={13} />
        </button>
        <button onClick={() => onNavigateUp(tab)} className="ac-btn" style={{ padding: '4px 7px' }} title="Subir (Backspace)">
          ..
        </button>
        {isActive && editingAddress ? (
          <input
            ref={inputRef}
            aria-label={`Caminho ${paneId}`}
            className="ac-input"
            style={{ flex: 1 }}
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
        <div className="ac-input" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px' }}>
          <Search size={13} color="#a1a1aa" />
          <input
            placeholder="Filtrar..."
            value={tab.filter}
            onChange={(e) => onFilterChange(tab.id, e.target.value)}
            style={{ background: 'transparent', border: 0, outline: 'none', width: 85 }}
          />
        </div>
        <button
          onClick={() => onToggleViewMode(tab.id)}
          className="ac-btn"
          style={{ padding: '4px 6px' }}
          title={tab.viewMode === 'list' ? 'Mudar para Grade' : 'Mudar para Lista'}
        >
          {tab.viewMode === 'list' ? <LayoutGrid size={13} /> : <List size={13} />}
        </button>
        <button onClick={() => onNavigate(tab.id, tab.path)} title="Atualizar" style={{ padding: 4 }}>
          <RefreshCw size={14} />
        </button>
      </div>

      {tab.viewMode === 'list' && (
        <div className="ac-table-header">
          <button className="ac-col-btn" onClick={() => onSortChange(tab.id, 'name')}>
            Nome {renderSortIcon('name')}
          </button>
          <button className="ac-col-btn" onClick={() => onSortChange(tab.id, 'extension')}>
            Tipo {renderSortIcon('extension')}
          </button>
          <button className="ac-col-btn" style={{ justifyContent: 'flex-end' }} onClick={() => onSortChange(tab.id, 'size')}>
            Tamanho {renderSortIcon('size')}
          </button>
          <button className="ac-col-btn" style={{ justifyContent: 'flex-end' }} onClick={() => onSortChange(tab.id, 'modifiedMs')}>
            Modificado {renderSortIcon('modifiedMs')}
          </button>
        </div>
      )}

      <div
        ref={listRef}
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
                  {getFileIcon(entry, 28)}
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
              return (
                <div
                  key={entry.path}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/atlascraft-path', entry.path)}
                  className={`ac-row ${selected ? 'ac-row-selected' : ''}`}
                  style={{ height: ROW_HEIGHT }}
                  onClick={(e) => onSelectEntry(tab.id, entry, e.ctrlKey || e.metaKey, e.shiftKey)}
                  onDoubleClick={() => onOpenEntry(tab.id, entry)}
                  onContextMenu={(e) => onContextMenu(e, tab.id, entry)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    {getFileIcon(entry)}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entry.name}
                    </span>
                  </div>
                  <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                    {entry.isDir ? 'Pasta' : entry.extension || '—'}
                  </span>
                  <span style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: 12 }}>
                    {entry.isDir ? '—' : formatBytes(entry.size)}
                  </span>
                  <span style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: 11 }}>
                    {formatDate(entry.modifiedMs)}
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
