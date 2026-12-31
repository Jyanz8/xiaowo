import { collapseWhitespace } from './util.js';

const MAX_EPUB_BYTES = 80 * 1024 * 1024;
const MAX_CHAPTERS = 600;
const MAX_IMAGE_DATA_URL_CHARS = 1_600_000;
const MAX_BOOK_IMAGE_CHARS = 8_000_000;
const MAX_COVER_DATA_URL_CHARS = 2_000_000;

const CHAPTER_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'div',
  'section',
  'article',
  'span',
  'br',
  'hr',
  'blockquote',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'em',
  'strong',
  'b',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'small',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'pre',
  'code',
  'ruby',
  'rt',
  'rp',
];

const CHAPTER_ATTRS = ['src', 'alt', 'title', 'colspan', 'rowspan', 'start', 'type', 'reversed'];

function clampNumber(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

export function bookProgressPercent(book) {
  const total = Array.isArray(book && book.chapters) ? book.chapters.length : 0;
  if (!total) return 0;
  const chapter = clampNumber(book.currentChapter, 0, total - 1);
  const scroll = clampNumber(book.chapterScroll, 0, 1);
  return Math.min(100, Math.round(((chapter + scroll) / total) * 100));
}

export function formatReadingDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  if (total === 0) return '0 分钟';
  if (total < 60) return '不到 1 分钟';
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
}

export function bookChapterTitle(book, index) {
  const chapter = book && Array.isArray(book.chapters) ? book.chapters[index] : null;
  return chapter && chapter.title ? chapter.title : '';
}

export function bookChapterPlainText(
  book,
  index,
  { maxChars = 18000, focusText = '', maxFraction = 1 } = {},
) {
  const chapter = book && Array.isArray(book.chapters) ? book.chapters[index] : null;
  if (!chapter) return '';
  let text = '';
  if (typeof document !== 'undefined') {
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-100000px;top:0;width:600px;';
    holder.innerHTML = chapter.html || '';
    document.body.append(holder);
    text = holder.innerText || holder.textContent || '';
    holder.remove();
  } else {
    text = String(chapter.html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, '');
  }
  const clean = text
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const query = collapseWhitespace(focusText);
  let focusIndex = -1;
  if (query) {
    focusIndex = collapseWhitespace(clean).toLowerCase().indexOf(query.toLowerCase());
  }
  const fraction = Math.max(0, Math.min(1, Number(maxFraction) || 0));
  let allowed = maxChars ? Math.min(clean.length, maxChars) : clean.length;
  if (fraction < 1) {
    const focusEnd = focusIndex >= 0 ? focusIndex + query.length + 700 : 0;
    allowed = Math.min(
      clean.length,
      Math.max(Math.floor(clean.length * fraction), 900, focusEnd),
    );
    if (maxChars) allowed = Math.min(allowed, maxChars);
  }
  if (clean.length <= allowed) return clean;
  if (focusIndex > allowed * 0.55) {
    const start = Math.max(0, focusIndex - Math.floor(allowed * 0.35));
    return `${clean.slice(start, start + allowed)}…`;
  }
  return `${clean.slice(0, allowed)}…`;
}

function mimeFromPath(path) {
  const extension = String(path || '').split('.').pop().toLowerCase();
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  if (extension === 'gif') return 'image/gif';
  if (extension === 'svg') return 'image/svg+xml';
  if (extension === 'bmp') return 'image/bmp';
  return 'image/jpeg';
}

function decodeZipPath(value) {
  let path = String(value || '').split('#')[0].split('?')[0].trim();
  if (!path) return '';
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path when an EPUB uses malformed percent-escapes.
  }
  return path.replace(/\\/g, '/').replace(/^\.\//, '');
}

function zipDirectory(path) {
  const clean = decodeZipPath(path);
  const index = clean.lastIndexOf('/');
  return index >= 0 ? clean.slice(0, index) : '';
}

