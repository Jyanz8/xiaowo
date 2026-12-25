const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'del',
  's',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'hr',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
];

const ALLOWED_ATTR = ['href', 'title', 'start'];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function fallbackHtml(text) {
  return escapeHtml(text).replace(/\r\n/g, '\n').replace(/\n/g, '<br>');
}

function addSafeLinkTargets(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  for (const link of container.querySelectorAll('a[href]')) {
    const href = (link.getAttribute('href') || '').trim();
    if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    } else {
      link.removeAttribute('href');
    }
  }
  return container.innerHTML;
}

export function renderMarkdown(text) {
  const source = String(text ?? '');
  const markedLib = globalThis.marked;
  const purify = globalThis.DOMPurify;

  if (
    !markedLib ||
    typeof markedLib.parse !== 'function' ||
    !purify ||
    typeof purify.sanitize !== 'function'
  ) {
    return fallbackHtml(source);
  }

  let rawHtml;
  try {
    rawHtml = markedLib.parse(source, { gfm: true, breaks: true });
  } catch {
    return fallbackHtml(source);
  }
  if (typeof rawHtml !== 'string') return fallbackHtml(source);

  let cleanHtml;
  try {
    cleanHtml = purify.sanitize(rawHtml, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    });
  } catch {
    return fallbackHtml(source);
  }

  return addSafeLinkTargets(cleanHtml);
}
