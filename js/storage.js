import {
  ACTIVE_CONVERSATION_KEY,
  APP_ID,
  BACKUP_VERSION,
  DEFAULT_MODEL,
  LAST_EXPORT_KEY,
  MAX_AI_NAME_CHARS,
  MAX_PERSONA_CHARS,
  MEMORY_DOC_MAX_CHARS,
  MODELS,
  SETTINGS_KEY,
  SETTINGS_VERSION,
  THINKING_LEVELS,
  DEFAULT_THINKING_LEVEL,
} from './config.js';
import { isValidIsoDate, newId, nowIso } from './util.js';

const DB_NAME = 'xiaowo';
const DB_VERSION = 2;
const CONVERSATION_STORE = 'conversations';
const ANCHOR_STORE = 'anchors';
const NOTE_STORE = 'notes';
const SUMMARY_STORE = 'summaries';
const ALL_STORES = [CONVERSATION_STORE, ANCHOR_STORE, NOTE_STORE, SUMMARY_STORE];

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
        for (const storeName of ALL_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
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

async function getAllFromStore(storeName) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const request = transaction.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
    request.onerror = () => reject(request.error || new Error('读取本地记录失败。'));
  });
}

async function putIntoStore(storeName, record) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('保存本地记录失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('保存本地记录被中断。'));
  });
}

async function deleteFromStore(storeName, id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('删除本地记录失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('删除本地记录被中断。'));
  });
}

export async function getAllConversations() {
  return getAllFromStore(CONVERSATION_STORE);
}

export async function putConversation(conversation) {
  return putIntoStore(CONVERSATION_STORE, conversation);
}

export async function removeConversation(id) {
  return deleteFromStore(CONVERSATION_STORE, id);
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

export async function getAllAnchors() {
  return getAllFromStore(ANCHOR_STORE);
}

export async function putAnchor(anchor) {
  return putIntoStore(ANCHOR_STORE, anchor);
}

export async function removeAnchor(id) {
  return deleteFromStore(ANCHOR_STORE, id);
}

export async function getAllNotes() {
  return getAllFromStore(NOTE_STORE);
}

export async function putNote(note) {
  return putIntoStore(NOTE_STORE, note);
}

export async function removeNote(id) {
  return deleteFromStore(NOTE_STORE, id);
}

export async function getAllSummaries() {
  return getAllFromStore(SUMMARY_STORE);
}

export async function putSummary(summary) {
  return putIntoStore(SUMMARY_STORE, summary);
}

export async function removeSummary(id) {
  return deleteFromStore(SUMMARY_STORE, id);
}

export async function replaceAllMemory({ anchors = [], notes = [], summaries = [] } = {}) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([ANCHOR_STORE, NOTE_STORE, SUMMARY_STORE], 'readwrite');
    const anchorStore = transaction.objectStore(ANCHOR_STORE);
    const noteStore = transaction.objectStore(NOTE_STORE);
    const summaryStore = transaction.objectStore(SUMMARY_STORE);
    anchorStore.clear();
    noteStore.clear();
    summaryStore.clear();
    for (const anchor of anchors) anchorStore.put(anchor);
    for (const note of notes) noteStore.put(note);
    for (const summary of summaries) summaryStore.put(summary);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('导入记忆失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('导入记忆被中断。'));
  });
}

export async function replaceAllData({
  conversations = [],
  replaceMemory = false,
  memory = {},
} = {}) {
  const db = await openDatabase();
  const anchors = Array.isArray(memory.anchors) ? memory.anchors : [];
  const notes = Array.isArray(memory.notes) ? memory.notes : [];
  const summaries = Array.isArray(memory.summaries) ? memory.summaries : [];
  const stores = replaceMemory ? ALL_STORES : [CONVERSATION_STORE];
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, 'readwrite');
    const conversationStore = transaction.objectStore(CONVERSATION_STORE);
    conversationStore.clear();
    for (const conversation of conversations) conversationStore.put(conversation);
    if (replaceMemory) {
      const anchorStore = transaction.objectStore(ANCHOR_STORE);
      anchorStore.clear();
      for (const anchor of anchors) anchorStore.put(anchor);
      const noteStore = transaction.objectStore(NOTE_STORE);
      noteStore.clear();
      for (const note of notes) noteStore.put(note);
      const summaryStore = transaction.objectStore(SUMMARY_STORE);
      summaryStore.clear();
      for (const summary of summaries) summaryStore.put(summary);
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('导入数据失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('导入数据被中断。'));
  });
}