function resolveZipPath(baseDirectory, relativePath) {
  const relative = decodeZipPath(relativePath);
  if (!relative) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(relative)) return '';
  const stack = relative.startsWith('/')
    ? []
    : String(baseDirectory || '')
        .split('/')
        .filter(Boolean);
  for (const part of relative.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function byLocalName(root, name) {
  if (!root) return [];
  if (typeof root.getElementsByTagNameNS === 'function') {
    const namespaced = [...root.getElementsByTagNameNS('*', name)];
    if (namespaced.length) return namespaced;
  }
  return [...root.getElementsByTagName(name)];
}

function textOf(element) {
  return element && element.textContent ? element.textContent.replace(/\s+/g, ' ').trim() : '';
}

function firstHeading(doc) {
  const heading = doc.querySelector('h1, h2, h3, h4');
  return heading ? textOf(heading).slice(0, 120) : '';
}

async function imageDataUrl(entry, path, maxChars) {
  if (!entry) return '';
  try {
    const base64 = await entry.async('base64');
    if (!base64 || base64.length > maxChars) return '';
    return `data:${mimeFromPath(path)};base64,${base64}`;
  } catch {
    return '';
  }
}

async function resolveImagesInChapter({
  body,
  chapterPath,
  zip,
  imageBudget,
}) {
  const images = [...body.querySelectorAll('img')];
  for (const image of images) {
    const source = image.getAttribute('src') || '';
    if (!source) {
      image.remove();
      continue;
    }
    if (/^data:image\//i.test(source)) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(source)) {
      image.remove();
      continue;
    }
    const path = resolveZipPath(zipDirectory(chapterPath), source);
    const entry = path ? zip.file(path) : null;
    if (!entry) {
      image.remove();
      continue;
    }
    const dataUrl = await imageDataUrl(entry, path, MAX_IMAGE_DATA_URL_CHARS);
    if (!dataUrl || imageBudget.used + dataUrl.length > MAX_BOOK_IMAGE_CHARS) {
      image.remove();
      continue;
    }
    imageBudget.used += dataUrl.length;
    image.setAttribute('src', dataUrl);
    image.removeAttribute('srcset');
    image.removeAttribute('sizes');
  }
}

function sanitizeChapter(doc, body, zip, chapterPath, imageBudget) {
  body
    .querySelectorAll('script, style, iframe, object, embed, svg, canvas, form, input, button, nav')
    .forEach((element) => element.remove());
  body.querySelectorAll('a').forEach((element) => {
    element.removeAttribute('href');
    element.removeAttribute('target');
  });
  return resolveImagesInChapter({ body, chapterPath, zip, imageBudget }).then(() => {
    const html = globalThis.DOMPurify.sanitize(body.innerHTML, {
      ALLOWED_TAGS: CHAPTER_TAGS,
      ALLOWED_ATTR: CHAPTER_ATTRS,
      ALLOW_DATA_ATTR: false,
      FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'svg', 'canvas', 'form'],
    });
    const title = firstHeading(doc) || textOf(doc.querySelector('title')) || '未命名章节';
    return { title: title.slice(0, 120), html: html.trim() };
  });
}

