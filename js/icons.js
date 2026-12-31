const wrap = (paths) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  menu: wrap('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  plus: wrap('<path d="M12 5v14M5 12h14"/>'),
  settings: wrap('<path d="M4 7h16M4 17h16"/><path d="M9 4v6M15 14v6"/>'),
  send: wrap('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  stop: wrap('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>'),
  eye: wrap(
    '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  ),
  eyeOff: wrap(
    '<path d="M3 3l18 18M10.6 5.7A10.6 10.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.2 7.2A17.6 17.6 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.4 0 2.7-.3 3.9-.8"/><path d="M9.8 9.9a3 3 0 0 0 4.2 4.2"/>',
  ),
  more: wrap(
    '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  ),
  bookmark: wrap('<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2L5.5 20.5v-16a1 1 0 0 1 1-1Z"/>'),
  phone: wrap(
    '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10 5.5h4"/><path d="M11 18.5h2"/>',
  ),
  moments: wrap(
    '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="9.5" r="1.5"/><path d="M5 17l4.5-4 3 2.5 2.5-2 4 3.5"/>',
  ),
  calendar: wrap(
    '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
  ),
  hourglass: wrap(
    '<path d="M6 3.5h12M6 20.5h12M7 3.5c0 4 5 5.5 5 8.5s-5 4.5-5 8.5M17 3.5c0 4-5 5.5-5 8.5s5 4.5 5 8.5"/>',
  ),
  book: wrap(
    '<path d="M3.5 5.5c2.8-.8 5.5-.3 8.5 1.5v12c-3-1.8-5.7-2.3-8.5-1.5z"/><path d="M20.5 5.5c-2.8-.8-5.5-.3-8.5 1.5v12c3-1.8 5.7-2.3 8.5-1.5z"/>',
  ),
  back: wrap('<path d="M15 5l-7 7 7 7"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
  attach: wrap(
    '<path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.4-8.4a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.6 1.6 0 0 1-2.2-2.2l7.2-7.2"/>',
  ),
  camera: wrap(
    '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>',
  ),
  search: wrap('<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5L20 20"/>'),
  chat: wrap(
    '<path d="M4 5.5h16v10H9l-5 4v-14Z"/><path d="M8 9.5h8M8 12.5h5"/>',
  ),
  folder: wrap('<path d="M3.5 6.5h6l1.8 2h9.2v10H3.5z"/>'),
  file: wrap(
    '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 13h6M9 16h4"/>',
  ),
};

export function applyIcon(element, name) {
  const svg = ICONS[name];
  if (element && svg) element.innerHTML = svg;
}
