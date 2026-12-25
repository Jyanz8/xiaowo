import {
  ACTIVE_CONVERSATION_KEY,
  APP_ID,
  DEFAULT_AI_NAME,
  DEFAULT_MODEL,
  EXPORT_VERSION,
  LAST_EXPORT_KEY,
  MODELS,
  SETTINGS_KEY,
} from './config.js';
import { isValidIsoDate, newId, nowIso } from './util.js';

const DB_NAME = 'xiaowo';
const DB_VERSION = 1;
const CONVERSATION_STORE = 'conversations';

let dbPromise = null;

function openDatabase() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('这个浏览器不支持本地存储。'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(CONVERSATION_STORE)) {
          db.createObjectStore(CONVERSATION_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error('打不开本地记录库。'));
      };
      request.onblocked = () => {
        reject(new Error('本地记录库被另一个页面占用了。'));
      };
    });
  }
  return dbPromise;
}

export async function getAllConversations() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CONVERSATION_STORE, 'readonly');
    const request = transaction.objectStore(CONVERSATION_STORE).getAll();
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
    request.onerror = () => reject(request.error || new Error('读取对话失败。'));
  });
}

export async function putConversation(conversation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CONVERSATION_STORE, 'readwrite');
    transaction.objectStore(CONVERSATION_STORE).put(conversation);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('保存对话失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('保存对话被中断。'));
  });
}

export async function removeConversation(id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CONVERSATION_STORE, 'readwrite');
    transaction.objectStore(CONVERSATION_STORE).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('删除对话失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('删除对话被中断。'));
  });
}

export async function replaceAllConversations(conversations) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(CONVERSATION_STORE, 'readwrite');
    const store = transaction.objectStore(CONVERSATION_STORE);
    store.clear();
    for (const conversation of conversations) store.put(conversation);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('导入对话失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('导入对话被中断。'));
  });
}

function isKnownModel(value) {
  return MODELS.some((model) => model.id === value);
}

export function normalizeModel(value) {
  return isKnownModel(value) ? value : DEFAULT_MODEL;
}

function limitText(value, max) {
  return Array.from(String(value ?? '')).slice(0, max).join('');
}

function normalizeSettings(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const name = typeof source.aiName === 'string' ? limitText(source.aiName.trim(), 40) : '';
  return {
    apiKey: typeof source.apiKey === 'string' ? source.apiKey.trim() : '',
    model: normalizeModel(source.model),
    aiName: name || DEFAULT_AI_NAME,
    persona: typeof source.persona === 'string' ? source.persona.slice(0, 8000) : '',
  };
}

export function defaults() {
  return { apiKey: '', model: DEFAULT_MODEL, aiName: DEFAULT_AI_NAME, persona: '' };
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults();
    return normalizeSettings(JSON.parse(raw));
  } catch {
    return defaults();
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}

function readLocalString(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getActiveConversationId() {
  const value = readLocalString(ACTIVE_CONVERSATION_KEY);
  return value || null;
}

export function setActiveConversationId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_CONVERSATION_KEY, id);
    else localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
  } catch {
    // Losing the "last opened" marker is harmless; the records themselves live in IndexedDB.
  }
}

export function getLastExportAt() {
  return readLocalString(LAST_EXPORT_KEY);
}

export function setLastExportAt(value) {
  try {
    if (value) localStorage.setItem(LAST_EXPORT_KEY, value);
    else localStorage.removeItem(LAST_EXPORT_KEY);
  } catch {
    // Non-critical.
  }
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // Not supported or denied: the app still works, the browser may evict storage under pressure.
  }
  return false;
}

function normalizeMessage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const role = raw.role === 'user' || raw.role === 'assistant' ? raw.role : null;
  if (!role) return null;
  const content = typeof raw.content === 'string' ? raw.content : '';
  if (!content.trim()) return null;
  const message = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    role,
    content,
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
  };
  if (role === 'assistant') {
    if (raw.stopped === true) message.stopped = true;
    if (raw.interrupted === true) message.interrupted = true;
    if (raw.usage && typeof raw.usage === 'object' && !Array.isArray(raw.usage)) {
      message.usage = raw.usage;
    }
    if (typeof raw.model === 'string' && raw.model) message.model = limitText(raw.model, 80);
    if (typeof raw.finishReason === 'string' && raw.finishReason) {
      message.finishReason = limitText(raw.finishReason, 40);
    }
  }
  return message;
}

function normalizeConversation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const messages = Array.isArray(raw.messages)
    ? raw.messages.map(normalizeMessage).filter(Boolean)
    : [];
  if (!messages.length) return null;
  const firstUser = messages.find((message) => message.role === 'user');
  const fallbackTitle = firstUser ? firstUser.content : '新对话';
  let title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) title = limitText(fallbackTitle.replace(/\s+/g, ' ').trim(), 60) || '新对话';
  title = limitText(title, 80);
  const createdAt = isValidIsoDate(raw.createdAt) ? raw.createdAt : messages[0].createdAt;
  const last = messages[messages.length - 1];
  const updatedAt = isValidIsoDate(raw.updatedAt) ? raw.updatedAt : last.createdAt;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title,
    createdAt,
    updatedAt,
    messages,
  };
}

export function createBackup(conversations, settings) {
  const normalized = normalizeSettings(settings);
  return {
    app: APP_ID,
    version: EXPORT_VERSION,
    exportedAt: nowIso(),
    conversations: Array.isArray(conversations) ? conversations : [],
    settings: {
      model: normalized.model,
      aiName: normalized.aiName,
      persona: normalized.persona,
    },
  };
}

export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('这个文件不是有效的 JSON，可能没有下载完整。');
  }
  if (!data || typeof data !== 'object' || data.app !== APP_ID || !Array.isArray(data.conversations)) {
    throw new Error('这个文件不是小窝的备份。');
  }
  const seenIds = new Set();
  const conversations = [];
  for (const raw of data.conversations) {
    const conversation = normalizeConversation(raw);
    if (!conversation) continue;
    while (seenIds.has(conversation.id)) conversation.id = newId();
    seenIds.add(conversation.id);
    conversations.push(conversation);
  }
  const settings = {};
  if (data.settings && typeof data.settings === 'object') {
    if (isKnownModel(data.settings.model)) settings.model = data.settings.model;
    if (typeof data.settings.aiName === 'string') {
      const name = limitText(data.settings.aiName.trim(), 40);
      if (name) settings.aiName = name;
    }
    if (typeof data.settings.persona === 'string') {
      settings.persona = data.settings.persona.slice(0, 8000);
    }
  }
  return { conversations, settings };
}
