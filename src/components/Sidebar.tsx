import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  Command,
  Eye,
  Folder,
  HardDrive,
  Home,
  Image,
  Info,
  Monitor,
  Music,
  PanelLeftClose,
  Search,
  Settings,
  Tag,
  Trash2,
  Upload,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import type { DriveInfo, QuickAccessItem } from '../types/fs';
import { formatBytes } from '../utils/format';

interface SidebarProps {
  width: number;
  onResizeWidth: (nextWidth: number) => void;
  profileName: string;
  profiles: string[];
  onSwitchProfile: (name: string) => void;
  onCreateProfile: (name: string) => void;
  onDuplicateProfile: () => void;
  onRenameProfile: (newName: string) => void;
  activePath: string;
  activeTag: string | null;
  onSelectTag: (tag: string) => void;
  quickAccess: QuickAccessItem[];
  drives: DriveInfo[];
  favorites: string[];
  cloudRemotes: string[];
  dropzoneItems: string[];
  onDropToDropzone: (path: string) => void;
  onClearDropzone: () => void;
  onCopyDropzoneHere: () => void;
  onNavigate: (path: string) => void;
  onCollapse: () => void;
  onOpenSearch: () => void;
  onOpenPalette: () => void;
  onTogglePreview: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

function getLocalIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes('início') || lower.includes('usuário')) return <Home size={14} />;
  if (lower.includes('trabalho')) return <Monitor size={14} />;
  if (lower.includes('imagens')) return <Image size={14} />;
  if (lower.includes('músicas')) return <Music size={14} />;
  if (lower.includes('vídeos')) return <Video size={14} />;
  return <Folder size={14} />;
}

