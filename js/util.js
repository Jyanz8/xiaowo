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

export function fileDateStamp(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
