import { Info } from 'lucide-react';
import { getMediaAssetUrl } from '../services/fsClient';
import type { FsEntry } from '../types/fs';
import { formatBytes, formatDate } from '../utils/format';

interface PreviewPanelProps {
  selectedEntry: FsEntry | null;
  selectedCount: number;
  previewImage: string;
  previewText: string;
  onOpenProperties: (entry: FsEntry) => void;
}

const CODE_EXTS = new Set(['rs', 'ts', 'tsx', 'js', 'jsx', 'json', 'toml', 'css', 'html', 'py', 'md']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov']);

export function PreviewPanel({
  selectedEntry,
  selectedCount,
  previewImage,
  previewText,
  onOpenProperties,
}: PreviewPanelProps) {
  const ext = selectedEntry?.extension ?? '';
  const isCode = CODE_EXTS.has(ext);
  const isAudio = AUDIO_EXTS.has(ext);
  const isVideo = VIDEO_EXTS.has(ext);
  const isPdf = ext === 'pdf';
  const mediaUrl = selectedEntry && (isAudio || isVideo || isPdf) ? getMediaAssetUrl(selectedEntry.path) : '';

  return (
    <aside className="ac-preview">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600 }}>Inspetor</span>
        {selectedEntry && (
          <button
            className="ac-icon-btn"
            onClick={() => onOpenProperties(selectedEntry)}
            title="Propriedades e SHA-256 (Alt+Enter)"
            aria-label="Propriedades"
          >
            <Info size={14} />
          </button>
        )}
      </div>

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

          {isAudio && mediaUrl && <audio controls src={mediaUrl} style={{ width: '100%' }} />}

          {isVideo && mediaUrl && (
            <video controls src={mediaUrl} style={{ width: '100%', maxHeight: 220, borderRadius: 6 }} />
          )}

          {isPdf && mediaUrl && (
            <iframe title={selectedEntry.name} src={mediaUrl} style={{ width: '100%', height: 260, border: 0, borderRadius: 6 }} />
          )}

          {previewText && (
            <pre
              style={{
                margin: 0,
                whiteSpace: 'pre-wrap',
                fontSize: 11.5,
                lineHeight: 1.45,
                fontFamily: isCode ? 'Consolas, "Cascadia Code", monospace' : 'inherit',
                background: isCode ? 'var(--bg-base)' : 'transparent',
                padding: isCode ? 8 : 0,
                borderRadius: 6,
                color: '#d4d4d8',
              }}
            >
              {previewText}
            </pre>
          )}
        </>
      )}
    </aside>
  );
}