export function Sidebar({
  width,
  onResizeWidth,
  profileName,
  profiles,
  onSwitchProfile,
  onCreateProfile,
  onDuplicateProfile,
  onRenameProfile,
  activePath,
  activeTag,
  onSelectTag,
  quickAccess,
  drives,
  favorites,
  cloudRemotes,
  dropzoneItems,
  onDropToDropzone,
  onClearDropzone,
  onCopyDropzoneHere,
  onNavigate,
  onCollapse,
  onOpenSearch,
  onOpenPalette,
  onTogglePreview,
  onOpenSettings,
  onOpenAbout,
}: SidebarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showProfilesSub, setShowProfilesSub] = useState(false);
  const [sections, setSections] = useState({ locais: true, favoritos: true, etiquetas: false, unidades: true });
  const [dropActive, setDropActive] = useState(false);
  const draggingRef = useRef(false);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const clamped = Math.max(185, Math.min(340, e.clientX));
      onResizeWidth(clamped);
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [onResizeWidth]);

  useEffect(() => {
    const close = () => setDropdownOpen(false);
    if (dropdownOpen) window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [dropdownOpen]);

  const toggleSection = (key: keyof typeof sections) =>
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="ac-sidebar-wrap" style={{ width }}>
      <aside className="ac-sidebar">
        <div className="ac-sidebar-top">
          <button
            className="ac-profile-btn"
            onClick={(e) => {
              e.stopPropagation();
              setDropdownOpen((v) => !v);
            }}
            aria-label="Menu do Perfil"
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
              <span className="ac-avatar">{profileName.charAt(0).toUpperCase()}</span>
              <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profileName}
              </span>
            </span>
            <ChevronDown size={13} color="#8b8d94" />
          </button>

          <div className="ac-icon-pill">
            <button className="ac-icon-btn" onClick={onOpenSearch} title="Pesquisa (Ctrl+K)" aria-label="Pesquisar">
              <Search size={13} />
            </button>
            <button className="ac-icon-btn" onClick={onOpenPalette} title="Paleta de Comandos (Ctrl+Shift+P)" aria-label="Comandos">
              <Command size={13} />
            </button>
          </div>

          <button className="ac-icon-btn" onClick={onCollapse} title="Recolher Sidebar (Ctrl+Alt+B)" aria-label="Recolher Sidebar">
            <PanelLeftClose size={14} />
          </button>

          {dropdownOpen && (
            <div className="ac-dropdown" onClick={(e) => e.stopPropagation()}>
              <button className="ac-dropdown-item" onClick={() => setShowProfilesSub((v) => !v)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={14} color="#8b8d94" />
                  <span>
                    <div>Perfis</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Alternar perfil ativo</div>
                  </span>
                </span>
                <ChevronRight size={13} color="#8b8d94" />
              </button>

              {showProfilesSub && (
                <div style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {profiles.map((p) => (
                    <button
                      key={p}
                      className="ac-dropdown-item"
                      onClick={() => {
                        onSwitchProfile(p);
                        setDropdownOpen(false);
                      }}
                    >
                      <span>{p}</span>
                      {p === profileName && <span style={{ color: '#60a5fa', fontSize: 11 }}>Ativo</span>}
                    </button>
                  ))}
                  <button
                    className="ac-dropdown-item"
                    style={{ color: '#60a5fa' }}
                    onClick={() => {
                      const next = `Perfil ${profiles.length + 1}`;
                      onCreateProfile(next);
                      setDropdownOpen(false);
                    }}
                  >
                    + Novo Perfil
                  </button>
                  <button
                    className="ac-dropdown-item"
                    onClick={() => {
                      onDuplicateProfile();
                      setDropdownOpen(false);
                    }}
                  >
                    Duplicar "{profileName}"
                  </button>
                  <button
                    className="ac-dropdown-item"
                    onClick={() => {
                      onRenameProfile(`${profileName} 2`);
                      setDropdownOpen(false);
                    }}
                  >
                    Renomear "{profileName}"
                  </button>
                </div>
              )}

              <div className="ac-dropdown-sep" />

              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onCollapse(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <PanelLeftClose size={14} color="#8b8d94" />
                  <span>Recolher</span>
                </span>
                <kbd className="ac-kbd">Ctrl+Alt+B</kbd>
              </button>
              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onOpenSettings(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Settings size={14} color="#8b8d94" />
                  <span>Configurações</span>
                </span>
                <kbd className="ac-kbd">Ctrl+,</kbd>
              </button>
              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onOpenSearch(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Search size={14} color="#8b8d94" />
                  <span>Abrir Barra 'Ir para'</span>
                </span>
                <kbd className="ac-kbd">Ctrl+K</kbd>
              </button>
              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onOpenPalette(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Zap size={14} color="#8b8d94" />
                  <span>Paleta de Comandos</span>
                </span>
                <kbd className="ac-kbd">Ctrl+Shift+P</kbd>
              </button>
              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onTogglePreview(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Eye size={14} color="#8b8d94" />
                  <span>Alternar Inspetor</span>
                </span>
                <kbd className="ac-kbd">Ctrl+I</kbd>
              </button>

              <div className="ac-dropdown-sep" />

              <button className="ac-dropdown-item" onClick={() => { setDropdownOpen(false); onOpenAbout(); }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Info size={14} color="#8b8d94" />
                  <span>Sobre</span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* LOCAIS */}
        <div>
          <button className="ac-section-header" onClick={() => toggleSection('locais')}>
            <span>Locais</span>
            {sections.locais ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
          {sections.locais &&
            quickAccess.map((item) => (
              <button
                key={item.path}
                className={`ac-sidebar-item ${activePath === item.path ? 'ac-sidebar-item-active' : ''}`}
                onClick={() => onNavigate(item.path)}
              >
                {getLocalIcon(item.name)}
                <span>{item.name}</span>
              </button>
            ))}
          {sections.locais && (
            <button className="ac-sidebar-item" onClick={() => onNavigate('shell:RecycleBinFolder')}>
              <Trash2 size={14} />
              <span>Lixeira</span>
            </button>
          )}
        </div>

        {/* FAVORITOS */}
        <div>
          <button className="ac-section-header" onClick={() => toggleSection('favoritos')}>
            <span>Favoritos</span>
            {sections.favoritos ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
          {sections.favoritos &&
            (favorites.length === 0 ? (
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '4px 8px' }}>
                Nenhuma pasta fixada
              </div>
            ) : (
              favorites.map((fav) => (
                <button
                  key={fav}
                  className={`ac-sidebar-item ${activePath === fav ? 'ac-sidebar-item-active' : ''}`}
                  onClick={() => onNavigate(fav)}
                  title={fav}
                >
                  <Folder size={14} color="#8b8d94" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {fav.split('\\').filter(Boolean).pop() || fav}
                  </span>
                </button>
              ))
            ))}
        </div>

        {/* ETIQUETAS */}
        <div>
          <button className="ac-section-header" onClick={() => toggleSection('etiquetas')}>
            <span>Etiquetas</span>
            {sections.etiquetas ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
          {sections.etiquetas && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[
                { name: 'Trabalho', color: '#60a5fa' },
                { name: 'Projetos', color: '#34d399' },
                { name: 'Urgente', color: '#f59e0b' },
              ].map((t) => (
                <button
                  key={t.name}
                  className={`ac-sidebar-item ${activeTag === t.name ? 'ac-sidebar-item-active' : ''}`}
                  onClick={() => onSelectTag(t.name)}
                >
                  <Tag size={13} color={t.color} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* UNIDADES */}
        <div>
          <button className="ac-section-header" onClick={() => toggleSection('unidades')}>
            <span>Unidades</span>
            {sections.unidades ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
          {sections.unidades &&
            drives.map((d) => {
              const usedPct =
                d.totalBytes > 0
                  ? Math.min(100, Math.round(((d.totalBytes - d.freeBytes) / d.totalBytes) * 100))
                  : 0;
              return (
                <button key={d.path} className="ac-drive-card" onClick={() => onNavigate(d.path)}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <HardDrive size={13} color="#8b8d94" />
                      <span>{d.name}</span>
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                      {d.freeBytes > 0 ? `${formatBytes(d.freeBytes)} livres` : ''}
                    </span>
                  </div>
                  {d.totalBytes > 0 && (
                    <div className="ac-drive-bar-bg">
                      <div className="ac-drive-bar-fill" style={{ width: `${usedPct}%` }} />
                    </div>
                  )}
                </button>
              );
            })}
          {sections.unidades &&
            cloudRemotes.map((r) => (
              <button key={r} className="ac-sidebar-item" onClick={() => onNavigate(r)}>
                <Cloud size={14} color="#38bdf8" />
                <span>{r}</span>
              </button>
            ))}
        </div>

        {/* DROPZONE */}
        <div
          className={`ac-dropzone ${dropActive ? 'ac-dropzone-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDropActive(true);
          }}
          onDragLeave={() => setDropActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDropActive(false);
            const p = e.dataTransfer.getData('text/atlascraft-path');
            if (p) onDropToDropzone(p);
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>Dropzone</div>
          {dropzoneItems.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
              <Upload size={13} />
              <span>Solte arquivos aqui e navegue livremente</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12 }}>{dropzoneItems.length} item(ns) retido(s)</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="ac-btn ac-btn-primary" style={{ padding: '3px 8px', fontSize: 11 }} onClick={onCopyDropzoneHere}>
                  Colar aqui
                </button>
                <button className="ac-btn" style={{ padding: '3px 8px', fontSize: 11 }} onClick={onClearDropzone}>
                  Limpar
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
      <div
        className="ac-resize-handle"
        onMouseDown={() => {
          draggingRef.current = true;
        }}
        title="Arraste para ajustar largura da sidebar"
      />
    </div>
  );
}
