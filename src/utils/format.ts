export function formatBytes(bytes: number): string {
  if (bytes === 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(ms: number): string {
  if (!ms) return '—';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatFriendlyType(isDir: boolean, ext: string): string {
  if (isDir) return 'Pasta';
  const e = ext.toLowerCase();
  if (['exe', 'msi', 'bat', 'cmd'].includes(e)) return 'Aplicativo';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(e)) return 'Arquivo Compactado';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'jfif'].includes(e)) return 'Imagem';
  if (['mp4', 'mkv', 'webm', 'mov', 'avi'].includes(e)) return 'Vídeo';
  if (['mp3', 'wav', 'flac', 'ogg', 'm4a'].includes(e)) return 'Áudio';
  if (['pdf', 'doc', 'docx', 'txt', 'md'].includes(e)) return 'Documento';
  if (['rs', 'ts', 'tsx', 'js', 'jsx', 'json', 'py', 'css', 'html', 'toml'].includes(e)) return 'Código';
  return 'Arquivo';
}

export function joinWinPath(base: string, name: string): string {
  return base.endsWith('\\') ? `${base}${name}` : `${base}\\${name}`;
}

export function getParentWinPath(path: string): string | null {
  const cleaned = path.replace(/[\\/]+$/, '');
  const idx = Math.max(cleaned.lastIndexOf('\\'), cleaned.lastIndexOf('/'));
  if (idx <= 1) return null;
  const parent = cleaned.slice(0, idx);
  return parent.endsWith(':') ? `${parent}\\` : parent;
}
