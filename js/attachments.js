const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/heic',
  'image/heif',
  'image/avif',
]);
const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'heic',
  'heif',
  'avif',
]);
const DOCUMENT_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'tif', 'tiff']);
const USER_DATA_EXTENSIONS = new Set([
  'xls',
  'xlsx',
  'txt',
  'md',
  'markdown',
  'csv',
  'json',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'py',
  'java',
  'c',
  'h',
  'cpp',
  'hpp',
  'cs',
  'go',
  'rs',
  'rb',
  'php',
  'html',
  'htm',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'toml',
  'sql',
  'sh',
  'bash',
  'zsh',
  'epub',
  'mobi',
  'svg',
]);

const MIME_EXTENSION_HINTS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
  'image/tiff': 'tiff',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/epub+zip': 'epub',
  'application/json': 'json',
};

function extensionOf(name) {
  const value = String(name || '').trim().toLowerCase();
  const index = value.lastIndexOf('.');
  if (index <= 0 || index === value.length - 1) return '';
  return value.slice(index + 1);
}

export function classifyFile(file) {
  if (!file) return null;
  const name = typeof file.name === 'string' ? file.name : '';
  const mime = typeof file.type === 'string' ? file.type.toLowerCase() : '';
  let extension = extensionOf(name);
  if (!extension && MIME_EXTENSION_HINTS[mime]) extension = MIME_EXTENSION_HINTS[mime];
  if (IMAGE_EXTENSIONS.has(extension) || IMAGE_MIMES.has(mime)) {
    return {
      kind: 'image',
      extension: extension || MIME_EXTENSION_HINTS[mime] || 'jpg',
      purpose: '',
      maxBytes: 32 * 1024 * 1024,
    };
  }
  if (DOCUMENT_EXTENSIONS.has(extension)) {
    return {
      kind: 'file',
      extension,
      purpose: 'text_recognition',
      maxBytes: 100 * 1024 * 1024,
    };
  }
  if (USER_DATA_EXTENSIONS.has(extension) || mime.startsWith('text/')) {
    return {
      kind: 'file',
      extension,
      purpose: 'user_data',
      maxBytes: 32 * 1024 * 1024,
    };
  }
  return null;
}

export function formatFileSize(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return '';
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

export function attachmentPreviewLabel(attachments) {
  const list = Array.isArray(attachments) ? attachments : [];
  const images = list.filter((item) => item && item.kind === 'image');
  const files = list.filter((item) => item && item.kind === 'file');
  const parts = [];
  if (images.length) parts.push(images.length === 1 ? '[图片]' : `[图片 ×${images.length}]`);
  if (files.length) {
    const names = files.map((item) => item.name || '文件').filter(Boolean);
    parts.push(names.join('、'));
  }
  return parts.join(' ');
}

export function attachmentTitle(attachments) {
  const list = Array.isArray(attachments) ? attachments : [];
  const first = list.find((item) => item && (item.name || item.kind === 'image'));
  if (!first) return '';
  if (first.name) return first.name;
  return first.kind === 'image' ? '图片' : '文件';
}

export const IMAGE_ACCEPT = [
  ...Array.from(IMAGE_MIMES),
  ...Array.from(IMAGE_EXTENSIONS).map((extension) => `.${extension}`),
].join(',');

export const FILE_ACCEPT = [
  ...Array.from(DOCUMENT_EXTENSIONS).map((extension) => `.${extension}`),
  ...Array.from(USER_DATA_EXTENSIONS).map((extension) => `.${extension}`),
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/epub+zip',
  'application/json',
  'text/plain',
  'text/markdown',
  'text/csv',
].join(',');

export const ATTACHMENT_ACCEPT = [IMAGE_ACCEPT, FILE_ACCEPT].join(',');
