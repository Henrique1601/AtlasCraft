import type { FsEntry } from '../types/fs';
import { formatBytes, formatDate } from '../utils/format';

interface PreviewPanelProps {
  selectedEntry: FsEntry | null;
  selectedCount: number;
  previewImage: string;
  previewText: string;
}

export function PreviewPanel({ selectedEntry, selectedCount, previewImage, previewText }: PreviewPanelProps) {
  return (
    <aside className="ac-preview">
      <div style={{ fontWeight: 600 }}>Preview</div>
      {!selectedEntry && <div style={{ color: 'var(--text-muted)' }}>Selecione um arquivo.</div>}
      {selectedEntry && (
        <>
          <div style={{ wordBreak: 'break-all', fontWeight: 500 }}>{selectedEntry.name}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
            {selectedEntry.isDir ? 'Diretório' : `Tamanho: ${formatBytes(selectedEntry.size)}`}
            {selectedCount > 1 ? ` · ${selectedCount} selecionados` : ''}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>
            Modificado: {formatDate(selectedEntry.modifiedMs)}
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
  );
}