export async function commitMemoryDigest({ conversation, summary, notes = [] }) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      [CONVERSATION_STORE, SUMMARY_STORE, NOTE_STORE],
      'readwrite',
    );
    transaction.objectStore(CONVERSATION_STORE).put(conversation);
    transaction.objectStore(SUMMARY_STORE).put(summary);
    const noteStore = transaction.objectStore(NOTE_STORE);
    for (const note of notes) noteStore.put(note);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('保存记忆失败。'));
    transaction.onabort = () => reject(transaction.error || new Error('保存记忆被中断。'));
  });
}

function isKnownModel(value) {
  return MODELS.some((model) => model.id === value);
}

function isKnownThinkingLevel(value) {
  return THINKING_LEVELS.some((level) => level.id === value);
}

export function normalizeModel(value) {
  return isKnownModel(value) ? value : DEFAULT_MODEL;
}

function limitText(value, max) {
  return Array.from(String(value ?? '')).slice(0, max).join('');
}

function normalizeSettings(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    version: SETTINGS_VERSION,
    apiKey: typeof source.apiKey === 'string' ? source.apiKey.trim() : '',
    model: normalizeModel(source.model),
    aiName: typeof source.aiName === 'string' ? limitText(source.aiName.trim(), MAX_AI_NAME_CHARS) : '',
    persona: typeof source.persona === 'string' ? source.persona.slice(0, MAX_PERSONA_CHARS) : '',
    memoryDoc: typeof source.memoryDoc === 'string' ? source.memoryDoc.slice(0, MEMORY_DOC_MAX_CHARS) : '',
    autoMemory: source.autoMemory !== false,
    thinkingLevel: isKnownThinkingLevel(source.thinkingLevel)
      ? source.thinkingLevel
      : DEFAULT_THINKING_LEVEL,
  };
}

export function defaults() {
  return normalizeSettings({});
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    if (parsed.version === undefined) {
      // Version 1 had an invented default name ("阿深"). The user asked us to
      // stop imposing it, so strip that legacy default once; a real custom
      // name is preserved.
      if (parsed.aiName === '阿深') parsed.aiName = '';
      if (typeof parsed.memoryDoc !== 'string') parsed.memoryDoc = '';
      if (parsed.autoMemory === undefined) parsed.autoMemory = true;
      parsed.version = SETTINGS_VERSION;
      const migrated = normalizeSettings(parsed);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(migrated));
      } catch {
        // The in-memory migration still works for this session.
      }
      return migrated;
    }
    return normalizeSettings(parsed);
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
    if (typeof raw.reasoning === 'string' && raw.reasoning.trim()) {
      message.reasoning = raw.reasoning;
    }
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
  const summaryThrough =
    Number.isInteger(raw.summaryThrough) && raw.summaryThrough >= 0
      ? Math.min(raw.summaryThrough, messages.length)
      : 0;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title,
    createdAt,
    updatedAt,
    summaryThrough,
    messages,
  };
}

function normalizeAnchor(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (!text) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    text,
    role: raw.role === 'assistant' ? 'assistant' : 'user',
    conversationId: typeof raw.conversationId === 'string' ? raw.conversationId : '',
    conversationTitle: typeof raw.conversationTitle === 'string' ? raw.conversationTitle : '',
    messageId: typeof raw.messageId === 'string' ? raw.messageId : '',
    messageCreatedAt: isValidIsoDate(raw.messageCreatedAt) ? raw.messageCreatedAt : nowIso(),
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
  };
}

function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (!text) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    text: limitText(text, 1200),
    kind: raw.kind === 'promise' ? 'promise' : 'fact',
    status: raw.status === 'approved' ? 'approved' : 'pending',
    sourceSummaryId: typeof raw.sourceSummaryId === 'string' ? raw.sourceSummaryId : '',
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
    updatedAt: isValidIsoDate(raw.updatedAt) ? raw.updatedAt : nowIso(),
  };
}

