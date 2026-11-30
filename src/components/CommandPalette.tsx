import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  commands: PaletteCommand[];
  onClose: () => void;
}

export function CommandPalette({ commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const filtered = commands.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  return (
    <div className="ac-modal-backdrop" onClick={onClose}>
      <div className="ac-modal ac-palette" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
          <Search size={15} color="#818cf8" />
          <input
            autoFocus
            placeholder="Digite um comando..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown' && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp' && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                filtered[activeIdx].run();
                onClose();
              }
            }}
            style={{ flex: 1, background: 'transparent', border: 0, outline: 'none' }}
          />
        </div>
        <div style={{ maxHeight: 280, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filtered.map((cmd, idx) => (
            <button
              key={cmd.id}
              className={`ac-palette-item ${idx === activeIdx ? 'ac-palette-item-active' : ''}`}
              onClick={() => {
                cmd.run();
                onClose();
              }}
            >
              <span>{cmd.label}</span>
              {cmd.shortcut && <kbd className="ac-kbd">{cmd.shortcut}</kbd>}
            </button>
          ))}
          {filtered.length === 0 && (
            <div style={{ color: 'var(--text-muted)', padding: 12 }}>Nenhum comando encontrado.</div>
          )}
        </div>
      </div>
    </div>
  );
}
