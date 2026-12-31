import { AI_DISPLAY_FALLBACK } from './config.js';

export function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function isValidIsoDate(value) {
  return typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value));
}

export function displayName(name) {
  const value = typeof name === 'string' ? name.trim() : '';
  return value || AI_DISPLAY_FALLBACK;
}

export function customName(name) {
  return typeof name === 'string' ? name.trim() : '';
}

export function formatDateOnly(value) {
  if (!isValidIsoDate(value)) return '';
  const date = new Date(value);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function collapseWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

export function clampText(value, max = 80) {
  const chars = Array.from(String(value ?? ''));
  if (chars.length <= max) return chars.join('');
  return `${chars.slice(0, max).join('')}…`;
}

export function titleFromText(text, max = 22) {
  const clean = collapseWhitespace(text);
  if (!clean) return '新对话';
  return clampText(clean, max);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function formatRelativeTime(value) {
  if (!isValidIsoDate(value)) return '';
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return '昨天';
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatFullTime(value) {
  if (!isValidIsoDate(value)) return '';
  const date = new Date(value);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function localDateOnly(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function localTimeOnly(date = new Date()) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatClockContext(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const hour = date.getHours();
  const minute = date.getMinutes();
  const period =
    hour < 5
      ? '凌晨'
      : hour < 9
        ? '早上'
        : hour < 12
          ? '上午'
          : hour < 14
            ? '中午'
            : hour < 18
              ? '下午'
              : hour < 23
                ? '晚上'
                : '深夜';
  let timeZone = '';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timeZone = '';
  }
  const zone = timeZone ? `，${timeZone}` : '';
  return `现在是本地时间 ${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[date.getDay()]} ${pad2(hour)}:${pad2(minute)}（${period}${zone}）。`;
}

function parseHexColor(value) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || '').trim());
  if (!match) return null;
  const number = Number.parseInt(match[1], 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

function rgbToHex([red, green, blue]) {
  const channel = (value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

export function isDarkColor(value) {
  const rgb = parseHexColor(value);
  if (!rgb) return false;
  const [red, green, blue] = rgb;
  return (red * 299 + green * 587 + blue * 114) / 1000 < 150;
}

export function readableInk(value, dark = '#3e3430', light = '#fffaf4') {
  return isDarkColor(value) ? light : dark;
}

export function mixHexColors(value, target, amount) {
  const sourceRgb = parseHexColor(value);
  const targetRgb = parseHexColor(target);
  if (!sourceRgb || !targetRgb) return value;
  const ratio = Math.max(0, Math.min(1, amount));
  return rgbToHex(
    sourceRgb.map((channel, index) => channel + (targetRgb[index] - channel) * ratio),
  );
}

function colorYiq(value) {
  const rgb = parseHexColor(value);
  if (!rgb) return 255;
  const [red, green, blue] = rgb;
  return (red * 299 + green * 587 + blue * 114) / 1000;
}

export function ensureLightColor(value, minYiq = 225) {
  let color = value;
  let guard = 0;
  while (colorYiq(color) < minYiq && guard < 24) {
    color = mixHexColors(color, '#ffffff', 0.08);
    guard += 1;
  }
  return color;
}

export function ensureDarkColor(value, maxYiq = 125) {
  let color = value;
  let guard = 0;
  while (colorYiq(color) > maxYiq && guard < 24) {
    color = mixHexColors(color, '#000000', 0.08);
    guard += 1;
  }
  return color;
}

export function hexToRgba(value, alpha = 1) {
  const rgb = parseHexColor(value);
  if (!rgb) return '';
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isTimeOnly(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function parseLocalDateOnly(value) {
  if (!isDateOnly(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function parseLocalDateTime(dateOnly, timeOnly = '') {
  const date = parseLocalDateOnly(dateOnly);
  if (!date) return null;
  if (isTimeOnly(timeOnly)) {
    const [hour, minute] = timeOnly.split(':').map(Number);
    date.setHours(hour, minute, 0, 0);
  }
  return date;
}

export function daysUntilDate(value, from = new Date()) {
  const target = parseLocalDateOnly(value);
  if (!target) return null;
  const base = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

export function formatCountdownRemaining(dateOnly, timeOnly = '', now = new Date()) {
  if (!isDateOnly(dateOnly)) return '';
  if (!isTimeOnly(timeOnly)) {
    const days = daysUntilDate(dateOnly, now);
    if (days === null) return '';
    if (days === 0) return '今天';
    if (days > 0) return `还有 ${days} 天`;
    return `已经过了 ${Math.abs(days)} 天`;
  }
  const target = parseLocalDateTime(dateOnly, timeOnly);
  if (!target) return '';
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const diff = target.getTime() - now.getTime();
  const elapsed = Math.abs(diff);
  const days = Math.floor(elapsed / day);
  const hours = Math.floor((elapsed % day) / hour);
  const minutes = Math.floor((elapsed % hour) / minute);
  if (diff < 0) {
    if (days > 0) return `已经过了 ${days} 天${hours ? ` ${hours} 小时` : ''}`;
    if (hours > 0) return `已经过了 ${hours} 小时${minutes ? ` ${minutes} 分` : ''}`;
    return '已经到了';
  }
  if (days > 0) return `还有 ${days} 天${hours ? ` ${hours} 小时` : ''}`;
  if (hours > 0) return `还有 ${hours} 小时${minutes ? ` ${minutes} 分` : ''}`;
  if (minutes > 0) return `还有 ${minutes} 分钟`;
  return '马上到了';
}

export function fileDateStamp(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
