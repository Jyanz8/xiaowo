import {
  ACTIVE_CONVERSATION_KEY,
  APP_ID,
  BACKUP_VERSION,
  ATTACHMENT_IMAGE_DATA_URL_MAX_BYTES,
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
  DEFAULT_THEME,
  AVATAR_IMAGE_MAX_CHARS,
  CHAT_BACKGROUND_MAX_CHARS,
} from './config.js';
import { attachmentPreviewLabel } from './attachments.js';
import { isDateOnly, isTimeOnly, isValidIsoDate, newId, nowIso } from './util.js';

const DB_NAME = 'xiaowo';
const DB_VERSION = 4;
const CONVERSATION_STORE = 'conversations';
const ANCHOR_STORE = 'anchors';
const NOTE_STORE = 'notes';
const SUMMARY_STORE = 'summaries';
const MOMENT_STORE = 'moments';
const PERIOD_STORE = 'periods';
const COUNTDOWN_STORE = 'countdowns';
const BOOK_STORE = 'books';
const BOOK_NOTE_STORE = 'bookNotes';
const ALL_STORES = [
  CONVERSATION_STORE,
  ANCHOR_STORE,
  NOTE_STORE,
  SUMMARY_STORE,
  MOMENT_STORE,
  PERIOD_STORE,
  COUNTDOWN_STORE,
  BOOK_STORE,
  BOOK_NOTE_STORE,
];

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

export async function getAllMoments() {
  return getAllFromStore(MOMENT_STORE);
}

export async function putMoment(moment) {
  return putIntoStore(MOMENT_STORE, moment);
}

export async function removeMoment(id) {
  return deleteFromStore(MOMENT_STORE, id);
}

export async function getAllPeriods() {
  return getAllFromStore(PERIOD_STORE);
}

export async function putPeriod(period) {
  return putIntoStore(PERIOD_STORE, period);
}

export async function removePeriod(id) {
  return deleteFromStore(PERIOD_STORE, id);
}

export async function getAllCountdowns() {
  return getAllFromStore(COUNTDOWN_STORE);
}

export async function putCountdown(countdown) {
  return putIntoStore(COUNTDOWN_STORE, countdown);
}

export async function removeCountdown(id) {
  return deleteFromStore(COUNTDOWN_STORE, id);
}

export async function getAllBooks() {
  return getAllFromStore(BOOK_STORE);
}

export async function putBook(book) {
  return putIntoStore(BOOK_STORE, book);
}

export async function removeBook(id) {
  return deleteFromStore(BOOK_STORE, id);
}

export async function getAllBookNotes() {
  return getAllFromStore(BOOK_NOTE_STORE);
}

export async function putBookNote(note) {
  return putIntoStore(BOOK_NOTE_STORE, note);
}

export async function removeBookNote(id) {
  return deleteFromStore(BOOK_NOTE_STORE, id);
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
  replacePhone = false,
  phone = {},
} = {}) {
  const db = await openDatabase();
  const anchors = Array.isArray(memory.anchors) ? memory.anchors : [];
  const notes = Array.isArray(memory.notes) ? memory.notes : [];
  const summaries = Array.isArray(memory.summaries) ? memory.summaries : [];
  const moments = Array.isArray(phone.moments) ? phone.moments : [];
  const periods = Array.isArray(phone.periods) ? phone.periods : [];
  const countdowns = Array.isArray(phone.countdowns) ? phone.countdowns : [];
  const stores = [CONVERSATION_STORE];
  if (replaceMemory) stores.push(ANCHOR_STORE, NOTE_STORE, SUMMARY_STORE);
  if (replacePhone) stores.push(MOMENT_STORE, PERIOD_STORE, COUNTDOWN_STORE);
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
    if (replacePhone) {
      const momentStore = transaction.objectStore(MOMENT_STORE);
      momentStore.clear();
      for (const moment of moments) momentStore.put(moment);
      const periodStore = transaction.objectStore(PERIOD_STORE);
      periodStore.clear();
      for (const period of periods) periodStore.put(period);
      const countdownStore = transaction.objectStore(COUNTDOWN_STORE);
      countdownStore.clear();
      for (const countdown of countdowns) countdownStore.put(countdown);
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

function cleanImageData(value, maxChars) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(text)) return '';
  if (text.length > maxChars) return '';
  return text;
}

function cleanHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const color = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(color) ? color : fallback;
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
    momentAutoReply: source.momentAutoReply !== false,
    thinkingLevel: isKnownThinkingLevel(source.thinkingLevel)
      ? source.thinkingLevel
      : DEFAULT_THINKING_LEVEL,
    aiAvatar: cleanImageData(source.aiAvatar, AVATAR_IMAGE_MAX_CHARS),
    userAvatar: cleanImageData(source.userAvatar, AVATAR_IMAGE_MAX_CHARS),
    chatBackground: cleanImageData(source.chatBackground, CHAT_BACKGROUND_MAX_CHARS),
    accentColor: cleanHexColor(source.accentColor, DEFAULT_THEME.accentColor),
    userBubbleColor: cleanHexColor(source.userBubbleColor, DEFAULT_THEME.userBubbleColor),
    aiBubbleColor: cleanHexColor(source.aiBubbleColor, DEFAULT_THEME.aiBubbleColor),
    appBackgroundColor: cleanHexColor(
      source.appBackgroundColor,
      DEFAULT_THEME.appBackgroundColor,
    ),
    phoneBackgroundColor: cleanHexColor(
      source.phoneBackgroundColor,
      DEFAULT_THEME.phoneBackgroundColor,
    ),
    phoneBackgroundImage: cleanImageData(
      source.phoneBackgroundImage,
      CHAT_BACKGROUND_MAX_CHARS,
    ),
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

function normalizeAttachment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind === 'image' ? 'image' : raw.kind === 'file' ? 'file' : '';
  if (!kind) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (kind === 'image') {
    const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl : '';
    if (!name || !dataUrl.startsWith('data:image/')) return null;
    if (dataUrl.length > ATTACHMENT_IMAGE_DATA_URL_MAX_BYTES * 2) return null;
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
      kind: 'image',
      name: limitText(name, 160),
      mime: typeof raw.mime === 'string' ? raw.mime : '',
      size: Number.isFinite(raw.size) && raw.size >= 0 ? raw.size : 0,
      width: Number.isFinite(raw.width) && raw.width > 0 ? Math.round(raw.width) : 0,
      height: Number.isFinite(raw.height) && raw.height > 0 ? Math.round(raw.height) : 0,
      dataUrl,
    };
  }
  const fileId = typeof raw.fileId === 'string' ? raw.fileId.trim() : '';
  if (!name || !fileId) return null;
  const purpose = ['user_data', 'text_recognition', 'rich_layout_recognition'].includes(raw.purpose)
    ? raw.purpose
    : 'user_data';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    kind: 'file',
    name: limitText(name, 160),
    mime: typeof raw.mime === 'string' ? raw.mime : '',
    size: Number.isFinite(raw.size) && raw.size >= 0 ? raw.size : 0,
    fileId: limitText(fileId, 200),
    purpose,
  };
}

function normalizeMessage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const role = raw.role === 'user' || raw.role === 'assistant' ? raw.role : null;
  if (!role) return null;
  const content = typeof raw.content === 'string' ? raw.content : '';
  const attachments =
    role === 'user' && Array.isArray(raw.attachments)
      ? raw.attachments.map(normalizeAttachment).filter(Boolean)
      : [];
  if (!content.trim() && !attachments.length) return null;
  const message = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    role,
    content,
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
  };
  if (attachments.length) message.attachments = attachments;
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
    if (Array.isArray(raw.toolRuns)) {
      const runs = raw.toolRuns
        .filter((run) => run && typeof run === 'object' && typeof run.name === 'string' && run.name)
        .slice(-20)
        .map((run) => ({
          name: limitText(run.name, 60),
          arguments:
            run.arguments && typeof run.arguments === 'object' && !Array.isArray(run.arguments)
              ? run.arguments
              : {},
          result: typeof run.result === 'string' ? limitText(run.result, 2000) : '',
          notice: typeof run.notice === 'string' ? limitText(run.notice, 200) : '',
          createdAt: isValidIsoDate(run.createdAt) ? run.createdAt : nowIso(),
        }));
      if (runs.length) message.toolRuns = runs;
    }
    if (typeof raw.toolNarration === 'string' && raw.toolNarration.trim()) {
      message.toolNarration = limitText(raw.toolNarration.trim(), 1600);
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
  const firstUserAttachments =
    firstUser && firstUser.attachments ? attachmentPreviewLabel(firstUser.attachments) : '';
  const fallbackTitle = firstUser
    ? firstUser.content || firstUserAttachments || '新对话'
    : '新对话';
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

function normalizeComment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  if (!text) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    author: raw.author === 'assistant' ? 'assistant' : 'user',
    text: limitText(text, 1200),
    awaitingAutoReply: raw.awaitingAutoReply === true,
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
  };
}

function normalizeMoment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = typeof raw.text === 'string' ? raw.text.trim() : '';
  const images = Array.isArray(raw.images)
    ? raw.images
        .map(normalizeAttachment)
        .filter((attachment) => attachment && attachment.kind === 'image')
        .slice(0, 9)
    : [];
  if (!text && !images.length) return null;
  const comments = Array.isArray(raw.comments)
    ? raw.comments.map(normalizeComment).filter(Boolean)
    : [];
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    author: raw.author === 'assistant' ? 'assistant' : 'user',
    text: text.slice(0, 4000),
    images,
    comments,
    awaitingAutoReply: raw.awaitingAutoReply === true,
    chatInjectedAt: isValidIsoDate(raw.chatInjectedAt) ? raw.chatInjectedAt : '',
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
  };
}

