import { Cloud, Folder, HardDrive, Star } from 'lucide-react';
import type { DriveInfo, QuickAccessItem } from '../types/fs';

interface SidebarProps {
  quickAccess: QuickAccessItem[];
  drives: DriveInfo[];
  favorites: string[];
  cloudRemotes: string[];
  onNavigate: (path: string) => void;
}

export function Sidebar({ quickAccess, drives, favorites, cloudRemotes, onNavigate }: SidebarProps) {
  return (
    <aside className="ac-sidebar">
      {favorites.length > 0 && (
        <div>
          <div className="ac-sidebar-title">Favoritos</div>
          {favorites.map((fav) => (
            <button key={fav} className="ac-sidebar-item" onClick={() => onNavigate(fav)} title={fav}>
              <Star size={13} color="#fbbf24" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {fav.split('\\').filter(Boolean).pop() || fav}
              </span>
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="ac-sidebar-title">Acesso Rápido</div>
        {quickAccess.map((item) => (
          <button key={item.path} className="ac-sidebar-item" onClick={() => onNavigate(item.path)}>
            <Folder size={13} color="#818cf8" />
            <span>{item.name}</span>
          </button>
        ))}
      </div>

      <div>
        <div className="ac-sidebar-title">Unidades</div>
        {drives.map((d) => (
          <button key={d.path} className="ac-sidebar-item" onClick={() => onNavigate(d.path)}>
            <HardDrive size={13} />
            <span>{d.name}</span>
          </button>
        ))}
      </div>

      {cloudRemotes.length > 0 && (
        <div>
          <div className="ac-sidebar-title">Nuvem (rclone)</div>
          {cloudRemotes.map((r) => (
            <button key={r} className="ac-sidebar-item" onClick={() => onNavigate(r)}>
              <Cloud size={13} color="#38bdf8" />
              <span>{r}</span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