export async function parseEpubFile(file) {
  if (!file) throw new Error('没有选择 EPUB 文件。');
  if (file.size > MAX_EPUB_BYTES) throw new Error('这本 EPUB 太大了，先限制在 80MB 以内。');
  if (!/\.epub$/i.test(file.name || '')) throw new Error('请选择 .epub 格式的电子书。');
  if (!globalThis.JSZip) throw new Error('EPUB 解析组件没有加载。');
  if (!globalThis.DOMPurify) throw new Error('网页内容清理组件没有加载。');

  let zip;
  try {
    zip = await globalThis.JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('打不开这个 EPUB 文件，可能文件损坏了。');
  }

  let opfPath = '';
  const containerEntry = zip.file('META-INF/container.xml');
  if (containerEntry) {
    try {
      const xmlText = await containerEntry.async('string');
      const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
      const rootfile = byLocalName(xml, 'rootfile')[0];
      opfPath = rootfile ? decodeZipPath(rootfile.getAttribute('full-path')) : '';
    } catch {
      opfPath = '';
    }
  }
  if (!opfPath) {
    opfPath = Object.keys(zip.files).find((name) => /\.opf$/i.test(name)) || '';
  }
  const opfEntry = opfPath ? zip.file(opfPath) : null;
  if (!opfEntry) throw new Error('这本 EPUB 找不到目录文件，打不开。');

  let opf;
  try {
    opf = new DOMParser().parseFromString(await opfEntry.async('string'), 'application/xml');
  } catch {
    throw new Error('这本 EPUB 的目录文件损坏了。');
  }
  if (opf.getElementsByTagName('parsererror').length) {
    throw new Error('这本 EPUB 的目录文件看不懂。');
  }

  const opfDirectory = zipDirectory(opfPath);
  const titleFromOpf = textOf(byLocalName(opf, 'title')[0]);
  const authorFromOpf = textOf(byLocalName(opf, 'creator')[0]);
  const title = (titleFromOpf || file.name.replace(/\.epub$/i, '')).slice(0, 120).trim();
  const author = authorFromOpf.slice(0, 100).trim();

  const items = byLocalName(opf, 'item');
  const manifest = new Map();
  let coverId = '';
  for (const item of items) {
    const id = item.getAttribute('id') || '';
    const href = item.getAttribute('href') || '';
    if (!id || !href) continue;
    const properties = item.getAttribute('properties') || '';
    const mediaType = item.getAttribute('media-type') || '';
    const path = resolveZipPath(opfDirectory, href);
    if (!path) continue;
    manifest.set(id, { path, mediaType, properties });
    if (properties.split(/\s+/).includes('cover-image')) coverId = id;
  }
  if (!coverId) {
    const metaCover = byLocalName(opf, 'meta').find(
      (meta) => (meta.getAttribute('name') || '').toLowerCase() === 'cover',
    );
    if (metaCover) coverId = metaCover.getAttribute('content') || '';
  }

  let cover = '';
  if (coverId && manifest.has(coverId)) {
    const coverPath = manifest.get(coverId).path;
    cover = await imageDataUrl(zip.file(coverPath), coverPath, MAX_COVER_DATA_URL_CHARS);
  }

  const spineEntries = byLocalName(opf, 'itemref')
    .map((itemref) => manifest.get(itemref.getAttribute('idref') || ''))
    .filter(Boolean)
    .slice(0, MAX_CHAPTERS);
  if (!spineEntries.length) throw new Error('这本 EPUB 里没有读到章节。');

  const chapters = [];
  const imageBudget = { used: 0 };
  for (let index = 0; index < spineEntries.length; index += 1) {
    const entry = spineEntries[index];
    if (!/html|xml/i.test(entry.mediaType || '') && !/\.(xhtml|html|htm)$/i.test(entry.path)) {
      continue;
    }
    const chapterEntry = zip.file(entry.path);
    if (!chapterEntry) continue;
    let xhtml;
    try {
      xhtml = await chapterEntry.async('string');
    } catch {
      continue;
    }
    let doc;
    try {
      doc = new DOMParser().parseFromString(xhtml, 'text/html');
    } catch {
      continue;
    }
    const body = doc.body;
    if (!body) continue;
    const chapter = await sanitizeChapter(doc, body, zip, entry.path, imageBudget);
    if (!chapter.html || !chapter.html.replace(/<[^>]*>/g, '').trim()) {
      if (!chapter.html.includes('<img')) continue;
    }
    chapters.push({ title: chapter.title || `第 ${chapters.length + 1} 节`, html: chapter.html });
  }

  if (!chapters.length) throw new Error('这本 EPUB 里没有能显示的章节。');
  return {
    title: title || '没有名字的书',
    author,
    cover,
    chapters,
  };
}