function normalizePeriod(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const startDate = typeof raw.startDate === 'string' ? raw.startDate : '';
  if (!isDateOnly(startDate)) return null;
  let endDate = typeof raw.endDate === 'string' ? raw.endDate : '';
  if (endDate && (!isDateOnly(endDate) || endDate < startDate)) endDate = '';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    startDate,
    endDate,
    createdAt: isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso(),
    updatedAt: isValidIsoDate(raw.updatedAt) ? raw.updatedAt : nowIso(),
  };
}

function normalizeCountdown(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date : '';
  if (!title || !isDateOnly(date)) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title: limitText(title, 120),
    date,
    time: isTimeOnly(raw.time) ? raw.time : '',
    createdBy: raw.createdBy === 'assistant' ? 'assistant' : 'user',
    pinned: raw.pinned === true,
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

export function createBackup(conversations, settings, memory = {}, phone = {}) {
  const normalized = normalizeSettings(settings);
  return {
    app: APP_ID,
    version: BACKUP_VERSION,
    exportedAt: nowIso(),
    conversations: Array.isArray(conversations) ? conversations : [],
    anchors: Array.isArray(memory.anchors) ? memory.anchors : [],
    notes: Array.isArray(memory.notes) ? memory.notes : [],
    summaries: Array.isArray(memory.summaries) ? memory.summaries : [],
    moments: Array.isArray(phone.moments) ? phone.moments : [],
    periods: Array.isArray(phone.periods) ? phone.periods : [],
    countdowns: Array.isArray(phone.countdowns) ? phone.countdowns : [],
    settings: {
      model: normalized.model,
      aiName: normalized.aiName,
      persona: normalized.persona,
      memoryDoc: normalized.memoryDoc,
      autoMemory: normalized.autoMemory,
      momentAutoReply: normalized.momentAutoReply,
      thinkingLevel: normalized.thinkingLevel,
      aiAvatar: normalized.aiAvatar,
      userAvatar: normalized.userAvatar,
      chatBackground: normalized.chatBackground,
      accentColor: normalized.accentColor,
      userBubbleColor: normalized.userBubbleColor,
      aiBubbleColor: normalized.aiBubbleColor,
      appBackgroundColor: normalized.appBackgroundColor,
      phoneBackgroundColor: normalized.phoneBackgroundColor,
      phoneBackgroundImage: normalized.phoneBackgroundImage,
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
  const hasPhoneData =
    Array.isArray(data.moments) || Array.isArray(data.periods) || Array.isArray(data.countdowns);
  const phone = {
    moments: hasPhoneData ? normalizeList(data.moments, normalizeMoment) : [],
    periods: hasPhoneData ? normalizeList(data.periods, normalizePeriod) : [],
    countdowns: hasPhoneData ? normalizeList(data.countdowns, normalizeCountdown) : [],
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
    if (typeof data.settings.momentAutoReply === 'boolean') {
      settings.momentAutoReply = data.settings.momentAutoReply;
    }
    if (isKnownThinkingLevel(data.settings.thinkingLevel)) {
      settings.thinkingLevel = data.settings.thinkingLevel;
    }
    if (typeof data.settings.aiAvatar === 'string') {
      settings.aiAvatar = cleanImageData(data.settings.aiAvatar, AVATAR_IMAGE_MAX_CHARS);
    }
    if (typeof data.settings.userAvatar === 'string') {
      settings.userAvatar = cleanImageData(data.settings.userAvatar, AVATAR_IMAGE_MAX_CHARS);
    }
    if (typeof data.settings.chatBackground === 'string') {
      settings.chatBackground = cleanImageData(
        data.settings.chatBackground,
        CHAT_BACKGROUND_MAX_CHARS,
      );
    }
    if (typeof data.settings.accentColor === 'string') {
      settings.accentColor = cleanHexColor(
        data.settings.accentColor,
        DEFAULT_THEME.accentColor,
      );
    }
    if (typeof data.settings.userBubbleColor === 'string') {
      settings.userBubbleColor = cleanHexColor(
        data.settings.userBubbleColor,
        DEFAULT_THEME.userBubbleColor,
      );
    }
    if (typeof data.settings.aiBubbleColor === 'string') {
      settings.aiBubbleColor = cleanHexColor(
        data.settings.aiBubbleColor,
        DEFAULT_THEME.aiBubbleColor,
      );
    }
    if (typeof data.settings.appBackgroundColor === 'string') {
      settings.appBackgroundColor = cleanHexColor(
        data.settings.appBackgroundColor,
        DEFAULT_THEME.appBackgroundColor,
      );
    }
    if (typeof data.settings.phoneBackgroundColor === 'string') {
      settings.phoneBackgroundColor = cleanHexColor(
        data.settings.phoneBackgroundColor,
        DEFAULT_THEME.phoneBackgroundColor,
      );
    }
    if (typeof data.settings.phoneBackgroundImage === 'string') {
      settings.phoneBackgroundImage = cleanImageData(
        data.settings.phoneBackgroundImage,
        CHAT_BACKGROUND_MAX_CHARS,
      );
    }
  }

  return { conversations, settings, memory, phone, hasMemoryData, hasPhoneData };
}
