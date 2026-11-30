import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, File, FileCode, FileImage, FileText, Folder, Plus, RefreshCw, Search, X } from 'lucide-react';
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
  onNavigateUp: (tab: TabState) => void;
  onFilterChange: (tabId: string, filter: string) => void;
  onSortChange: (tabId: string, field: SortField) => void;
  onSelectEntry: (tabId: string, entry: FsEntry, multi: boolean, range: boolean) => void;
  onOpenEntry: (tabId: string, entry: FsEntry) => void;
  onContextMenu: (e: React.MouseEvent, tabId: string, entry: FsEntry) => void;
}

function getFileIcon(entry: FsEntry) {
  if (entry.isDir) return <Folder size={15} color="#818cf8" />;
  const ext = entry.extension;
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'].includes(ext)) return <FileImage size={15} color="#34d399" />;
  if (['ts', 'tsx', 'js', 'rs', 'py', 'json', 'toml', 'css', 'html'].includes(ext)) return <FileCode size={15} color="#fbbf24" />;
  if (['md', 'txt', 'log'].includes(ext)) return <FileText size={15} color="#60a5fa" />;
  return <File size={15} color="#a1a1aa" />;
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
  onNavigateUp,
  onFilterChange,
  onSortChange,
  onSelectEntry,
  onOpenEntry,
  onContextMenu,
}: FilePaneProps) {
  const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const [addressDraft, setAddressDraft] = useState(tab.path);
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

  const renderSortIcon = (field: SortField) => {
    if (tab.sortField !== field) return null;
    return tab.sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />;
  };

  return (
    <section
      className={`ac-pane ${isActive ? 'ac-pane-active' : ''}`}
      onClick={onActivatePane}
      data-testid={`pane-${paneId}`}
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
        <button onClick={() => onNavigateUp(tab)} className="ac-btn" style={{ padding: '4px 8px' }} title="Subir diretório (Backspace)">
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
            style={{ background: 'transparent', border: 0, outline: 'none', width: 95 }}
          />
        </div>
        <button onClick={() => onNavigate(tab.id, tab.path)} title="Atualizar" style={{ padding: 4 }}>
          <RefreshCw size={14} />
        </button>
      </div>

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

      <div className="ac-list">
        {tab.error && <div style={{ color: '#f87171', padding: 12 }}>{tab.error}</div>}
        {!tab.error && sortedEntries.length === 0 && (
          <div style={{ color: 'var(--text-muted)', padding: 16 }}>Pasta vazia ou nenhum item encontrado.</div>
        )}
        {sortedEntries.map((entry) => {
          const selected = tab.selectedPaths.includes(entry.path);
          return (
            <div
              key={entry.path}
              className={`ac-row ${selected ? 'ac-row-selected' : ''}`}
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
      </div>
    </section>
  );
}