function normalizeSummary(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const content = typeof raw.content === 'string' ? raw.content.trim() : '';
  if (!content) return null;
  if (!Number.isInteger(raw.fromIndex) || !Number.isInteger(raw.toIndex)) return null;
  if (raw.fromIndex < 0 || raw.toIndex < raw.fromIndex) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    conversationId: typeof raw.conversationId === 'string' ? raw.conversationId : '',
    conversationTitle: typeof raw.conversationTitle === 'string' ? raw.conversationTitle : '',
    fromIndex: raw.fromIndex,
    toIndex: raw.toIndex,
    fromMessageId: typeof raw.fromMessageId === 'string' ? raw.fromMessageId : '',
    toMessageId: typeof raw.toMessageId === 'string' ? raw.toMessageId : '',
    fromDate: isValidIsoDate(raw.fromDate) ? raw.fromDate : '',
    toDate: isValidIsoDate(raw.toDate) ? raw.toDate : '',
    content: content.slice(0, 8000),
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
    updatedAt: isValidIsoDate(raw.updatedAt) ? raw.updatedAt : nowIso(),
  };
}

function normalizeList(list, normalizer) {
  const seen = new Set();
  const output = [];
  if (!Array.isArray(list)) return output;
  for (const raw of list) {
    const item = normalizer(raw);
    if (!item) continue;
    while (seen.has(item.id)) item.id = newId();
    seen.add(item.id);
    output.push(item);
  }
  return output;
}

export function createBackup(conversations, settings, memory = {}) {
  const normalized = normalizeSettings(settings);
  return {
    app: APP_ID,
    version: BACKUP_VERSION,
    exportedAt: nowIso(),
    conversations: Array.isArray(conversations) ? conversations : [],
    anchors: Array.isArray(memory.anchors) ? memory.anchors : [],
    notes: Array.isArray(memory.notes) ? memory.notes : [],
    summaries: Array.isArray(memory.summaries) ? memory.summaries : [],
    settings: {
      model: normalized.model,
      aiName: normalized.aiName,
      persona: normalized.persona,
      memoryDoc: normalized.memoryDoc,
      autoMemory: normalized.autoMemory,
      thinkingLevel: normalized.thinkingLevel,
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

  const seenConversationIds = new Set();
  const conversations = [];
  for (const raw of data.conversations) {
    const conversation = normalizeConversation(raw);
    if (!conversation) continue;
    while (seenConversationIds.has(conversation.id)) conversation.id = newId();
    seenConversationIds.add(conversation.id);
    conversations.push(conversation);
  }

  const hasMemoryData =
    Array.isArray(data.anchors) || Array.isArray(data.notes) || Array.isArray(data.summaries);
  const memory = {
    anchors: hasMemoryData ? normalizeList(data.anchors, normalizeAnchor) : [],
    notes: hasMemoryData ? normalizeList(data.notes, normalizeNote) : [],
    summaries: hasMemoryData ? normalizeList(data.summaries, normalizeSummary) : [],
  };

  // If a backup carries summaries but no explicit watermark, make sure the
  // matching conversation still excludes those summarized messages from raw history.
  const summaryThroughByConversation = new Map();
  for (const summary of memory.summaries) {
    if (!summary.conversationId) continue;
    const next = (summaryThroughByConversation.get(summary.conversationId) || 0);
    summaryThroughByConversation.set(summary.conversationId, Math.max(next, summary.toIndex + 1));
  }
  for (const conversation of conversations) {
    const derived = summaryThroughByConversation.get(conversation.id);
    if (derived) {
      conversation.summaryThrough = Math.min(
        conversation.messages.length,
        Math.max(conversation.summaryThrough, derived),
      );
    }
  }

  const settings = {};
  if (data.settings && typeof data.settings === 'object') {
    const legacy = data.version === undefined || Number(data.version) < SETTINGS_VERSION;
    if (isKnownModel(data.settings.model)) settings.model = data.settings.model;
    if (typeof data.settings.aiName === 'string') {
      const name = limitText(data.settings.aiName.trim(), MAX_AI_NAME_CHARS);
      // Old version-1 exports could contain the default name we used to impose.
      if (!(legacy && name === '阿深')) settings.aiName = name;
    }
    if (typeof data.settings.persona === 'string') {
      settings.persona = data.settings.persona.slice(0, MAX_PERSONA_CHARS);
    }
    if (typeof data.settings.memoryDoc === 'string') {
      settings.memoryDoc = data.settings.memoryDoc.slice(0, MEMORY_DOC_MAX_CHARS);
    }
    if (typeof data.settings.autoMemory === 'boolean') settings.autoMemory = data.settings.autoMemory;
    if (isKnownThinkingLevel(data.settings.thinkingLevel)) {
      settings.thinkingLevel = data.settings.thinkingLevel;
    }
  }

  return { conversations, settings, memory, hasMemoryData };
}
