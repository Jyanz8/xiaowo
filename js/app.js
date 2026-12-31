import {
  APP_NAME,
  APP_VERSION,
  ATTACHMENT_IMAGE_DATA_URL_MAX_BYTES,
  ATTACHMENT_IMAGE_MAX_EDGE,
  ATTACHMENT_IMAGE_QUALITY,
  ATTACHMENT_MAX_PENDING,
  DEFAULT_THEME,
  MAX_IMPORT_BYTES,
  MAX_INPUT_CHARS,
  MEMORY_DOC_MAX_CHARS,
  MODELS,
  THINKING_LEVELS,
} from './config.js';
import {
  commitMemoryDigest,
  createBackup,
  getAllAnchors,
  getAllBookNotes,
  getAllBooks,
  getAllConversations,
  getAllCountdowns,
  getAllMoments,
  getAllNotes,
  getAllPeriods,
  getAllSummaries,
  getActiveConversationId,
  getLastExportAt,
  loadSettings,
  parseBackup,
  putAnchor,
  putBook,
  putBookNote,
  putConversation,
  putCountdown,
  putMoment,
  putNote,
  putPeriod,
  putSummary,
  removeAnchor,
  removeBook,
  removeBookNote,
  removeCountdown,
  removeConversation,
  removeMoment,
  removeNote,
  removePeriod,
  removeSummary,
  replaceAllData,
  requestPersistentStorage,
  saveSettings,
  setActiveConversationId,
  setLastExportAt,
} from './storage.js';
import {
  ApiError,
  buildPromptMessages,
  chatCompletion,
  createMemoryDigest,
  parseJsonObject,
  promptUsesAttachmentModel,
  streamChat,
  testConnection,
  uploadChatFile,
} from './api.js';
import {
  ATTACHMENT_ACCEPT,
  FILE_ACCEPT,
  IMAGE_ACCEPT,
  attachmentPreviewLabel,
  attachmentTitle,
  classifyFile,
  formatFileSize,
} from './attachments.js';
import { renderMarkdown } from './markdown.js';
import { applyIcon } from './icons.js';
import {
  bookChapterPlainText,
  bookChapterTitle,
  bookProgressPercent,
  formatReadingDuration,
  parseEpubFile,
} from './reading.js';
import {
  buildActionCheckPrompt,
  buildAssistantActionTools,
  buildPhoneContext,
  findQuoteSource,
  parseAssistantActions,
  selectLatestMomentForChat,
  visibleStreamingContent,
} from './phone.js';
import {
  buildMemoryContext,
  getSummaryThrough,
  getUnsummarizedMessages,
  isDuplicateMemoryText,
  pickSummaryChunk,
  selectRecentMessages,
} from './memory.js';
import {
  clampText,
  collapseWhitespace,
  customName,
  displayName,
  ensureDarkColor,
  ensureLightColor,
  fileDateStamp,
  formatCountdownRemaining,
  formatClockContext,
  formatDateOnly,
  formatFullTime,
  formatRelativeTime,
  isDarkColor,
  isDateOnly,
  isTimeOnly,
  hexToRgba,
  localDateOnly,
  localTimeOnly,
  mixHexColors,
  newId,
  nowIso,
  parseLocalDateOnly,
  parseLocalDateTime,
  readableInk,
  titleFromText,
} from './util.js';

const THEME_PRESETS = [
  {
    id: 'warm',
    label: '暖茶',
    colors: {
      accentColor: '#b16b64',
      userBubbleColor: '#f0dbd5',
      aiBubbleColor: '#fffcf8',
      appBackgroundColor: '#f7f1ea',
      phoneBackgroundColor: '#703d4e',
    },
  },
  {
    id: 'lavender',
    label: '雾紫',
    colors: {
      accentColor: '#766694',
      userBubbleColor: '#e7dff2',
      aiBubbleColor: '#fbf8ff',
      appBackgroundColor: '#f5f2fb',
      phoneBackgroundColor: '#5f4d7a',
    },
  },
  {
    id: 'sea',
    label: '海盐',
    colors: {
      accentColor: '#4f8490',
      userBubbleColor: '#d6ebef',
      aiBubbleColor: '#f7fdfd',
      appBackgroundColor: '#f1f7f8',
      phoneBackgroundColor: '#35636f',
    },
  },
  {
    id: 'night',
    label: '夜灯',
    colors: {
      accentColor: '#c18a58',
      userBubbleColor: '#5b4436',
      aiBubbleColor: '#342a25',
      appBackgroundColor: '#f2ece6',
      phoneBackgroundColor: '#34231f',
    },
  },
];

const $ = (selector, root = document) => root.querySelector(selector);

const refs = {
  btnMenu: $('#btn-menu'),
  btnNewChat: $('#btn-new-chat'),
  btnMemory: $('#btn-memory'),
  btnMemoryIcon: $('#btn-memory-icon'),
  memoryBadge: $('#memory-badge'),
  btnPhone: $('#btn-phone'),
  btnPhoneIcon: $('#btn-phone-icon'),
  btnSettings: $('#btn-settings'),
  headerTitle: $('#header-title'),
  headerSub: $('#header-sub'),
  offlineBanner: $('#offline-banner'),
  chatScroll: $('#chat-scroll'),
  messages: $('#messages'),
  emptyState: $('#empty-state'),
  emptyTitle: $('#empty-title'),
  emptyText: $('#empty-text'),
  emptyKeyBtn: $('#empty-key-btn'),
  promptChips: $('#prompt-chips'),
  input: $('#input'),
  btnAttach: $('#btn-attach'),
  inputAttachments: $('#input-attachments'),
  inputMomentImages: $('#input-moment-images'),
  inputBookFile: $('#input-book-file'),
  attachmentTray: $('#attachment-tray'),
  btnSend: $('#btn-send'),
  btnStop: $('#btn-stop'),
  dialogConversations: $('#dialog-conversations'),
  btnNewChatSheet: $('#btn-new-chat-sheet'),
  convList: $('#conv-list'),
  convSearch: $('#conv-search'),
  convSearchResults: $('#conv-search-results'),
  listStatus: $('#list-status'),
  dialogSettings: $('#dialog-settings'),
  inputKey: $('#input-key'),
  btnToggleKey: $('#btn-toggle-key'),
  inputModel: $('#input-model'),
  inputThinking: $('#input-thinking'),
  inputName: $('#input-name'),
  inputPersona: $('#input-persona'),
  inputAutoMemory: $('#input-auto-memory'),
  btnOpenMemory: $('#btn-open-memory'),
  btnTestKey: $('#btn-test-key'),
  testResult: $('#test-result'),
  btnExport: $('#btn-export'),
  btnImport: $('#btn-import'),
  inputImportFile: $('#input-import-file'),
  exportNote: $('#export-note'),
  dataStatus: $('#data-status'),
  btnInstall: $('#btn-install'),
  installName: $('#install-name'),
  installDesc: $('#install-desc'),
  settingsFoot: $('#settings-foot'),
  previewAiAvatar: $('#preview-ai-avatar'),
  previewUserAvatar: $('#preview-user-avatar'),
  previewChatBackground: $('#preview-chat-background'),
  previewPhoneBackground: $('#preview-phone-background'),
  btnPickAiAvatar: $('#btn-pick-ai-avatar'),
  btnPickUserAvatar: $('#btn-pick-user-avatar'),
  btnPickChatBackground: $('#btn-pick-chat-background'),
  btnPickPhoneBackground: $('#btn-pick-phone-background'),
  btnClearAiAvatar: $('#btn-clear-ai-avatar'),
  btnClearUserAvatar: $('#btn-clear-user-avatar'),
  btnClearChatBackground: $('#btn-clear-chat-background'),
  btnClearPhoneBackground: $('#btn-clear-phone-background'),
  inputAppearanceFile: $('#input-appearance-file'),
  appearanceStatus: $('#appearance-status'),
  themePresets: $('#theme-presets'),
  inputAccentColor: $('#input-accent-color'),
  inputUserBubbleColor: $('#input-user-bubble-color'),
  inputAiBubbleColor: $('#input-ai-bubble-color'),
  inputAppBackgroundColor: $('#input-app-background-color'),
  inputPhoneBackgroundColor: $('#input-phone-background-color'),
  btnResetTheme: $('#btn-reset-theme'),
  dialogEditMessage: $('#dialog-edit-message'),
  editMessageInput: $('#edit-message-input'),
  editMessageHelp: $('#edit-message-help'),
  btnEditMessageSave: $('#btn-edit-message-save'),
  btnEditMessageResend: $('#btn-edit-message-resend'),
  dialogActions: $('#dialog-actions'),
  actionsTitle: $('#actions-title'),
  actionStack: $('#action-stack'),
  dialogRename: $('#dialog-rename'),
  renameInput: $('#rename-input'),
  btnRenameSave: $('#btn-rename-save'),
  dialogConfirm: $('#dialog-confirm'),
  confirmTitle: $('#confirm-title'),
  confirmText: $('#confirm-text'),
  btnConfirmOk: $('#btn-confirm-ok'),
  dialogMemory: $('#dialog-memory'),
  memorySearch: $('#memory-search'),
  memoryDocInput: $('#memory-doc-input'),
  memoryDocStatus: $('#memory-doc-status'),
  memoryDocPanel: $('#memory-panel-doc'),
  memoryAnchorsPanel: $('#memory-panel-anchors'),
  memoryNotesPanel: $('#memory-panel-notes'),
  memorySummariesPanel: $('#memory-panel-summaries'),
  memoryBooksPanel: $('#memory-panel-books'),
  memoryAnchorList: $('#memory-anchor-list'),
  memoryNoteList: $('#memory-note-list'),
  memorySummaryList: $('#memory-summary-list'),
  memoryBookList: $('#memory-book-list'),
  memoryAnchorCount: $('#memory-anchor-count'),
  memoryNoteCount: $('#memory-note-count'),
  memorySummaryCount: $('#memory-summary-count'),
  memoryBookCount: $('#memory-book-count'),
  memoryPendingDot: $('#memory-pending-dot'),
  dialogEditText: $('#dialog-edit-text'),
  editTextTitle: $('#edit-text-title'),
  editTextInput: $('#edit-text-input'),
  editTextHelp: $('#edit-text-help'),
  btnEditTextSave: $('#btn-edit-text-save'),
  dialogSource: $('#dialog-source'),
  sourceKicker: $('#source-kicker'),
  sourceTitle: $('#source-title'),
  sourceList: $('#source-list'),
  dialogImage: $('#dialog-image'),
  imageViewerImg: $('#image-viewer-img'),
  dialogBookNote: $('#dialog-book-note'),
  bookNoteExcerpt: $('#book-note-excerpt'),
  bookNoteContent: $('#book-note-content'),
  btnBookNoteSave: $('#btn-book-note-save'),
  dialogPhone: $('#dialog-phone'),
  phoneDisplay: $('.phone-display'),
  phoneScreen: $('#phone-screen'),
  phoneReaderBar: $('#phone-reader-bar'),
  phoneReaderProgressFill: $('#phone-reader-progress-fill'),
  phoneReaderProgressText: $('#phone-reader-progress-text'),
  btnReaderToc: $('#btn-reader-toc'),
  btnBookReaderNote: $('#btn-book-note'),
  btnBookReaderNotes: $('#btn-book-notes'),
  dialogReaderSettings: $('#dialog-reader-settings'),
  btnReaderSettingsClose: $('#btn-reader-settings-close'),
  readerSettingsTime: $('#reader-settings-time'),
  readerSettingsNote: $('#reader-settings-note'),
  phoneTitle: $('#phone-title'),
  phoneAppbar: $('#phone-appbar'),
  phoneAppbarRight: $('#phone-appbar-right'),
  phoneStatusTime: $('#phone-status-time'),
  phoneClose: $('#btn-phone-close'),
  btnPhoneBack: $('#btn-phone-back'),
  toast: $('#toast'),
};

const state = {
  settings: loadSettings(),
  conversations: [],
  anchors: [],
  notes: [],
  summaries: [],
  moments: [],
  periods: [],
  countdowns: [],
  current: null,
  currentPersisted: false,
  streaming: null,
  error: null,
  offline: !navigator.onLine,
  installPrompt: null,
  lastExportAt: getLastExportAt(),
  stickToBottom: true,
  memoryTab: 'doc',
  memorySearch: '',
  memoryGeneration: 0,
  memoryJobActive: false,
  memoryJobConversationId: null,
  phoneView: 'home',
  phoneCalendarYear: new Date().getFullYear(),
  phoneCalendarMonth: new Date().getMonth(),
  phoneCalendarSelected: localDateOnly(),
  momentSearch: '',
  phoneGeneration: 0,
  phoneCountdownDraftDate: '',
  phoneCountdownDraftTime: '',
  phoneCountdownDraftTitle: '',
  phoneCountdownDraftPinned: false,
  books: [],
  bookNotes: [],
  bookId: '',
  bookChapter: 0,
  bookScroll: 0,
  bookPage: 0,
  bookPageCount: 1,
  bookSelection: '',
  bookProgressTimer: null,
  bookReadingTimer: null,
  bookReadingDirty: false,
  bookImportBusy: false,
  momentCommentDrafts: {},
  momentSearchOpen: false,
  momentDraft: '',
  momentImages: [],
  momentImageBusy: false,
  appearanceUploadMode: 'ai',
  appearanceBusy: false,
  chatSearchQuery: '',
  pendingAttachments: [],
  attachmentBusy: false,
  attachmentStatus: '',
};

let toastTimer = null;
let dataStatusTimer = null;
let memoryDocSaveTimer = null;
let confirmResolver = null;
let renameResolver = null;
let editTextResolver = null;
const momentReplyJobs = new Set();
let momentReplyRunning = false;
const assistantActionChecks = new Set();
let phoneHistoryEntry = false;
let phoneClosingFromHistory = false;

function sortConversations() {
  state.conversations.sort((a, b) => {
    const ta = Date.parse(a.updatedAt) || 0;
    const tb = Date.parse(b.updatedAt) || 0;
    return tb - ta;
  });
}

function createEmptyConversation() {
  return {
    id: newId(),
    title: '新对话',
    createdAt: nowIso(),
    updatedAt: nowIso(),
    summaryThrough: 0,
    messages: [],
  };
}

function setActiveConversationFor(conversation) {
  state.currentPersisted = true;
  setActiveConversationId(conversation.id);
  if (!state.conversations.some((item) => item.id === conversation.id)) {
    state.conversations.push(conversation);
  }
}

async function persistConversation(conversation) {
  try {
    await putConversation(conversation);
    return true;
  } catch (error) {
    console.error('Could not persist conversation', error);
    showToast('记录没存上，先别关页面，稍后记得导出备份');
    return false;
  }
}

function showToast(message) {
  if (!refs.toast) return;
  window.clearTimeout(toastTimer);
  refs.toast.textContent = message;
  refs.toast.classList.add('show');
  toastTimer = window.setTimeout(() => refs.toast.classList.remove('show'), 2400);
}

function setDataStatus(message, tone = '') {
  if (!refs.dataStatus) return;
  window.clearTimeout(dataStatusTimer);
  refs.dataStatus.textContent = message || '';
  refs.dataStatus.hidden = !message;
  refs.dataStatus.classList.toggle('success', tone === 'success');
  refs.dataStatus.classList.toggle('error', tone === 'error');
  if (message && tone === 'success') {
    dataStatusTimer = window.setTimeout(() => {
      refs.dataStatus.hidden = true;
    }, 6000);
  }
}

function setListStatus(message) {
  if (!refs.listStatus) return;
  refs.listStatus.textContent = message || '';
  refs.listStatus.hidden = !message;
  refs.listStatus.classList.toggle('error', Boolean(message));
}

function setTestResult(message, tone = '') {
  if (!refs.testResult) return;
  refs.testResult.textContent = message || '';
  refs.testResult.hidden = !message;
  refs.testResult.classList.toggle('success', tone === 'success');
  refs.testResult.classList.toggle('error', tone === 'error');
}

function clearTestResult() {
  setTestResult('', '');
}

function updateHeader() {
  const title = state.current && state.current.title ? state.current.title : '新对话';
  const name = displayName(state.settings.aiName);
  const hasName = Boolean(customName(state.settings.aiName));
  refs.headerTitle.textContent = title;
  refs.headerSub.textContent = name;
  const hasMessages = Boolean(state.current && state.current.messages.length);
  document.title = hasMessages ? `${title} · ${APP_NAME}` : APP_NAME;
  refs.input.placeholder = hasName ? `和${name}说点什么…` : '说点什么…';
}

function renderEmptyState() {
  const hasKey = Boolean(state.settings.apiKey.trim());
  const name = displayName(state.settings.aiName);
  const hasName = Boolean(customName(state.settings.aiName));
  refs.emptyTitle.textContent = hasKey
    ? hasName
      ? `和${name}说点什么`
      : '想聊点什么'
    : '先把钥匙放进来';
  refs.emptyText.textContent = hasKey
    ? '聊天会留在这台手机里。想说的时候，就从这里开始。'
    : '打开设置，填好 DeepSeek 的 API key，就可以开始聊了。';
  refs.promptChips.hidden = !hasKey;
  refs.emptyKeyBtn.hidden = hasKey;
}

function createTextButton(label, onClick, className = 'msg-action') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

function createAssistantAvatar() {
  const avatar = document.createElement('img');
  avatar.className = 'msg-avatar';
  avatar.src = state.settings.aiAvatar || './icons/avatar.png';
  avatar.alt = '';
  avatar.width = 28;
  avatar.height = 28;
  avatar.draggable = false;
  return avatar;
}

function createUserAvatar() {
  if (state.settings.userAvatar) {
    const avatar = document.createElement('img');
    avatar.className = 'msg-avatar';
    avatar.src = state.settings.userAvatar;
    avatar.alt = '';
    avatar.width = 28;
    avatar.height = 28;
    avatar.draggable = false;
    return avatar;
  }
  const fallback = document.createElement('span');
  fallback.className = 'msg-avatar avatar-fallback';
  fallback.textContent = '你';
  fallback.setAttribute('aria-hidden', 'true');
  return fallback;
}

function messageNotes(message) {
  const notes = [];
  if (message.stopped) notes.push('已停止');
  if (message.interrupted) notes.push('上次没说完');
  if (message.finishReason === 'length') notes.push('达到回复长度上限');
  return notes;
}

function buildReasoningDetails(reasoning) {
  if (typeof reasoning !== 'string' || !reasoning.trim()) return null;
  const details = document.createElement('details');
  details.className = 'thinking';
  const summary = document.createElement('summary');
  summary.textContent = '思考过程';
  const content = document.createElement('div');
  content.className = 'thinking-content';
  content.textContent = reasoning;
  details.append(summary, content);
  return details;
}

const TOOL_LABELS = {
  pin_message: '钉住原话',
  post_moment: '发朋友圈',
  create_countdown: '记倒计时',
};

function formatToolArgs(args) {
  if (!args || typeof args !== 'object') return '';
  try {
    const text = JSON.stringify(args);
    return text.length > 260 ? `${text.slice(0, 260)}…` : text;
  } catch {
    return '';
  }
}

function buildToolTrace(runs, narration = '') {
  const list = Array.isArray(runs)
    ? runs.filter((run) => run && typeof run.name === 'string' && run.name)
    : [];
  if (!list.length) return null;
  const details = document.createElement('details');
  details.className = 'thinking tool-trace';
  details.open = true;
  const summary = document.createElement('summary');
  summary.textContent = `工具调用 · ${list.length}`;
  const content = document.createElement('div');
  content.className = 'thinking-content tool-thinking-content';
  if (typeof narration === 'string' && narration.trim()) {
    content.append(makeNode('div', 'tool-narration', narration.trim()));
  }
  const body = document.createElement('div');
  body.className = 'tool-run-list';
  for (const run of list) {
    const item = document.createElement('div');
    item.className = 'tool-run';
    const head = document.createElement('div');
    head.className = 'tool-run-head';
    const title = document.createElement('span');
    title.className = 'tool-run-title';
    title.textContent = TOOL_LABELS[run.name] || '工具调用';
    head.append(title, makeNode('code', 'tool-run-name', run.name));
    item.append(head);
    const argsText = formatToolArgs(run.arguments);
    if (argsText) item.append(makeNode('div', 'tool-run-args', `参数：${argsText}`));
    item.append(makeNode('div', 'tool-run-result', `结果：${run.result || '已执行'}`));
    body.append(item);
  }
  content.append(body);
  details.append(summary, content);
  return details;
}

function refreshToolTraceForMessage(messageId, runs, narration = '') {
  const row = [...refs.messages.querySelectorAll('.msg')].find(
    (element) => element.dataset.messageId === messageId,
  );
  if (!row) return;
  const body = row.querySelector('.msg-body');
  if (!body) return;
  const oldTrace = body.querySelector('.tool-trace');
  if (oldTrace) oldTrace.remove();
  const trace = buildToolTrace(runs, narration);
  if (!trace) return;
  const thinking = [...body.children].find(
    (element) => element.classList.contains('thinking') && !element.classList.contains('tool-trace'),
  );
  if (thinking) {
    thinking.after(trace);
  } else {
    const bubble = body.querySelector('.bubble');
    if (bubble) bubble.before(trace);
    else body.prepend(trace);
  }
  if (state.stickToBottom) requestAnimationFrame(() => scrollToBottom(false));
}

function buildMessageElement(message, { isLast = false, anchored = false } = {}) {
  const row = document.createElement('div');
  row.className = `msg ${message.role === 'assistant' ? 'assistant' : 'user'}`;
  row.dataset.messageId = message.id;

  if (message.role === 'assistant') {
    const avatar = createAssistantAvatar();
    const body = document.createElement('div');
    body.className = 'msg-body';
    const reasoningDetails = buildReasoningDetails(message.reasoning);
    const bubble = document.createElement('div');
    bubble.className = 'bubble markdown';
    bubble.innerHTML = renderMarkdown(message.content);
    if (reasoningDetails) body.append(reasoningDetails);
    const toolTrace = buildToolTrace(message.toolRuns, message.toolNarration);
    if (toolTrace) body.append(toolTrace);
    body.append(bubble);

    const notes = messageNotes(message);
    if (anchored) notes.push('已钉成锚');
    if (notes.length) {
      const note = document.createElement('div');
      note.className = 'msg-note';
      note.textContent = notes.join(' · ');
      body.append(note);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    actions.append(createTextButton('复制', () => copyText(message.content)));
    if (!anchored) {
      actions.append(createTextButton('钉住', () => pinMessage(message)));
    }
    actions.append(createTextButton('重说', () => regenerateFromAssistant(message.id)));
    body.append(actions);
    row.append(avatar, body);
  } else {
    const body = document.createElement('div');
    body.className = 'msg-body';
    const attachments = buildMessageAttachments(message);
    if (attachments) body.append(attachments);
    if (message.content && message.content.trim()) {
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = message.content;
      body.append(bubble);
    }
    if (anchored) {
      const note = document.createElement('div');
      note.className = 'msg-note';
      note.textContent = '已钉成锚';
      body.append(note);
    }
    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    actions.append(createTextButton('编辑', () => openMessageEditDialog(message)));
    if (!anchored) {
      actions.append(createTextButton('钉住', () => pinMessage(message)));
    }
    body.append(actions);
    const avatar = createUserAvatar();
    row.append(body, avatar);
  }
  return row;
}

function appendPendingRow() {
  const row = document.createElement('div');
  row.className = 'pending-row';
  const text = document.createElement('span');
  text.textContent = '上一条还没回完。';
  const button = createTextButton('让它说', () => retryLast(), 'text-btn');
  row.append(text, button);
  refs.messages.append(row);
}

function appendErrorBanner(error) {
  const banner = document.createElement('div');
  banner.className = 'error-banner';
  banner.setAttribute('role', 'alert');
  const text = document.createElement('div');
  text.textContent = error.message || '出了点问题，再试一次。';
  banner.append(text);

  const actions = document.createElement('div');
  actions.className = 'error-actions';
  if (error.kind === 'auth') {
    actions.append(
      createTextButton(
        '去设置',
        () => openSettings({ focusKey: true }),
        'small-btn',
      ),
    );
  }
  actions.append(createTextButton('重试', () => retryLast(), 'small-btn'));
  banner.append(actions);

  if (error.detail) {
    const details = document.createElement('details');
    details.className = 'error-detail';
    const summary = document.createElement('summary');
    summary.textContent = '详情';
    const pre = document.createElement('pre');
    pre.textContent = error.detail;
    details.append(summary, pre);
    banner.append(details);
  }
  refs.messages.append(banner);
}

function appendStreamingMessage() {
  const row = document.createElement('div');
  row.className = 'msg assistant';
  const avatar = createAssistantAvatar();
  const body = document.createElement('div');
  body.className = 'msg-body';
  const thinkingDetails = document.createElement('details');
  thinkingDetails.className = 'thinking';
  thinkingDetails.hidden = true;
  const thinkingSummary = document.createElement('summary');
  thinkingSummary.textContent = '思考中…';
  const thinkingContent = document.createElement('div');
  thinkingContent.className = 'thinking-content';
  thinkingDetails.append(thinkingSummary, thinkingContent);
  const bubble = document.createElement('div');
  bubble.className = 'bubble streaming';

  const typing = document.createElement('span');
  typing.className = 'typing';
  typing.setAttribute('role', 'status');
  typing.setAttribute('aria-label', '正在回复');
  typing.innerHTML = '<i></i><i></i><i></i>';
  bubble.append(typing);

  body.append(thinkingDetails, bubble);
  row.append(avatar, body);
  refs.messages.append(row);
  return { row, bubble, thinkingDetails, thinkingSummary, thinkingContent };
}

function plainPreview(text) {
  try {
    const holder = document.createElement('div');
    holder.innerHTML = renderMarkdown(text);
    return collapseWhitespace(holder.textContent || '');
  } catch {
    return collapseWhitespace(text);
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsDataURL(file);
  });
}

function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image could not be read'));
    image.src = dataUrl;
  });
}

async function compressImageFile(file, options = {}) {
  const maxEdge = options.maxEdge || ATTACHMENT_IMAGE_MAX_EDGE;
  const maxBytes = options.maxBytes || ATTACHMENT_IMAGE_DATA_URL_MAX_BYTES;
  const minEdge = options.minEdge || 512;
  const original = await fileToDataUrl(file);
  const image = await loadImageFromDataUrl(original);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) throw new Error('Image has no size');
  const ratio = Math.min(
    1,
    maxEdge / Math.max(sourceWidth, sourceHeight),
  );
  let width = Math.max(1, Math.round(sourceWidth * ratio));
  let height = Math.max(1, Math.round(sourceHeight * ratio));
  let quality =
    typeof options.quality === 'number'
      ? options.quality
      : file.type === 'image/png'
        ? Math.max(0.9, ATTACHMENT_IMAGE_QUALITY)
        : ATTACHMENT_IMAGE_QUALITY;
  let format = 'image/webp';

  const encode = (formatToUse, q) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    if (formatToUse === 'image/jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL(formatToUse, q);
  };

  let dataUrl = encode(format, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    format = 'image/jpeg';
    dataUrl = encode(format, quality);
  }
  while (dataUrl.length > maxBytes && quality > 0.45) {
    quality = Math.max(0.4, quality - 0.08);
    dataUrl = encode(format, quality);
  }
  while (dataUrl.length > maxBytes && width > minEdge) {
    width = Math.max(1, Math.round(width * 0.8));
    height = Math.max(1, Math.round(height * 0.8));
    quality = Math.max(0.55, quality);
    dataUrl = encode(format, quality);
  }
  if (dataUrl.length > maxBytes) {
    throw new Error('Image is still too large');
  }
  const match = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
  const mime = match ? match[1].toLowerCase() : format;
  const base64 = dataUrl.slice(match ? match[0].length : dataUrl.indexOf(',') + 1);
  return {
    dataUrl,
    mime,
    width,
    height,
    size: Math.round((base64.length * 3) / 4),
  };
}

function pickChatAttachments(mode = 'all') {
  if (!refs.inputAttachments) return;
  if (state.streaming || state.attachmentBusy) return;
  refs.inputAttachments.accept =
    mode === 'image' ? IMAGE_ACCEPT : mode === 'file' ? FILE_ACCEPT : ATTACHMENT_ACCEPT;
  refs.inputAttachments.value = '';
  refs.inputAttachments.click();
}

async function handleAttachmentSelection(event) {
  const fileList = event.target.files ? Array.from(event.target.files) : [];
  event.target.value = '';
  if (!fileList.length || state.attachmentBusy) return;
  const remaining = Math.max(0, ATTACHMENT_MAX_PENDING - state.pendingAttachments.length);
  if (remaining <= 0) {
    showToast(`一次最多带 ${ATTACHMENT_MAX_PENDING} 个附件`);
    return;
  }
  const chosen = fileList.slice(0, remaining);
  if (fileList.length > chosen.length) {
    showToast(`一次最多带 ${ATTACHMENT_MAX_PENDING} 个附件，多出来的没加`);
  }
  state.attachmentBusy = true;
  state.attachmentStatus = '正在准备附件…';
  renderAttachmentTray();
  updateComposer();
  const problems = [];
  try {
    for (const file of chosen) {
      const info = classifyFile(file);
      if (!info) {
        problems.push(`${file.name} 这个格式还传不了`);
        continue;
      }
      if (file.size > info.maxBytes) {
        problems.push(`${file.name} 太大了`);
        continue;
      }
      if (info.kind === 'image') {
        try {
          const compressed = await compressImageFile(file);
          state.pendingAttachments.push({
            id: newId(),
            kind: 'image',
            name: file.name || '图片',
            mime: compressed.mime,
            size: compressed.size,
            width: compressed.width,
            height: compressed.height,
            dataUrl: compressed.dataUrl,
          });
        } catch (error) {
          console.warn('Could not compress image attachment', error);
          problems.push(`${file.name} 图片读不出来`);
        }
      } else {
        state.pendingAttachments.push({
          id: newId(),
          kind: 'file',
          name: file.name || '文件',
          mime: file.type || '',
          size: file.size,
          file,
          purpose: info.purpose,
          fileId: '',
        });
      }
    }
  } finally {
    state.attachmentBusy = false;
    state.attachmentStatus = '';
    renderAttachmentTray();
    updateComposer();
    if (problems.length) {
      showToast(problems.length > 1 ? `${problems[0]}；还有 ${problems.length - 1} 个没加上` : problems[0]);
    }
    refs.input.focus({ preventScroll: true });
  }
}

function removePendingAttachment(id) {
  if (state.attachmentBusy) return;
  state.pendingAttachments = state.pendingAttachments.filter((item) => item.id !== id);
  renderAttachmentTray();
  updateComposer();
}

function clearPendingAttachments() {
  state.pendingAttachments = [];
  state.attachmentStatus = '';
  renderAttachmentTray();
  updateComposer();
}

function renderAttachmentTray() {
  const tray = refs.attachmentTray;
  if (!tray) return;
  tray.replaceChildren();
  const hasAttachments = state.pendingAttachments.length > 0;
  tray.hidden = !hasAttachments && !state.attachmentStatus;
  if (tray.hidden) return;

  if (hasAttachments) {
    const strip = makeNode('div', 'attachment-strip');
    for (const attachment of state.pendingAttachments) {
      const chip = makeNode('div', 'attachment-chip');
      chip.dataset.attachmentId = attachment.id;
      if (attachment.kind === 'image') {
        const image = document.createElement('img');
        image.className = 'attachment-chip-image';
        image.src = attachment.dataUrl;
        image.alt = attachment.name || '图片';
        image.draggable = false;
        chip.append(image);
      } else {
        const icon = makeNode('span', 'attachment-chip-file-icon');
        applyIcon(icon, 'file');
        const text = makeNode('div', 'attachment-chip-text');
        text.append(
          makeNode('span', 'attachment-chip-name', attachment.name),
          makeNode('span', 'attachment-chip-size', formatFileSize(attachment.size)),
        );
        chip.append(icon, text);
      }
      const remove = makeNode('button', 'attachment-remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `移除 ${attachment.name || '附件'}`);
      if (state.attachmentBusy) remove.disabled = true;
      applyIcon(remove, 'close');
      remove.addEventListener('click', () => removePendingAttachment(attachment.id));
      chip.append(remove);
      strip.append(chip);
    }
    tray.append(strip);
  }

  let noteText = state.attachmentStatus;
  if (!noteText) {
    const notes = [];
    const hasFiles = state.pendingAttachments.some((item) => item.kind === 'file');
    if (hasFiles) notes.push('文档会先上传到 DeepSeek 解析，按页计费。');
    if (hasAttachments && state.settings.model !== 'deepseek-flash') {
      notes.push('带附件的这一轮会用 DeepSeek Flash 回复。');
    }
    if (state.offline) notes.push('现在没网，联网后才能发。');
    noteText = notes.join(' ');
  }
  if (noteText) tray.append(makeNode('div', 'attachment-note', noteText));
}

async function uploadPendingDocuments() {
  const documents = state.pendingAttachments.filter((item) => item.kind === 'file' && !item.fileId);
  if (!documents.length) return true;
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey) {
    showToast('先填 API key');
    return false;
  }
  for (const attachment of documents) {
    if (!attachment.file) {
      showToast(`${attachment.name} 需要重新选一下`);
      return false;
    }
    state.attachmentStatus = `正在上传：${attachment.name}`;
    renderAttachmentTray();
    try {
      const uploaded = await uploadChatFile({
        apiKey,
        file: attachment.file,
        purpose: attachment.purpose,
      });
      attachment.fileId = uploaded.id;
      if (typeof uploaded.purpose === 'string') attachment.purpose = uploaded.purpose;
      delete attachment.file;
    } catch (error) {
      state.attachmentStatus = '';
      const message =
        error instanceof ApiError ? error.message : '文件没传上去，等会儿再试。';
      showToast(message);
      renderAttachmentTray();
      return false;
    }
  }
  state.attachmentStatus = '';
  return true;
}

function messagePreviewText(message) {
  if (!message) return '';
  const content = typeof message.content === 'string' ? message.content : '';
  const labels = attachmentPreviewLabel(message.attachments);
  return [content, labels].filter(Boolean).join(' ');
}

function messageAnchorText(message) {
  const content = message && typeof message.content === 'string' ? message.content.trim() : '';
  if (content) return content;
  const labels = message && message.attachments ? attachmentPreviewLabel(message.attachments) : '';
  return labels || '附件';
}

function openImagePreview(dataUrl, name) {
  if (!refs.dialogImage || !refs.imageViewerImg || !dataUrl) return;
  refs.imageViewerImg.src = dataUrl;
  refs.imageViewerImg.alt = name || '图片';
  if (!refs.dialogImage.open) refs.dialogImage.showModal();
}

function buildMessageAttachments(message) {
  const attachments =
    message && message.role === 'user' && Array.isArray(message.attachments)
      ? message.attachments
      : [];
  if (!attachments.length) return null;
  const container = makeNode('div', 'msg-attachments');
  const images = attachments.filter((item) => item && item.kind === 'image' && item.dataUrl);
  const files = attachments.filter((item) => item && item.kind === 'file');
  if (images.length) {
    const grid = makeNode('div', 'msg-image-grid');
    if (images.length === 1) grid.classList.add('single');
    for (const image of images) {
      const button = makeNode('button', 'msg-image-button');
      button.type = 'button';
      button.setAttribute('aria-label', `查看图片：${image.name || '图片'}`);
      const img = document.createElement('img');
      img.className = 'msg-image';
      img.src = image.dataUrl;
      img.alt = image.name || '图片';
      img.loading = 'lazy';
      img.draggable = false;
      button.append(img);
      button.addEventListener('click', () => openImagePreview(image.dataUrl, image.name));
      grid.append(button);
    }
    container.append(grid);
  }
  if (files.length) {
    const list = makeNode('div', 'msg-file-list');
    for (const file of files) {
      const chip = makeNode('div', 'msg-file');
      const icon = makeNode('span', 'msg-file-icon');
      applyIcon(icon, 'file');
      chip.append(
        icon,
        makeNode('span', 'msg-file-name', file.name || '文件'),
        makeNode('span', 'msg-file-size', formatFileSize(file.size)),
      );
      list.append(chip);
    }
    container.append(list);
  }
  return container;
}

function scrollToBottom(force = false) {
  if (!force && !state.stickToBottom) return;
  refs.chatScroll.scrollTop = refs.chatScroll.scrollHeight;
}

function renderChat({ scroll = false } = {}) {
  const conversation = state.current;
  const messages = conversation ? conversation.messages : [];
  refs.messages.replaceChildren();

  if (!messages.length) {
    refs.messages.hidden = true;
    refs.emptyState.hidden = false;
    renderEmptyState();
    updateComposer();
    return;
  }

  refs.messages.hidden = false;
  refs.emptyState.hidden = true;
  const errorForCurrent =
    state.error && conversation && state.error.conversationId === conversation.id ? state.error : null;
  const anchoredIds = new Set(state.anchors.map((anchor) => anchor.messageId).filter(Boolean));

  messages.forEach((message, index) => {
    refs.messages.append(
      buildMessageElement(message, {
        isLast: index === messages.length - 1 && !state.streaming,
        anchored: anchoredIds.has(message.id),
      }),
    );
  });

  const last = messages[messages.length - 1];
  if (!state.streaming && !errorForCurrent && last && last.role === 'user') {
    appendPendingRow();
  }
  if (errorForCurrent) {
    appendErrorBanner(errorForCurrent);
  }

  updateComposer();
  if (scroll) {
    state.stickToBottom = true;
    requestAnimationFrame(() => scrollToBottom(true));
  }
}

function updateComposer() {
  const hasText = refs.input.value.trim().length > 0;
  const hasAttachments = state.pendingAttachments.length > 0;
  const streaming = Boolean(state.streaming);
  refs.btnSend.hidden = streaming;
  refs.btnStop.hidden = !streaming;
  refs.btnSend.disabled =
    streaming || state.offline || state.attachmentBusy || (!hasText && !hasAttachments);
  if (refs.btnAttach) refs.btnAttach.disabled = streaming || state.attachmentBusy;
  refs.btnMenu.disabled = streaming;
  refs.btnNewChat.disabled = streaming;
}

function updateOfflineUI() {
  refs.offlineBanner.hidden = !state.offline;
  updateComposer();
}

function updateOnlineState() {
  state.offline = !navigator.onLine;
  updateOfflineUI();
  if (!state.offline) window.setTimeout(() => resumePendingMomentReplies(), 0);
}

function autoGrowInput() {
  refs.input.style.height = 'auto';
  const max = 132;
  refs.input.style.height = `${Math.min(refs.input.scrollHeight, max)}px`;
}

function resetInputHeight() {
  refs.input.style.height = '';
}

function chooseInitialConversation() {
  const activeId = getActiveConversationId();
  let conversation = state.conversations.find((item) => item.id === activeId) || state.conversations[0] || null;
  if (conversation) {
    state.current = conversation;
    state.currentPersisted = true;
    setActiveConversationId(conversation.id);
  } else {
    state.current = createEmptyConversation();
    state.currentPersisted = false;
    setActiveConversationId(null);
  }
}

function startNewChat({ focus = true, render = true } = {}) {
  if (state.streaming) return;
  state.error = null;
  state.pendingAttachments = [];
  state.attachmentStatus = '';
  state.current = createEmptyConversation();
  state.currentPersisted = false;
  state.stickToBottom = true;
  setActiveConversationId(null);
  if (render) {
    renderAttachmentTray();
    updateHeader();
    renderChat();
    updateComposer();
  }
  if (focus) {
    requestAnimationFrame(() => refs.input.focus());
  }
}

function selectConversation(id, { closeDialog = false } = {}) {
  if (state.streaming) return;
  const conversation = state.conversations.find((item) => item.id === id);
  if (!conversation) return;
  state.error = null;
  state.pendingAttachments = [];
  state.attachmentStatus = '';
  state.current = conversation;
  state.currentPersisted = true;
  state.stickToBottom = true;
  setActiveConversationId(conversation.id);
  if (closeDialog && refs.dialogConversations.open) refs.dialogConversations.close();
  renderAttachmentTray();
  updateHeader();
  renderChat();
  updateComposer();
  requestAnimationFrame(() => scrollToBottom(true));
}

function saveSettingsFromInputs() {
  state.settings.apiKey = refs.inputKey.value.trim();
  state.settings.model = refs.inputModel.value;
  state.settings.thinkingLevel = refs.inputThinking.value;
  state.settings.aiName = refs.inputName.value;
  state.settings.persona = refs.inputPersona.value;
  if (refs.inputAutoMemory) state.settings.autoMemory = refs.inputAutoMemory.checked;
  saveSettings(state.settings);
}

function applyAppearance() {
  if (!state.settings) return;
  const settings = state.settings;
  const accent = settings.accentColor || DEFAULT_THEME.accentColor;
  const userBubble = settings.userBubbleColor || DEFAULT_THEME.userBubbleColor;
  const aiBubble = settings.aiBubbleColor || DEFAULT_THEME.aiBubbleColor;
  const appBackground = ensureLightColor(
    settings.appBackgroundColor || DEFAULT_THEME.appBackgroundColor,
    225,
  );
  const root = document.documentElement;
  const set = (name, value) => root.style.setProperty(name, value);
  const accentDeep = mixHexColors(accent, '#1f1512', 0.28);
  const accentSoft = mixHexColors(accent, '#ffffff', 0.74);
  const accentWash = mixHexColors(accent, '#ffffff', 0.88);
  const aiDark = isDarkColor(aiBubble);
  set('--paper', appBackground);
  set('--paper-2', mixHexColors(appBackground, accent, 0.08));
  set('--surface', mixHexColors(appBackground, '#ffffff', 0.72));
  set('--surface-2', mixHexColors(appBackground, '#ffffff', 0.45));
  set('--line', mixHexColors(appBackground, accent, 0.16));
  set('--line-strong', mixHexColors(appBackground, accent, 0.28));
  set('--shell', mixHexColors(appBackground, '#000000', 0.08));
  set('--paper-glass', hexToRgba(appBackground, 0.92));
  set('--paper-glass-soft', hexToRgba(appBackground, 0.82));
  set('--chat-bg-overlay', hexToRgba(appBackground, 0.42));
  set('--theme-accent', accent);
  set('--theme-accent-deep', accentDeep);
  set('--theme-accent-soft', accentSoft);
  set('--theme-accent-wash', accentWash);
  set('--theme-accent-ink', readableInk(accent, '#3e3430', '#fffaf4'));
  set('--theme-focus-border', mixHexColors(accent, appBackground, 0.42));
  set('--theme-focus-glow', hexToRgba(accent, 0.16));
  set('--theme-focus-halo', hexToRgba(accent, 0.1));
  set('--theme-user-bubble', userBubble);
  set('--theme-user-bubble-ink', readableInk(userBubble, '#3d2d28', '#fffaf4'));
  set('--theme-ai-bubble', aiBubble);
  set('--theme-ai-ink', readableInk(aiBubble, '#3e3430', '#fffaf4'));
  set(
    '--theme-ai-muted',
    aiDark ? mixHexColors('#ffffff', accent, 0.35) : mixHexColors('#5f5049', accentDeep, 0.35),
  );
  set(
    '--theme-ai-border',
    aiDark ? 'rgba(255,255,255,0.18)' : mixHexColors(aiBubble, accent, 0.2),
  );
  set(
    '--theme-ai-code-bg',
    aiDark ? 'rgba(255,255,255,0.15)' : hexToRgba(accent, 0.08),
  );
  set(
    '--theme-ai-code-ink',
    aiDark ? mixHexColors('#ffffff', accent, 0.25) : accentDeep,
  );
  set('--theme-ai-link', aiDark ? mixHexColors(accent, '#ffffff', 0.35) : accentDeep);
  set(
    '--theme-ai-table-bg',
    aiDark ? 'rgba(255,255,255,0.12)' : mixHexColors(aiBubble, appBackground, 0.55),
  );
  set('--theme-ai-quote', aiDark ? mixHexColors(accent, '#ffffff', 0.55) : accentSoft);
  const phoneBase = ensureDarkColor(
    settings.phoneBackgroundColor || DEFAULT_THEME.phoneBackgroundColor,
    125,
  );
  const phoneDark = mixHexColors(phoneBase, '#120b10', 0.55);
  const phoneLight = mixHexColors(phoneBase, '#f3b99d', 0.78);
  set('--phone-bg-base', phoneBase);
  set('--phone-bg-dark', phoneDark);
  set('--phone-bg-light', phoneLight);
  set('--phone-glow', hexToRgba(mixHexColors(phoneBase, '#ffd7b0', 0.65), 0.55));
  set('--phone-deep', hexToRgba(mixHexColors(phoneBase, '#160d14', 0.45), 0.45));
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', appBackground);
  if (refs.phoneDisplay) {
    const phoneImage = settings.phoneBackgroundImage || '';
    if (phoneImage) {
      root.style.setProperty('--phone-bg-image', `url("${phoneImage}")`);
      refs.phoneDisplay.classList.add('has-phone-bg-image');
    } else {
      root.style.removeProperty('--phone-bg-image');
      refs.phoneDisplay.classList.remove('has-phone-bg-image');
    }
  }
  if (refs.chatScroll) {
    const background = settings.chatBackground || '';
    if (background) {
      root.style.setProperty('--chat-bg-image', `url("${background}")`);
      refs.chatScroll.classList.add('has-chat-bg');
    } else {
      root.style.removeProperty('--chat-bg-image');
      refs.chatScroll.classList.remove('has-chat-bg');
    }
  }
}

function updateThemePresetState() {
  if (!refs.themePresets) return;
  for (const button of refs.themePresets.querySelectorAll('[data-theme-preset]')) {
    const preset = THEME_PRESETS.find((item) => item.id === button.dataset.themePreset);
    const active =
      Boolean(preset) &&
      state.settings.accentColor === preset.colors.accentColor &&
      state.settings.userBubbleColor === preset.colors.userBubbleColor &&
      state.settings.aiBubbleColor === preset.colors.aiBubbleColor &&
      state.settings.appBackgroundColor === preset.colors.appBackgroundColor &&
      state.settings.phoneBackgroundColor === preset.colors.phoneBackgroundColor;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function syncThemeColorInputs() {
  if (refs.inputAccentColor) refs.inputAccentColor.value = state.settings.accentColor;
  if (refs.inputUserBubbleColor) refs.inputUserBubbleColor.value = state.settings.userBubbleColor;
  if (refs.inputAiBubbleColor) refs.inputAiBubbleColor.value = state.settings.aiBubbleColor;
  if (refs.inputAppBackgroundColor) {
    refs.inputAppBackgroundColor.value = state.settings.appBackgroundColor;
  }
  if (refs.inputPhoneBackgroundColor) {
    refs.inputPhoneBackgroundColor.value = state.settings.phoneBackgroundColor;
  }
  updateThemePresetState();
}

function buildThemePresets() {
  if (!refs.themePresets) return;
  refs.themePresets.replaceChildren();
  for (const preset of THEME_PRESETS) {
    const button = makeNode('button', 'theme-preset');
    button.type = 'button';
    button.dataset.themePreset = preset.id;
    button.setAttribute('aria-label', `使用${preset.label}配色`);
    for (const color of Object.values(preset.colors)) {
      const swatch = makeNode('span', 'theme-swatch');
      swatch.style.background = color;
      button.append(swatch);
    }
    button.append(makeNode('span', '', preset.label));
    button.addEventListener('click', () => {
      state.settings.accentColor = preset.colors.accentColor;
      state.settings.userBubbleColor = preset.colors.userBubbleColor;
      state.settings.aiBubbleColor = preset.colors.aiBubbleColor;
      state.settings.appBackgroundColor = preset.colors.appBackgroundColor;
      state.settings.phoneBackgroundColor = preset.colors.phoneBackgroundColor;
      if (!saveSettings(state.settings)) showToast('颜色没存下，稍后再试');
      applyAppearance();
      syncThemeColorInputs();
      updatePhoneBackgroundPreview();
    });
    refs.themePresets.append(button);
  }
  updateThemePresetState();
}

function setAppearanceStatus(text, error = false) {
  if (!refs.appearanceStatus) return;
  refs.appearanceStatus.textContent = text || '';
  refs.appearanceStatus.hidden = !text;
  refs.appearanceStatus.classList.toggle('is-error', Boolean(error));
}

function renderAppearanceSettings() {
  if (!refs.previewAiAvatar || !refs.previewUserAvatar) return;
  refs.previewAiAvatar.replaceChildren(createAssistantAvatar());
  refs.previewUserAvatar.replaceChildren(createUserAvatar());
  const background = state.settings.chatBackground || '';
  if (background) {
    refs.previewChatBackground.style.backgroundImage = `url("${background}")`;
    refs.previewChatBackground.classList.add('has-image');
    refs.previewChatBackground.textContent = '';
  } else {
    refs.previewChatBackground.style.backgroundImage = '';
    refs.previewChatBackground.classList.remove('has-image');
    refs.previewChatBackground.textContent = '默认';
  }
  updatePhoneBackgroundPreview();
  syncThemeColorInputs();
}

function updatePhoneBackgroundPreview() {
  if (!refs.previewPhoneBackground) return;
  const phoneColor = ensureDarkColor(
    state.settings.phoneBackgroundColor || DEFAULT_THEME.phoneBackgroundColor,
    125,
  );
  const image = state.settings.phoneBackgroundImage || '';
  if (image) {
    refs.previewPhoneBackground.style.background =
      `linear-gradient(rgba(18, 10, 16, 0.28), rgba(18, 10, 16, 0.28)), url("${image}") center / cover no-repeat`;
    refs.previewPhoneBackground.classList.add('has-image');
    refs.previewPhoneBackground.textContent = '';
    refs.previewPhoneBackground.style.color = '';
  } else {
    const dark = mixHexColors(phoneColor, '#120b10', 0.55);
    const light = mixHexColors(phoneColor, '#f3b99d', 0.78);
    refs.previewPhoneBackground.style.background =
      `linear-gradient(160deg, ${dark} 0%, ${phoneColor} 48%, ${light} 100%)`;
    refs.previewPhoneBackground.classList.remove('has-image');
    refs.previewPhoneBackground.textContent = '默认';
    refs.previewPhoneBackground.style.color = readableInk(phoneColor, '#3e3430', '#fffaf4');
  }
}

function pickAppearanceImage(mode) {
  if (!refs.inputAppearanceFile || state.appearanceBusy) return;
  state.appearanceUploadMode = mode;
  refs.inputAppearanceFile.accept = IMAGE_ACCEPT;
  refs.inputAppearanceFile.value = '';
  refs.inputAppearanceFile.click();
}

async function handleAppearanceFileSelection(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || state.appearanceBusy) return;
  const mode = state.appearanceUploadMode;
  const info = classifyFile(file);
  if (!info || info.kind !== 'image') {
    setAppearanceStatus('这个文件不是图片。', true);
    return;
  }
  if (info.maxBytes && file.size > info.maxBytes) {
    setAppearanceStatus(`${file.name || '图片'} 太大了。`, true);
    return;
  }
  state.appearanceBusy = true;
  setAppearanceStatus('正在处理图片…');
  try {
    const options =
      mode === 'background' || mode === 'phone-background'
        ? { maxEdge: 1600, quality: 0.8, maxBytes: 900000, minEdge: 640 }
        : { maxEdge: 256, quality: 0.85, maxBytes: 180000, minEdge: 128 };
    const compressed = await compressImageFile(file, options);
    const field =
      mode === 'ai'
        ? 'aiAvatar'
        : mode === 'user'
          ? 'userAvatar'
          : mode === 'phone-background'
            ? 'phoneBackgroundImage'
            : 'chatBackground';
    const previous = state.settings[field];
    state.settings[field] = compressed.dataUrl;
    if (!saveSettings(state.settings)) {
      state.settings[field] = previous;
      setAppearanceStatus('图片存不下来，换一张小一点的试试。', true);
      return;
    }
    applyAppearance();
    renderAppearanceSettings();
    setAppearanceStatus('换好了。');
    showToast('换好了');
  } catch (error) {
    console.warn('Could not use appearance image', error);
    setAppearanceStatus('图片处理失败，换一张试试。', true);
  } finally {
    state.appearanceBusy = false;
  }
}

function clearAppearanceImage(mode) {
  if (state.appearanceBusy) return;
  const field =
    mode === 'ai'
      ? 'aiAvatar'
      : mode === 'user'
        ? 'userAvatar'
        : mode === 'phone-background'
          ? 'phoneBackgroundImage'
          : 'chatBackground';
  const previous = state.settings[field];
  state.settings[field] = '';
  if (!saveSettings(state.settings)) {
    state.settings[field] = previous;
    showToast('没存下，稍后再试');
    return;
  }
  applyAppearance();
  renderAppearanceSettings();
  setAppearanceStatus('已经恢复默认。');
}

function refreshChatAvatars() {
  if (!refs.messages) return;
  for (const row of refs.messages.querySelectorAll('.msg')) {
    const isAssistant = row.classList.contains('assistant');
    const oldAvatar = row.querySelector('.msg-avatar');
    if (!oldAvatar) continue;
    oldAvatar.replaceWith(isAssistant ? createAssistantAvatar() : createUserAvatar());
  }
}

function populateModelSelect() {
  refs.inputModel.replaceChildren();
  for (const model of MODELS) {
    const option = document.createElement('option');
    option.value = model.id;
    option.textContent = model.label;
    refs.inputModel.append(option);
  }
}

function populateThinkingSelect() {
  refs.inputThinking.replaceChildren();
  for (const level of THINKING_LEVELS) {
    const option = document.createElement('option');
    option.value = level.id;
    option.textContent = level.label;
    refs.inputThinking.append(option);
  }
}

function updateExportNote() {
  refs.exportNote.textContent = state.lastExportAt
    ? `上次导出：${formatFullTime(state.lastExportAt)}`
    : '上次导出：还没有导出过。';
}

function isStandalone() {
  return (
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  );
}

function renderInstallSection() {
  if (!refs.installName || !refs.installDesc || !refs.btnInstall) return;
  if (isStandalone()) {
    refs.installName.textContent = '已经装好了';
    refs.installDesc.textContent = '现在打开它就像一个 App。';
    refs.btnInstall.hidden = true;
    return;
  }
  if (state.installPrompt) {
    refs.installName.textContent = '添加到主屏幕';
    refs.installDesc.textContent = '点一下，把它放到手机桌面。';
    refs.btnInstall.hidden = false;
    return;
  }
  const isIOS =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  refs.installName.textContent = '添加到主屏幕';
  refs.installDesc.textContent = isIOS
    ? '用 Safari 打开，点分享，再选「添加到主屏幕」。'
    : '打开浏览器右上角菜单，选「添加到主屏幕」或「安装应用」。';
  refs.btnInstall.hidden = true;
}

function fillSettingsFields() {
  refs.inputKey.value = state.settings.apiKey || '';
  refs.inputKey.type = 'password';
  applyIcon(refs.btnToggleKey, 'eye');
  refs.btnToggleKey.setAttribute('aria-label', '显示 API key');
  refs.inputModel.value = state.settings.model;
  refs.inputThinking.value = state.settings.thinkingLevel || 'default';
  refs.inputName.value = state.settings.aiName || '';
  refs.inputPersona.value = state.settings.persona || '';
  if (refs.inputAutoMemory) refs.inputAutoMemory.checked = state.settings.autoMemory !== false;
  clearTestResult();
  setDataStatus('', '');
  updateExportNote();
  renderAppearanceSettings();
  setAppearanceStatus('', false);
  if (refs.inputAppearanceFile) refs.inputAppearanceFile.value = '';
  refs.settingsFoot.textContent = `${APP_NAME} v${APP_VERSION} · 记录只在这台设备 · 由 DeepSeek 提供模型`;
  renderInstallSection();
}

function openSettings({ focusKey = false } = {}) {
  fillSettingsFields();
  if (!refs.dialogSettings.open) refs.dialogSettings.showModal();
  if (focusKey || !state.settings.apiKey.trim()) {
    requestAnimationFrame(() => refs.inputKey.focus());
  }
}

function handleSettingsClosed() {
  saveSettingsFromInputs();
  state.settings = loadSettings();
  applyAppearance();
  refreshChatAvatars();
  updateHeader();
  if (state.current && state.current.messages.length === 0) {
    renderChat();
  } else {
    updateComposer();
  }
  if (state.installPrompt) renderInstallSection();
  window.setTimeout(() => resumePendingMomentReplies(), 0);
}

function getPendingNoteCount() {
  return state.notes.filter((note) => note.status === 'pending').length;
}

function updateMemoryTabCounts() {
  if (refs.memoryAnchorCount) {
    refs.memoryAnchorCount.textContent = state.anchors.length ? String(state.anchors.length) : '';
  }
  if (refs.memoryNoteCount) {
    refs.memoryNoteCount.textContent = state.notes.length ? String(state.notes.length) : '';
  }
  if (refs.memorySummaryCount) {
    refs.memorySummaryCount.textContent = state.summaries.length ? String(state.summaries.length) : '';
  }
  if (refs.memoryBookCount) {
    refs.memoryBookCount.textContent = state.books.length ? String(state.books.length) : '';
  }
  if (refs.memoryPendingDot) refs.memoryPendingDot.hidden = getPendingNoteCount() === 0;
}

function updateMemoryBadge() {
  const pending = getPendingNoteCount();
  if (refs.memoryBadge) {
    refs.memoryBadge.hidden = pending === 0;
    refs.memoryBadge.textContent = pending > 99 ? '99+' : String(pending);
  }
  if (refs.btnMemory) {
    refs.btnMemory.setAttribute('aria-label', pending ? `记忆，${pending} 条待确认` : '记忆');
  }
  updateMemoryTabCounts();
}

function findConversationForMemory(id) {
  if (!id) return null;
  return state.conversations.find((conversation) => conversation.id === id) || null;
}

function memoryRoleLabel(role) {
  return role === 'assistant' ? '你' : '对方';
}

function memoryMatchesQuery(query, ...values) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return values.some((value) => String(value || '').toLowerCase().includes(needle));
}

function makeMemoryEmpty(text) {
  const empty = document.createElement('div');
  empty.className = 'memory-empty';
  empty.textContent = text;
  return empty;
}

function appendMemorySectionTitle(container, title, count) {
  const row = document.createElement('div');
  row.className = 'memory-section-title';
  const label = document.createElement('span');
  label.textContent = title;
  row.append(label);
  if (count) {
    const countEl = document.createElement('span');
    countEl.className = 'memory-section-count';
    countEl.textContent = String(count);
    row.append(countEl);
  }
  container.append(row);
}

function makeMemoryCard({ tag = '', meta = '', text = '', actions = [] }) {
  const card = document.createElement('article');
  card.className = 'memory-card';
  const head = document.createElement('div');
  head.className = 'memory-card-head';
  if (tag) {
    const tagEl = document.createElement('span');
    tagEl.className = 'memory-tag';
    tagEl.textContent = tag;
    head.append(tagEl);
  }
  if (meta) {
    const metaEl = document.createElement('span');
    metaEl.className = 'memory-card-meta';
    metaEl.textContent = meta;
    head.append(metaEl);
  }
  const textEl = document.createElement('div');
  textEl.className = 'memory-card-text';
  textEl.textContent = text;
  card.append(head, textEl);
  if (actions.length) {
    const actionsEl = document.createElement('div');
    actionsEl.className = 'memory-card-actions';
    for (const action of actions) {
      actionsEl.append(
        createTextButton(action.label, action.onClick, action.className || 'small-btn'),
      );
    }
    card.append(actionsEl);
  }
  return card;
}

function openMemory({ tab = '' } = {}) {
  if (!refs.dialogMemory || refs.dialogMemory.open) {
    if (tab && refs.dialogMemory && refs.dialogMemory.open) {
      state.memoryTab = tab;
      renderMemoryPage();
    }
    return;
  }
  const hasDoc = Boolean((state.settings.memoryDoc || '').trim());
  state.memoryTab = tab || (getPendingNoteCount() ? 'notes' : hasDoc ? 'anchors' : 'doc');
  state.memorySearch = '';
  if (refs.memorySearch) refs.memorySearch.value = '';
  if (refs.memoryDocInput) refs.memoryDocInput.value = state.settings.memoryDoc || '';
  if (refs.memoryDocStatus) {
    refs.memoryDocStatus.hidden = true;
    refs.memoryDocStatus.textContent = '';
  }
  refs.dialogMemory.showModal();
  renderMemoryPage();
}

function openMemoryFromSettings() {
  if (refs.dialogSettings.open) refs.dialogSettings.close();
  requestAnimationFrame(() => openMemory());
}

function renderMemoryPage() {
  if (!refs.dialogMemory) return;
  const tabs = refs.dialogMemory.querySelectorAll('[data-memory-tab]');
  for (const tabButton of tabs) {
    const active = tabButton.getAttribute('data-memory-tab') === state.memoryTab;
    tabButton.classList.toggle('active', active);
    tabButton.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  const panels = {
    doc: refs.memoryDocPanel,
    anchors: refs.memoryAnchorsPanel,
    notes: refs.memoryNotesPanel,
    summaries: refs.memorySummariesPanel,
    books: refs.memoryBooksPanel,
  };
  for (const [name, panel] of Object.entries(panels)) {
    if (panel) panel.hidden = name !== state.memoryTab;
  }
  const showSearch = state.memoryTab !== 'doc';
  if (refs.memorySearch) {
    refs.memorySearch.hidden = !showSearch;
    refs.memorySearch.placeholder =
      state.memoryTab === 'anchors'
        ? '搜锚…'
        : state.memoryTab === 'notes'
          ? '搜记忆…'
          : state.memoryTab === 'books'
            ? '搜书名、进度、想法…'
            : '搜小结…';
    refs.memorySearch.value = state.memorySearch;
  }
  if (state.memoryTab === 'doc' && refs.memoryDocInput) {
    if (document.activeElement !== refs.memoryDocInput) {
      refs.memoryDocInput.value = state.settings.memoryDoc || '';
    }
  }
  updateMemoryTabCounts();
  renderMemoryLists();
}

function renderMemoryLists() {
  const query = state.memorySearch.trim();
  renderMemoryAnchors(query);
  renderMemoryNotes(query);
  renderMemorySummaries(query);
  renderMemoryBooks(query);
}

function renderMemoryAnchors(query) {
  if (!refs.memoryAnchorList) return;
  refs.memoryAnchorList.replaceChildren();
  const anchors = [...state.anchors]
    .filter((anchor) => memoryMatchesQuery(query, anchor.text, anchor.conversationTitle, anchor.role))
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  if (!anchors.length) {
    refs.memoryAnchorList.append(
      makeMemoryEmpty(
        query
          ? '没有找到相关的锚。'
          : '还没有锚。在聊天里点消息下面的「钉住」，就能把原话钉住。',
      ),
    );
    return;
  }
  for (const anchor of anchors) {
    const conversation = findConversationForMemory(anchor.conversationId);
    const sourceTitle = conversation
      ? conversation.title || '新对话'
      : anchor.conversationTitle || '旧对话';
    const date = formatDateOnly(anchor.messageCreatedAt || anchor.createdAt);
    const source = `${memoryRoleLabel(anchor.role)} · ${date} · 对话「${clampText(sourceTitle, 26)}」${
      anchor.conversationId && !conversation ? '（原对话已删除）' : ''
    }`;
    refs.memoryAnchorList.append(
      makeMemoryCard({
        tag: '原话',
        meta: source,
        text: anchor.text,
        actions: [
          {
            label: '删除',
            className: 'small-btn memory-delete',
            onClick: () => deleteAnchorById(anchor.id),
          },
        ],
      }),
    );
  }
}

function renderMemoryNotes(query) {
  if (!refs.memoryNoteList) return;
  refs.memoryNoteList.replaceChildren();
  const pending = [...state.notes]
    .filter(
      (note) =>
        note.status === 'pending' &&
        memoryMatchesQuery(query, note.text, note.kind === 'promise' ? '承诺' : '事实'),
    )
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  const approved = [...state.notes]
    .filter(
      (note) =>
        note.status === 'approved' &&
        memoryMatchesQuery(query, note.text, note.kind === 'promise' ? '承诺' : '事实'),
    )
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));

  if (!pending.length && !approved.length) {
    refs.memoryNoteList.append(
      makeMemoryEmpty(
        query
          ? '没有找到相关的记忆。'
          : '还没有自动提炼的记忆。聊长以后，它会整理出候选的小事，等你点头。',
      ),
    );
    return;
  }

  if (pending.length) {
    appendMemorySectionTitle(refs.memoryNoteList, '待确认', pending.length);
    for (const note of pending) {
      refs.memoryNoteList.append(
        makeMemoryCard({
          tag: note.kind === 'promise' ? '承诺' : '事实',
          meta: formatDateOnly(note.createdAt),
          text: note.text,
          actions: [
            {
              label: '保留',
              onClick: () => approveMemoryNote(note.id),
            },
            {
              label: '不要',
              className: 'small-btn memory-delete',
              onClick: () => discardMemoryNote(note.id),
            },
          ],
        }),
      );
    }
  }

  if (approved.length) {
    appendMemorySectionTitle(refs.memoryNoteList, '已记住', approved.length);
    for (const note of approved) {
      refs.memoryNoteList.append(
        makeMemoryCard({
          tag: note.kind === 'promise' ? '承诺' : '事实',
          meta: formatDateOnly(note.updatedAt || note.createdAt),
          text: note.text,
          actions: [
            {
              label: '编辑',
              onClick: () => editMemoryNote(note),
            },
            {
              label: '删除',
              className: 'small-btn memory-delete',
              onClick: () => deleteApprovedNote(note.id),
            },
          ],
        }),
      );
    }
  }
}

function renderMemorySummaries(query) {
  if (!refs.memorySummaryList) return;
  refs.memorySummaryList.replaceChildren();
  if (state.memoryJobActive) {
    const hint = document.createElement('div');
    hint.className = 'memory-hint';
    hint.textContent = '正在自动整理旧对话…';
    refs.memorySummaryList.append(hint);
  }
  const summaries = [...state.summaries]
    .filter((summary) => memoryMatchesQuery(query, summary.content, summary.conversationTitle))
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  if (!summaries.length) {
    const text = query
      ? '没有找到相关的小结。'
      : state.settings.autoMemory === false
        ? '自动整理关着。打开设置里的「自动整理」，聊长了它会自动做小结。'
        : '还没有小结。聊长以后，旧对话会自动整理成小节。';
    refs.memorySummaryList.append(makeMemoryEmpty(text));
    return;
  }
  for (const summary of summaries) {
    const conversation = findConversationForMemory(summary.conversationId);
    const title = conversation
      ? conversation.title || '新对话'
      : summary.conversationTitle || '旧对话';
    const from = formatDateOnly(summary.fromDate || summary.createdAt);
    const to = formatDateOnly(summary.toDate || summary.fromDate || summary.createdAt);
    const dateRange = from && to && from !== to ? `${from} ~ ${to}` : from || to;
    const meta = `${dateRange} · 对话「${clampText(title, 26)}」${
      conversation ? '' : '（原对话已删除）'
    }`;
    const actions = [];
    if (conversation) {
      actions.push({ label: '看原话', onClick: () => viewSummarySource(summary) });
    }
    actions.push({ label: '编辑', onClick: () => editSummaryText(summary) });
    actions.push({
      label: '删除',
      className: 'small-btn memory-delete',
      onClick: () => deleteSummaryById(summary.id),
    });
    refs.memorySummaryList.append(
      makeMemoryCard({
        tag: '自动整理',
        meta,
        text: summary.content,
        actions,
      }),
    );
  }
}

function renderMemoryBooks(query) {
  if (!refs.memoryBookList) return;
  refs.memoryBookList.replaceChildren();
  const books = sortedBooks().filter((book) => {
    const total = Array.isArray(book.chapters) ? book.chapters.length : 0;
    const chapter = book.chapters && total
      ? book.chapters[Math.min(Math.max(Number(book.currentChapter) || 0, 0), total - 1)]
      : null;
    return memoryMatchesQuery(
      query,
      book.title,
      book.author,
      bookProgressPercent(book),
      chapter && chapter.title,
      '在读',
      '书架',
      '进度',
      '读书',
    );
  });
  if (books.length) {
    appendMemorySectionTitle(refs.memoryBookList, '书架和进度', books.length);
    for (const book of books) {
      const total = Array.isArray(book.chapters) ? book.chapters.length : 0;
      const chapterIndex = Math.min(
        Math.max(Number(book.currentChapter) || 0, 0),
        Math.max(0, total - 1),
      );
      const chapter = book.chapters && total ? book.chapters[chapterIndex] : null;
      refs.memoryBookList.append(
        makeMemoryCard({
          tag: '在读',
          meta: `${book.author || '未知作者'} · 第 ${chapterIndex + 1}/${total} 章 · 已读 ${bookProgressPercent(book)}%${chapter ? ` · 当前：${clampText(chapter.title || '', 28)}` : ''}`,
          text: `《${book.title || '没有名字的书'}》`,
        }),
      );
    }
  }
  const notes = [...state.bookNotes]
    .filter((note) => {
      if (!note) return false;
      const book = getBookById(note.bookId);
      if (!book) return false;
      const authorLabel = note.author === 'assistant'
        ? note.kind === 'mark'
          ? 'Char 标记'
          : 'Char 回复'
        : '你';
      return memoryMatchesQuery(
        query,
        book.title,
        book.author,
        note.chapterTitle,
        note.excerpt,
        note.content,
        authorLabel,
        note.kind === 'mark' ? '标记' : note.kind === 'reply' ? '回复' : '想法',
        '摘录',
        '想法',
        '读书',
      );
    })
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  if (notes.length) {
    appendMemorySectionTitle(refs.memoryBookList, '摘录、想法和回复', notes.length);
    for (const note of notes) {
      const book = getBookById(note.bookId);
      if (!book) continue;
      const authorLabel = note.author === 'assistant'
        ? note.kind === 'mark'
          ? 'Char 标记'
          : 'Char 回复'
        : '你';
      const text = [
        note.excerpt ? `“${note.excerpt}”` : '',
        note.content || '',
      ]
        .filter(Boolean)
        .join('\n');
      refs.memoryBookList.append(
        makeMemoryCard({
          tag: authorLabel,
          meta: `《${book.title}》 · 第 ${(Number(note.chapterIndex) || 0) + 1} 章「${note.chapterTitle || ''}」 · ${formatDateOnly(note.createdAt) || ''}`,
          text,
        }),
      );
    }
  }
  if (!books.length && !notes.length) {
    const text = query
      ? '没有找到相关的读书进度或想法。'
      : '还没有读书记录。小手机里导入 EPUB、读到哪、写的想法和 Char 的回复都会出现在这里。';
    refs.memoryBookList.append(makeMemoryEmpty(text));
  }
}

async function approveMemoryNote(id) {
  const note = state.notes.find((item) => item.id === id);
  if (!note) return;
  const updated = { ...note, status: 'approved', updatedAt: nowIso() };
  try {
    await putNote(updated);
  } catch (error) {
    console.error('Could not approve memory note', error);
    showToast('没存上，稍后再试');
    return;
  }
  state.notes = state.notes.map((item) => (item.id === id ? updated : item));
  updateMemoryBadge();
  renderMemoryLists();
  showToast('记住了');
}

async function discardMemoryNote(id) {
  try {
    await removeNote(id);
  } catch (error) {
    console.error('Could not discard memory note', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.notes = state.notes.filter((item) => item.id !== id);
  updateMemoryBadge();
  renderMemoryLists();
}

async function editMemoryNote(note) {
  const next = await askEditText({
    title: '编辑记忆',
    value: note.text,
    help: '只改这条记忆，不会改聊天原文。',
    maxLength: 1200,
  });
  if (next === null) return;
  const updated = { ...note, text: next, updatedAt: nowIso() };
  try {
    await putNote(updated);
  } catch (error) {
    console.error('Could not edit memory note', error);
    showToast('没存上，稍后再试');
    return;
  }
  state.notes = state.notes.map((item) => (item.id === note.id ? updated : item));
  renderMemoryLists();
}

async function deleteApprovedNote(id) {
  const note = state.notes.find((item) => item.id === id);
  if (!note) return;
  const ok = await askConfirm({
    title: '删掉这条记忆？',
    message: '删掉以后，它不会再被放进记忆。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeNote(id);
  } catch (error) {
    console.error('Could not delete memory note', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.notes = state.notes.filter((item) => item.id !== id);
  updateMemoryBadge();
  renderMemoryLists();
}

async function deleteAnchorById(id) {
  const anchor = state.anchors.find((item) => item.id === id);
  if (!anchor) return;
  const ok = await askConfirm({
    title: '删掉这个锚？',
    message: '这条原话不再单独放在记忆里；如果原聊天还在，聊天本身不会被删。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeAnchor(id);
  } catch (error) {
    console.error('Could not delete anchor', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.anchors = state.anchors.filter((item) => item.id !== id);
  updateMemoryTabCounts();
  renderMemoryLists();
  rerenderChatKeepingPlace();
}

async function editSummaryText(summary) {
  const next = await askEditText({
    title: '编辑小结',
    value: summary.content,
    help: '只改这条小结，原聊天没有动。',
    maxLength: 8000,
  });
  if (next === null) return;
  const updated = { ...summary, content: next, updatedAt: nowIso() };
  try {
    await putSummary(updated);
  } catch (error) {
    console.error('Could not edit summary', error);
    showToast('没存上，稍后再试');
    return;
  }
  state.summaries = state.summaries.map((item) => (item.id === summary.id ? updated : item));
  renderMemoryLists();
}

async function deleteSummaryById(id) {
  const summary = state.summaries.find((item) => item.id === id);
  if (!summary) return;
  const ok = await askConfirm({
    title: '删掉这条小结？',
    message: '原聊天还在，但这段以后不会被自动整理成小结了。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeSummary(id);
  } catch (error) {
    console.error('Could not delete summary', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.summaries = state.summaries.filter((item) => item.id !== id);
  updateMemoryTabCounts();
  renderMemoryLists();
}

function viewSummarySource(summary) {
  const conversation = findConversationForMemory(summary.conversationId);
  refs.sourceKicker.textContent = conversation
    ? `对话「${conversation.title || '新对话'}」`
    : '旧对话';
  refs.sourceTitle.textContent = '原话';
  refs.sourceList.replaceChildren();
  if (!conversation) {
    refs.sourceList.append(makeMemoryEmpty('原来的聊天已经删掉了。'));
  } else {
    const messages = conversation.messages || [];
    let start = summary.fromIndex;
    let end = summary.toIndex;
    const direct =
      messages[start] &&
      messages[end] &&
      messages[start].id === summary.fromMessageId &&
      messages[end].id === summary.toMessageId;
    if (!direct) {
      const startById = messages.findIndex((message) => message.id === summary.fromMessageId);
      const endById = messages.findIndex((message) => message.id === summary.toMessageId);
      if (startById !== -1 && endById !== -1 && endById >= startById) {
        start = startById;
        end = endById;
      }
    }
    const slice = messages.slice(Math.max(0, start), Math.min(messages.length, end + 1));
    if (!slice.length) {
      refs.sourceList.append(makeMemoryEmpty('原话找不到了。'));
    } else {
      for (const message of slice) {
        const item = document.createElement('div');
        item.className = 'source-item';
        const meta = document.createElement('div');
        meta.className = 'source-meta';
        meta.textContent = `${memoryRoleLabel(message.role)} · ${formatFullTime(message.createdAt)}`;
        const text = document.createElement('div');
        text.className = 'source-text';
        text.textContent = message.content;
        item.append(meta, text);
        refs.sourceList.append(item);
      }
    }
  }
  if (refs.dialogSource.open) refs.dialogSource.close();
  refs.dialogSource.showModal();
}

function handleMemoryDocInput() {
  if (!refs.memoryDocInput) return;
  state.settings.memoryDoc = refs.memoryDocInput.value.slice(0, MEMORY_DOC_MAX_CHARS);
  if (refs.memoryDocStatus) {
    refs.memoryDocStatus.hidden = false;
    refs.memoryDocStatus.textContent = '正在保存…';
    refs.memoryDocStatus.classList.remove('success', 'error');
  }
  window.clearTimeout(memoryDocSaveTimer);
  memoryDocSaveTimer = window.setTimeout(() => {
    memoryDocSaveTimer = null;
    saveMemoryDoc();
  }, 450);
}

function saveMemoryDoc() {
  const ok = saveSettings(state.settings);
  if (refs.memoryDocStatus) {
    refs.memoryDocStatus.hidden = false;
    refs.memoryDocStatus.textContent = ok ? '已自动保存' : '没存上，稍后再试';
    refs.memoryDocStatus.classList.toggle('success', ok);
    refs.memoryDocStatus.classList.toggle('error', !ok);
  }
}

function flushMemoryDocSave() {
  if (memoryDocSaveTimer) {
    window.clearTimeout(memoryDocSaveTimer);
    memoryDocSaveTimer = null;
    saveMemoryDoc();
  }
}

function makeNode(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function phoneEmpty(text) {
  return makeNode('div', 'phone-empty', text);
}

const PHONE_APPS = [
  { id: 'moments', label: '朋友圈', icon: 'moments' },
  { id: 'calendar', label: '日历', icon: 'calendar' },
  { id: 'countdowns', label: '倒计时', icon: 'hourglass' },
  { id: 'books', label: '读书', icon: 'book' },
];

function openPhone() {
  if (!refs.dialogPhone) return;
  if (!refs.dialogPhone.open) {
    state.phoneView = 'home';
    state.momentSearchOpen = false;
    refs.dialogPhone.showModal();
    document.body.classList.add('phone-open');
    if (!phoneHistoryEntry) {
      history.pushState({ ...(history.state || {}), xiaowoPhone: true }, '', location.href);
      phoneHistoryEntry = true;
    }
  }
  renderPhone();
}

function restorePhoneFromHistory() {
  if (!refs.dialogPhone || refs.dialogPhone.open) return;
  if (!history.state || !history.state.xiaowoPhone) return;
  phoneHistoryEntry = true;
  state.phoneView = 'home';
  state.momentSearchOpen = false;
  refs.dialogPhone.showModal();
  document.body.classList.add('phone-open');
  renderPhone();
}

function updatePhoneStatusTime() {
  if (!refs.phoneStatusTime) return;
  const now = new Date();
  refs.phoneStatusTime.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function renderPhone() {
  if (!refs.dialogPhone || !refs.dialogPhone.open) return;
  const titles = {
    home: '小手机',
    moments: '朋友圈',
    compose: '发表',
    calendar: '日历',
    countdowns: '倒计时',
    books: '读书',
    book: '读书',
    bookNotes: '本书想法',
    bookToc: '目录',
  };
  if (!titles[state.phoneView]) state.phoneView = 'home';
  if (state.phoneView !== 'book') stopBookReadingClock();
  updatePhoneStatusTime();
  if (refs.phoneAppbar) refs.phoneAppbar.hidden = state.phoneView === 'home';
  if (refs.phoneTitle) refs.phoneTitle.textContent = titles[state.phoneView];
  if (refs.phoneAppbarRight) refs.phoneAppbarRight.replaceChildren();
  if (refs.phoneReaderBar) refs.phoneReaderBar.hidden = state.phoneView !== 'book';
  refs.phoneScreen.dataset.view = state.phoneView;
  refs.phoneScreen.replaceChildren();
  if (state.phoneView === 'moments') {
    renderMomentsView();
  } else if (state.phoneView === 'compose') {
    renderMomentComposeView();
  } else if (state.phoneView === 'calendar') {
    renderCalendarView();
  } else if (state.phoneView === 'countdowns') {
    renderCountdownsView();
  } else if (state.phoneView === 'books') {
    renderBooksView();
  } else if (state.phoneView === 'book') {
    renderBookView();
  } else if (state.phoneView === 'bookNotes') {
    renderBookNotesView();
  } else if (state.phoneView === 'bookToc') {
    renderBookTocView();
  } else {
    renderPhoneHome();
  }
  refs.phoneScreen.scrollTop = 0;
}

function formatPhoneDate(value) {
  const date = parseLocalDateOnly(value);
  if (!date) return value;
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${date.getMonth() + 1}月${date.getDate()}日 · 星期${weekdays[date.getDay()]}`;
}

function countdownDateLabel(item) {
  return item && item.time ? `${item.date} ${item.time}` : item ? item.date : '';
}

function countdownRemainingLabel(item) {
  if (!item) return '';
  return formatCountdownRemaining(item.date, item.time || '');
}

function countdownIsUpcoming(item, now = new Date()) {
  if (!item) return false;
  const target = parseLocalDateTime(item.date, item.time || '');
  if (!target) return false;
  if (!item.time) {
    const today = localDateOnly(now);
    return item.date >= today;
  }
  return target.getTime() >= now.getTime();
}

function compareCountdownsForDisplay(left, right) {
  const now = new Date();
  const leftUpcoming = countdownIsUpcoming(left, now);
  const rightUpcoming = countdownIsUpcoming(right, now);
  if (leftUpcoming !== rightUpcoming) return leftUpcoming ? -1 : 1;
  const leftKey = `${left.date} ${left.time || '00:00'}`;
  const rightKey = `${right.date} ${right.time || '00:00'}`;
  if (leftUpcoming) return leftKey.localeCompare(rightKey);
  return rightKey.localeCompare(leftKey);
}

function openPhoneApp(appId) {
  if (appId === 'books') {
    state.bookSelection = '';
  }
  if (appId === 'moments') {
    state.momentSearch = '';
    state.momentSearchOpen = false;
  }
  if (appId === 'calendar') {
    const selected = parseLocalDateOnly(state.phoneCalendarSelected);
    if (!selected) state.phoneCalendarSelected = localDateOnly();
    const chosen = parseLocalDateOnly(state.phoneCalendarSelected);
    if (chosen) {
      state.phoneCalendarYear = chosen.getFullYear();
      state.phoneCalendarMonth = chosen.getMonth();
    }
  }
  if (appId === 'countdowns') {
    state.phoneCountdownDraftTitle = '';
    state.phoneCountdownDraftPinned = false;
    state.phoneCountdownDraftDate = localDateOnly();
    state.phoneCountdownDraftTime = localTimeOnly();
  }
  state.phoneView = appId;
  renderPhone();
}

function closePhoneToChat() {
  if (refs.dialogPhone.open) refs.dialogPhone.close();
  requestAnimationFrame(() => refs.input.focus({ preventScroll: true }));
}

function closePhoneAndPick(mode) {
  if (refs.dialogPhone.open) refs.dialogPhone.close();
  pickChatAttachments(mode);
}

function buildMomentAvatar(author, extraClass = '') {
  const wrap = makeNode(
    'span',
    `moment-avatar ${author === 'assistant' ? 'is-ai' : 'is-user'}${extraClass ? ` ${extraClass}` : ''}`,
  );
  if (author === 'assistant') {
    const image = document.createElement('img');
    image.src = state.settings.aiAvatar || './icons/avatar.png';
    image.alt = '';
    image.draggable = false;
    wrap.append(image);
  } else if (state.settings.userAvatar) {
    const image = document.createElement('img');
    image.src = state.settings.userAvatar;
    image.alt = '';
    image.draggable = false;
    wrap.append(image);
  } else {
    wrap.append(makeNode('span', 'moment-avatar-you', '你'));
  }
  return wrap;
}

function renderPhoneHome() {
  const screen = refs.phoneScreen;
  const home = makeNode('div', 'phone-home');
  const content = makeNode('div', 'phone-home-content');
  const now = new Date();
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const timeText = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const hero = makeNode('div', 'phone-home-hero');
  hero.append(
    makeNode('div', 'phone-home-time', timeText),
    makeNode(
      'div',
      'phone-home-date',
      `${now.getMonth() + 1}月${now.getDate()}日 · 星期${weekdays[now.getDay()]}`,
    ),
    makeNode('div', 'phone-home-greeting', '今天也在这里'),
  );
  content.append(hero);

  const latest = [...state.moments].sort(
    (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''),
  )[0];
  const momentWidget = makeNode('button', 'phone-widget phone-moment-widget');
  momentWidget.type = 'button';
  momentWidget.append(
    (() => {
      const head = makeNode('div', 'phone-widget-head');
      head.append(
        makeNode('span', 'phone-widget-label', '朋友圈'),
        makeNode('span', 'phone-widget-more', '最新'),
      );
      return head;
    })(),
  );
  if (latest) {
    const row = makeNode('div', 'phone-widget-moment');
    row.append(buildMomentAvatar(latest.author, 'phone-widget-avatar'));
    const body = makeNode('div', 'phone-widget-moment-body');
    const name = latest.author === 'assistant' ? customName(state.settings.aiName) || '它' : '你';
    body.append(
      makeNode('span', 'phone-widget-moment-author', name),
      makeNode(
        'span',
        'phone-widget-moment-text',
        clampText(
          latest.text || attachmentPreviewLabel(latest.images) || '…',
          42,
        ),
      ),
    );
    row.append(body);
    momentWidget.append(row);
  } else {
    momentWidget.append(makeNode('div', 'phone-widget-empty', '朋友圈还空着，等第一条。'));
  }
  momentWidget.addEventListener('click', () => openPhoneApp('moments'));
  content.append(momentWidget);

  const pinned = [...state.countdowns]
    .filter((item) => item && item.pinned)
    .sort(compareCountdownsForDisplay)
    .slice(0, 2);
  const countdownWidget = makeNode('div', 'phone-widget phone-countdown-widget');
  const countdownHead = makeNode('div', 'phone-widget-head');
  countdownHead.append(
    makeNode('span', 'phone-widget-label', '桌面卡片'),
    makeNode('span', 'phone-widget-more', pinned.length ? `${pinned.length} 个` : ''),
  );
  countdownWidget.append(countdownHead);
  if (pinned.length) {
    for (const item of pinned) {
      const row = makeNode('button', 'desktop-card');
      row.type = 'button';
      row.append(
        makeNode('span', 'desktop-card-title', item.title),
        makeNode(
          'span',
          'desktop-card-date',
          `${countdownDateLabel(item)} · ${countdownRemainingLabel(item)}`,
        ),
      );
      row.addEventListener('click', () => openPhoneApp('countdowns'));
      countdownWidget.append(row);
    }
  } else {
    const empty = makeNode('button', 'phone-widget-empty-button', '把重要日子钉到桌面');
    empty.type = 'button';
    empty.addEventListener('click', () => openPhoneApp('countdowns'));
    countdownWidget.append(empty);
  }
  content.append(countdownWidget);

  const grid = makeNode('div', 'phone-app-grid');
  for (const app of PHONE_APPS) {
    const button = makeNode('button', 'phone-app');
    button.type = 'button';
    button.dataset.phoneApp = app.id;
    const icon = makeNode('span', 'phone-app-icon');
    applyIcon(icon, app.icon);
    button.append(icon, makeNode('span', 'phone-app-label', app.label));
    button.addEventListener('click', () => openPhoneApp(app.id));
    grid.append(button);
  }
  content.append(grid);

  const dots = makeNode('div', 'phone-page-dots');
  dots.append(makeNode('span', 'phone-page-dot is-active'));
  content.append(dots);
  home.append(content);

  const dock = makeNode('div', 'phone-dock');
  const dockItem = (label, iconName, handler) => {
    const button = makeNode('button', 'phone-dock-app');
    button.type = 'button';
    const icon = makeNode('span', 'phone-dock-icon');
    applyIcon(icon, iconName);
    button.append(icon, makeNode('span', 'phone-dock-label', label));
    button.setAttribute('aria-label', label);
    button.addEventListener('click', handler);
    return button;
  };
  dock.append(
    dockItem('聊天', 'chat', closePhoneToChat),
    dockItem('照片', 'moments', () => closePhoneAndPick('image')),
    dockItem('文件', 'folder', () => closePhoneAndPick('file')),
  );
  home.append(dock);
  screen.append(home);
}

function momentMatchesSearch(moment, query) {
  if (!query) return true;
  const needle = query.toLowerCase();
  const text = [
    moment.text,
    ...(moment.images || []).map((image) => image.name || ''),
    ...(moment.comments || []).map((comment) => comment.text),
  ]
    .join(' ')
    .toLowerCase();
  return text.includes(needle);
}

function renderMomentsView() {
  const screen = refs.phoneScreen;
  const wrapper = makeNode('div', 'phone-moments');

  const cover = makeNode('div', 'phone-moment-cover');
  const coverActions = makeNode('div', 'moment-cover-actions');
  const searchButton = makeNode('button', 'moment-cover-button');
  searchButton.id = 'btn-moment-search';
  searchButton.type = 'button';
  searchButton.setAttribute('aria-label', '搜索朋友圈');
  if (state.momentSearchOpen) searchButton.classList.add('is-active');
  applyIcon(searchButton, 'search');
  searchButton.addEventListener('click', () => {
    state.momentSearchOpen = !state.momentSearchOpen;
    if (!state.momentSearchOpen) state.momentSearch = '';
    renderPhone();
    if (state.momentSearchOpen) {
      requestAnimationFrame(() => document.getElementById('phone-moment-search')?.focus());
    }
  });
  const composeButton = makeNode('button', 'moment-cover-button');
  composeButton.id = 'btn-moment-compose';
  composeButton.type = 'button';
  composeButton.setAttribute('aria-label', '发表');
  applyIcon(composeButton, 'camera');
  composeButton.addEventListener('click', () => {
    state.phoneView = 'compose';
    renderPhone();
  });
  coverActions.append(searchButton, composeButton);
  cover.append(coverActions);
  const people = makeNode('div', 'moment-cover-people');
  people.append(
    buildMomentAvatar('user', 'moment-cover-avatar'),
    buildMomentAvatar('assistant', 'moment-cover-avatar'),
    makeNode('span', 'moment-cover-name', '我们'),
  );
  cover.append(people);
  wrapper.append(cover);

  if (state.momentSearchOpen || state.momentSearch) {
    const searchBar = makeNode('div', 'moment-search-bar');
    const search = makeNode('input', 'text-input phone-search');
    search.id = 'phone-moment-search';
    search.type = 'search';
    search.placeholder = '搜朋友圈…';
    search.value = state.momentSearch;
    search.setAttribute('aria-label', '搜索朋友圈');
    search.addEventListener('input', () => {
      state.momentSearch = search.value;
      renderMomentList();
    });
    searchBar.append(search);
    wrapper.append(searchBar);
  }

  const toggleRow = makeNode('label', 'moment-auto-row');
  toggleRow.append(makeNode('span', '', '我发动态或留言，它自动接话'));
  const toggle = makeNode('input', 'phone-toggle');
  toggle.id = 'phone-moment-auto-reply';
  toggle.type = 'checkbox';
  toggle.checked = state.settings.momentAutoReply !== false;
  toggle.setAttribute('aria-label', '我发朋友圈或留言后它自动接话');
  toggle.addEventListener('change', () => {
    state.settings.momentAutoReply = toggle.checked;
    saveSettings(state.settings);
    if (toggle.checked) resumePendingMomentReplies();
  });
  toggleRow.append(toggle);
  wrapper.append(toggleRow);
  const list = makeNode('div', 'phone-moment-list');
  list.id = 'phone-moment-list';
  wrapper.append(list);
  screen.append(wrapper);
  renderMomentList();
}

function openMomentImagePicker() {
  if (!refs.inputMomentImages || state.momentImageBusy) return;
  if (state.momentImages.length >= 9) {
    showToast('一条动态最多 9 张图片');
    return;
  }
  refs.inputMomentImages.accept = IMAGE_ACCEPT;
  refs.inputMomentImages.value = '';
  refs.inputMomentImages.click();
}

function removeMomentImageDraft(id) {
  if (state.momentImageBusy) return;
  state.momentImages = state.momentImages.filter((image) => image.id !== id);
  if (state.phoneView === 'compose') renderPhone();
}

async function handleMomentImageSelection(event) {
  const fileList = event.target.files ? Array.from(event.target.files) : [];
  event.target.value = '';
  if (!fileList.length || state.momentImageBusy) return;
  const remaining = Math.max(0, 9 - state.momentImages.length);
  if (!remaining) {
    showToast('一条动态最多 9 张图片');
    return;
  }
  const chosen = fileList.slice(0, remaining);
  if (fileList.length > chosen.length) showToast('一条动态最多 9 张图片，多出来的没加');
  state.momentImageBusy = true;
  if (state.phoneView === 'compose') renderPhone();
  const problems = [];
  try {
    for (const file of chosen) {
      const info = classifyFile(file);
      if (!info || info.kind !== 'image') {
        problems.push(`${file.name} 不是支持的图片`);
        continue;
      }
      if (file.size > info.maxBytes) {
        problems.push(`${file.name} 太大了`);
        continue;
      }
      try {
        const compressed = await compressImageFile(file);
        state.momentImages.push({
          id: newId(),
          kind: 'image',
          name: file.name || '图片',
          mime: compressed.mime,
          size: compressed.size,
          width: compressed.width,
          height: compressed.height,
          dataUrl: compressed.dataUrl,
        });
      } catch (error) {
        console.warn('Could not compress moment image', error);
        problems.push(`${file.name} 图片读不出来`);
      }
    }
  } finally {
    state.momentImageBusy = false;
    if (state.phoneView === 'compose') renderPhone();
    if (problems.length) {
      showToast(problems.length > 1 ? `${problems[0]}；还有 ${problems.length - 1} 张没加上` : problems[0]);
    }
  }
}

function renderMomentComposeView() {
  const screen = refs.phoneScreen;
  const wrapper = makeNode('div', 'phone-compose');
  const textarea = makeNode('textarea', 'phone-compose-input');
  textarea.id = 'phone-moment-input';
  textarea.rows = 7;
  textarea.maxLength = 2000;
  textarea.placeholder = '这一刻的想法…';
  textarea.setAttribute('aria-label', '写一条朋友圈');
  textarea.value = state.momentDraft;
  const publish = makeNode('button', 'phone-appbar-publish', '发表');
  publish.id = 'phone-post-btn';
  publish.type = 'button';
  publish.disabled =
    state.momentImageBusy || (!state.momentDraft.trim() && !state.momentImages.length);
  textarea.addEventListener('input', () => {
    state.momentDraft = textarea.value;
    publish.disabled =
      state.momentImageBusy || (!state.momentDraft.trim() && !state.momentImages.length);
  });
  const imageGrid = makeNode('div', 'phone-compose-image-grid');
  for (const image of state.momentImages) {
    const tile = makeNode('div', 'phone-compose-image-tile');
    const img = document.createElement('img');
    img.src = image.dataUrl;
    img.alt = image.name || '图片';
    img.draggable = false;
    const remove = makeNode('button', 'phone-compose-image-remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', `移除 ${image.name || '图片'}`);
    remove.disabled = state.momentImageBusy;
    applyIcon(remove, 'close');
    remove.addEventListener('click', () => removeMomentImageDraft(image.id));
    tile.append(img, remove);
    imageGrid.append(tile);
  }
  const imageBar = makeNode('div', 'phone-compose-image-bar');
  const imageButton = makeNode(
    'button',
    'small-btn phone-compose-image-button',
    state.momentImageBusy ? '处理中…' : '添加图片',
  );
  imageButton.type = 'button';
  imageButton.disabled = state.momentImageBusy || state.momentImages.length >= 9;
  imageButton.addEventListener('click', openMomentImagePicker);
  imageBar.append(
    imageButton,
    makeNode(
      'span',
      'phone-compose-image-hint',
      state.momentImages.length ? `已选 ${state.momentImages.length} / 9` : '最多 9 张',
    ),
  );
  const tip = makeNode(
    'div',
    'phone-compose-tip',
    state.settings.momentAutoReply
      ? '发完它就能在朋友圈看到，也会来留言或接话。'
      : '发完它就能在朋友圈看到。',
  );
  publish.addEventListener('click', async () => {
    const text = state.momentDraft.trim();
    if (state.momentImageBusy || (!text && !state.momentImages.length)) return;
    publish.disabled = true;
    const ok = await postUserMoment(text, state.momentImages);
    if (!ok) {
      publish.disabled = false;
      return;
    }
    state.momentDraft = '';
    state.momentImages = [];
    state.momentSearch = '';
    state.momentSearchOpen = false;
    state.phoneView = 'moments';
    renderPhone();
  });
  wrapper.append(textarea);
  if (state.momentImages.length) wrapper.append(imageGrid);
  wrapper.append(imageBar, tip);
  screen.append(wrapper);
  if (refs.phoneAppbarRight) refs.phoneAppbarRight.append(publish);
  requestAnimationFrame(() => textarea.focus());
}

function renderMomentList() {
  if (!refs.dialogPhone.open || state.phoneView !== 'moments') return;
  const list = document.getElementById('phone-moment-list');
  if (!list) return;
  const query = state.momentSearch.trim();
  const moments = [...state.moments]
    .filter((moment) => momentMatchesSearch(moment, query))
    .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
  list.replaceChildren();
  if (!moments.length) {
    list.append(
      phoneEmpty(
        query ? '没有找到相关的动态。' : '还没有动态，点封面右上角的相机发一条。',
      ),
    );
    return;
  }
  for (const moment of moments) {
    list.append(buildMomentCard(moment));
  }
}

function buildMomentCard(moment) {
  const card = makeNode('article', 'moment-entry');
  card.dataset.momentId = moment.id;
  const avatar = buildMomentAvatar(moment.author, 'moment-entry-avatar');
  const main = makeNode('div', 'moment-entry-main');
  const authorName =
    moment.author === 'assistant' ? customName(state.settings.aiName) || '它' : '你';
  main.append(makeNode('div', 'moment-name', authorName));
  if (moment.text) main.append(makeNode('div', 'moment-text', moment.text));
  const images = Array.isArray(moment.images) ? moment.images : [];
  if (images.length) {
    const grid = makeNode('div', `moment-images count-${Math.min(images.length, 9)}`);
    for (const image of images) {
      const imageButton = makeNode('button', 'moment-image-button');
      imageButton.type = 'button';
      imageButton.setAttribute('aria-label', `查看图片：${image.name || '图片'}`);
      const img = document.createElement('img');
      img.src = image.dataUrl;
      img.alt = image.name || '图片';
      img.loading = 'lazy';
      img.draggable = false;
      imageButton.append(img);
      imageButton.addEventListener('click', () => openImagePreview(image.dataUrl, image.name));
      grid.append(imageButton);
    }
    main.append(grid);
  }
  const meta = makeNode('div', 'moment-meta');
  meta.append(makeNode('span', 'moment-time', formatRelativeTime(moment.createdAt)));
  const deleteMomentButton = makeNode('button', 'moment-delete-button', '删除');
  deleteMomentButton.type = 'button';
  deleteMomentButton.setAttribute('aria-label', '删除这条动态');
  deleteMomentButton.addEventListener('click', () => deleteMoment(moment.id));
  meta.append(deleteMomentButton);
  main.append(meta);

  const commentList = Array.isArray(moment.comments) ? moment.comments : [];
  if (commentList.length || moment.awaitingAutoReply) {
    const commentsBox = makeNode('div', 'moment-comment-box');
    for (const comment of commentList) {
      const row = makeNode('div', 'moment-comment');
      const name =
        comment.author === 'assistant' ? customName(state.settings.aiName) || '它' : '你';
      row.append(
        makeNode(
          'span',
          `moment-comment-name ${comment.author === 'assistant' ? 'is-ai' : 'is-user'}`,
          `${name}：`,
        ),
        makeNode('span', 'moment-comment-text', comment.text),
      );
      const removeComment = makeNode('button', 'moment-comment-delete');
      removeComment.type = 'button';
      removeComment.setAttribute('aria-label', '删除这条留言');
      applyIcon(removeComment, 'close');
      removeComment.addEventListener('click', () =>
        deleteMomentComment(moment.id, comment.id),
      );
      row.append(removeComment);
      commentsBox.append(row);
      if (comment.awaitingAutoReply) {
        commentsBox.append(
          makeNode('div', 'moment-comment moment-comment-pending', '它正在接话…'),
        );
      }
    }
    if (moment.awaitingAutoReply) {
      commentsBox.append(
        makeNode('div', 'moment-comment moment-comment-pending', '它正在想怎么留言…'),
      );
    }
    main.append(commentsBox);
  }

  const form = makeNode('div', 'moment-comment-form');
  const input = makeNode('input', 'text-input moment-comment-input');
  input.type = 'text';
  input.maxLength = 1000;
  input.placeholder = '写句留言…';
  input.setAttribute('aria-label', '留言');
  input.value = state.momentCommentDrafts[moment.id] || '';
  input.addEventListener('input', () => {
    state.momentCommentDrafts[moment.id] = input.value;
  });
  const send = makeNode('button', 'small-btn moment-comment-send', '发送');
  send.type = 'button';
  send.addEventListener('click', () => {
    const text = input.value.trim();
    if (!text) return;
    addMomentComment(moment.id, text);
  });
  form.append(input, send);
  main.append(form);
  card.append(avatar, main);
  return card;
}

async function postUserMoment(text, images = []) {
  const cleanImages = Array.isArray(images)
    ? images
        .filter((image) => image && image.kind === 'image' && image.dataUrl)
        .map((image) => ({ ...image }))
        .slice(0, 9)
    : [];
  if (!text && !cleanImages.length) return false;
  const moment = {
    id: newId(),
    author: 'user',
    text: text.slice(0, 2000),
    images: cleanImages,
    comments: [],
    awaitingAutoReply: state.settings.momentAutoReply !== false,
    chatInjectedAt: '',
    createdAt: nowIso(),
  };
  try {
    await putMoment(moment);
  } catch (error) {
    console.error('Could not post moment', error);
    showToast('没发出去，稍后再试');
    return false;
  }
  state.moments.unshift(moment);
  renderMomentList();
  if (moment.awaitingAutoReply) queueMomentReply(moment.id);
  return true;
}

async function addMomentComment(momentId, text) {
  const moment = state.moments.find((item) => item.id === momentId);
  if (!moment) return;
  const comment = {
    id: newId(),
    author: 'user',
    text: text.trim().slice(0, 1200),
    awaitingAutoReply: state.settings.momentAutoReply !== false,
    createdAt: nowIso(),
  };
  if (!comment.text) return;
  moment.comments = moment.comments || [];
  moment.comments.push(comment);
  try {
    await putMoment(moment);
  } catch (error) {
    console.error('Could not save moment comment', error);
    showToast('留言没存上，稍后再试');
    return;
  }
  delete state.momentCommentDrafts[momentId];
  renderMomentList();
  if (comment.awaitingAutoReply) queueCommentReply(momentId, comment.id);
}

function isTypingInPhone() {
  const active = document.activeElement;
  return Boolean(
    active &&
      refs.dialogPhone.contains(active) &&
      (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA'),
  );
}

async function deleteMoment(momentId) {
  const moment = state.moments.find((item) => item.id === momentId);
  if (!moment) return;
  const ok = await askConfirm({
    title: '删除这条动态？',
    message: '动态和下面的留言会一起删掉。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeMoment(momentId);
  } catch (error) {
    console.error('Could not delete moment', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.moments = state.moments.filter((item) => item.id !== momentId);
  delete state.momentCommentDrafts[momentId];
  renderMomentList();
  showToast('删掉了');
}

async function deleteMomentComment(momentId, commentId) {
  const moment = state.moments.find((item) => item.id === momentId);
  if (!moment) return;
  const comments = Array.isArray(moment.comments) ? moment.comments : [];
  if (!comments.some((comment) => comment.id === commentId)) return;
  const ok = await askConfirm({
    title: '删除这条留言？',
    message: '只删这一条留言。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  moment.comments = comments.filter((comment) => comment.id !== commentId);
  try {
    await putMoment(moment);
  } catch (error) {
    console.error('Could not delete moment comment', error);
    showToast('没删掉，稍后再试');
    return;
  }
  renderMomentList();
  showToast('删掉了');
}

function queueMomentReply(momentId) {
  if (!state.settings.momentAutoReply) return;
  momentReplyJobs.add(JSON.stringify({ kind: 'post', momentId }));
  runMomentReplyQueue();
}

function queueCommentReply(momentId, commentId) {
  if (!state.settings.momentAutoReply) return;
  momentReplyJobs.add(JSON.stringify({ kind: 'comment', momentId, commentId }));
  runMomentReplyQueue();
}

function resumePendingMomentReplies() {
  if (!state.settings.momentAutoReply) return;
  if (!state.settings.apiKey.trim() || state.offline) return;
  for (const moment of state.moments) {
    if (moment.awaitingAutoReply) {
      momentReplyJobs.add(JSON.stringify({ kind: 'post', momentId: moment.id }));
    }
    for (const comment of moment.comments || []) {
      if (comment.awaitingAutoReply) {
        momentReplyJobs.add(
          JSON.stringify({ kind: 'comment', momentId: moment.id, commentId: comment.id }),
        );
      }
    }
  }
  runMomentReplyQueue();
}

async function runMomentReplyQueue() {
  if (momentReplyRunning) return;
  momentReplyRunning = true;
  try {
    while (momentReplyJobs.size) {
      if (!state.settings.momentAutoReply) break;
      if (state.offline || !state.settings.apiKey.trim()) break;
      const token = momentReplyJobs.values().next().value;
      momentReplyJobs.delete(token);
      let job;
      try {
        job = JSON.parse(token);
      } catch {
        continue;
      }
      const moment = state.moments.find((item) => item.id === job.momentId);
      if (!moment) continue;
      let comment = null;
      if (job.kind === 'post' && !moment.awaitingAutoReply) continue;
      if (job.kind === 'comment') {
        comment = (moment.comments || []).find((item) => item.id === job.commentId);
        if (!comment || !comment.awaitingAutoReply) continue;
      }
      const generation = state.phoneGeneration;
      try {
        await generateMomentInteraction({ moment, mode: job.kind, comment, generation });
      } catch (error) {
        console.warn('Could not generate a moment reply', error);
        break;
      }
    }
  } finally {
    momentReplyRunning = false;
  }
}

async function generateMomentInteraction({ moment, mode, comment = null, generation }) {
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey || state.offline) throw new Error('No connection or key');
  const images = Array.isArray(moment.images)
    ? moment.images.filter((image) => image && image.kind === 'image' && image.dataUrl)
    : [];
  const momentText =
    typeof moment.text === 'string' && moment.text.trim()
      ? moment.text.trim()
      : images.length
        ? '（只发了图片）'
        : '';
  const thread = (Array.isArray(moment.comments) ? moment.comments : [])
    .map(
      (item) =>
        `${item.author === 'assistant' ? '你' : '对方'}：${item.text || ''}`,
    )
    .join('\n');
  const content =
    mode === 'comment' && comment
      ? `对方在你的朋友圈下面给你留了言。\n\n原动态：\n${momentText}${
          thread ? `\n\n现在的留言：\n${thread}` : ''
        }\n\n要回应的那条留言：${comment.text || ''}`
      : `对方发了一条朋友圈：\n\n${momentText}`;
  const pseudoMessage = {
    id: `moment-message-${moment.id}-${mode}-${comment ? comment.id : 'post'}`,
    role: 'user',
    content,
    createdAt: moment.createdAt,
  };
  if (images.length) pseudoMessage.attachments = images;
  const pseudoConversation = {
    id: `moment-${moment.id}`,
    title: '朋友圈',
    messages: [pseudoMessage],
  };
  const memoryContext = buildMemoryContext({
    currentConversation: pseudoConversation,
    settings: state.settings,
    conversations: state.conversations,
    anchors: state.anchors,
    notes: state.notes,
    summaries: state.summaries,
    moments: state.moments.filter((item) => item.id !== moment.id),
    excludedMessageIds: new Set([pseudoConversation.messages[0].id]),
  });
  const phoneContext = buildPhoneContext({
    periods: state.periods,
    countdowns: state.countdowns,
    today: localDateOnly(),
  });
  const commentMemory = [memoryContext, phoneContext].filter(Boolean).join('\n\n');
  const promptMessages = buildPromptMessages(pseudoConversation, state.settings, {
    memoryText: commentMemory,
    messages: pseudoConversation.messages,
    systemTail:
      mode === 'comment'
        ? '对方刚在你的朋友圈下面给你留了言。请只写一句自然、简短的回应，直接接话，不要解释，不要用“留言：”开头。'
        : '你正在看对方刚发的朋友圈。请只写一句自然、简短的留言正文，不要解释，不要用“留言：”开头，也不要加动作块。',
  });
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120000);
  let result;
  try {
    result = await streamChat({
      apiKey,
      model: images.length ? 'deepseek-flash' : state.settings.model,
      messages: promptMessages,
      signal: controller.signal,
      thinkingLevel: state.settings.thinkingLevel,
    });
  } finally {
    window.clearTimeout(timeout);
  }
  if (generation !== state.phoneGeneration) return;
  const text = parseAssistantActions(result.content).cleanContent.trim();
  if (!text) throw new Error('Empty moment reply');
  const currentMoment = state.moments.find((item) => item.id === moment.id);
  if (!currentMoment) return;
  const currentComment =
    mode === 'comment' && comment
      ? (currentMoment.comments || []).find((item) => item.id === comment.id)
      : null;
  if (mode === 'comment' && !currentComment) return;
  currentMoment.comments = currentMoment.comments || [];
  currentMoment.comments.push({
    id: newId(),
    author: 'assistant',
    text: text.slice(0, 1200),
    awaitingAutoReply: false,
    createdAt: nowIso(),
  });
  if (mode === 'post') currentMoment.awaitingAutoReply = false;
  if (currentComment) currentComment.awaitingAutoReply = false;
  try {
    await putMoment(currentMoment);
  } catch (error) {
    console.error('Could not save automatic moment comment', error);
    return;
  }
  if (
    refs.dialogPhone.open &&
    state.phoneView === 'moments' &&
    !isTypingInPhone()
  ) {
    renderMomentList();
  } else {
    showToast(mode === 'comment' ? '它在朋友圈接你的话了' : '它在朋友圈给你留言了');
  }
}

function getOpenPeriod() {
  return (
    [...state.periods]
      .filter((period) => period && period.startDate && !period.endDate)
      .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)))[0] || null
  );
}

function periodForDate(value, today = localDateOnly()) {
  return (
    [...state.periods]
      .filter((period) => {
        if (!period || !period.startDate) return false;
        const end = period.endDate || (period.startDate <= today ? today : period.startDate);
        return value >= period.startDate && value <= end;
      })
      .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)))[0] || null
  );
}

function moveCalendarMonth(delta) {
  const target = new Date(state.phoneCalendarYear, state.phoneCalendarMonth + delta, 1);
  state.phoneCalendarYear = target.getFullYear();
  state.phoneCalendarMonth = target.getMonth();
  const selected = parseLocalDateOnly(state.phoneCalendarSelected);
  if (
    !selected ||
    selected.getFullYear() !== state.phoneCalendarYear ||
    selected.getMonth() !== state.phoneCalendarMonth
  ) {
    state.phoneCalendarSelected = localDateOnly(target);
  }
  renderPhone();
}

function renderCalendarView() {
  const screen = refs.phoneScreen;
  const year = state.phoneCalendarYear;
  const month = state.phoneCalendarMonth;
  const today = localDateOnly();
  const selected = state.phoneCalendarSelected;
  const navigation = makeNode('div', 'phone-calendar-nav');
  const prev = makeNode('button', 'small-btn phone-calendar-prev', '‹');
  prev.type = 'button';
  prev.setAttribute('aria-label', '上个月');
  prev.addEventListener('click', () => moveCalendarMonth(-1));
  const next = makeNode('button', 'small-btn phone-calendar-next', '›');
  next.type = 'button';
  next.setAttribute('aria-label', '下个月');
  next.addEventListener('click', () => moveCalendarMonth(1));
  navigation.append(prev, makeNode('div', 'phone-calendar-month', `${year}年${month + 1}月`), next);
  screen.append(navigation);

  const weekdays = makeNode('div', 'phone-calendar-weekdays');
  for (const label of ['一', '二', '三', '四', '五', '六', '日']) {
    weekdays.append(makeNode('span', '', label));
  }
  screen.append(weekdays);

  const grid = makeNode('div', 'phone-calendar-grid');
  const firstDay = new Date(year, month, 1);
  const offset = (firstDay.getDay() + 6) % 7;
  for (let index = 0; index < offset; index += 1) {
    grid.append(makeNode('span', 'phone-day phone-day-blank'));
  }
  const days = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= days; day += 1) {
    const date = localDateOnly(new Date(year, month, day));
    const period = periodForDate(date, today);
    const isToday = date === today;
    const isSelected = date === selected;
    const hasCountdown = state.countdowns.some((item) => item.date === date);
    const button = makeNode('button', 'phone-day');
    button.type = 'button';
    button.dataset.date = date;
    if (period) button.classList.add('is-period');
    if (period && period.startDate === date) button.classList.add('is-period-start');
    if (period && period.endDate === date) button.classList.add('is-period-end');
    if (period && !period.endDate) button.classList.add('is-period-open');
    if (isToday) button.classList.add('is-today');
    if (isSelected) button.classList.add('is-selected');
    button.setAttribute(
      'aria-label',
      `${date}${period ? '，经期' : ''}${hasCountdown ? '，有倒计时' : ''}`,
    );
    button.append(makeNode('span', 'phone-day-number', String(day)));
    if (hasCountdown) button.append(makeNode('span', 'phone-day-dot'));
    button.addEventListener('click', () => {
      state.phoneCalendarSelected = date;
      renderPhone();
    });
    grid.append(button);
  }
  while (grid.children.length % 7 !== 0) {
    grid.append(makeNode('span', 'phone-day phone-day-blank'));
  }
  screen.append(grid);

  const legend = makeNode('div', 'phone-calendar-legend');
  const periodKey = makeNode('span', 'phone-legend-item');
  periodKey.append(makeNode('span', 'phone-legend-swatch'), document.createTextNode('经期'));
  const countdownKey = makeNode('span', 'phone-legend-item');
  const dot = makeNode('span', 'phone-day-dot');
  countdownKey.append(dot, document.createTextNode('倒计时'));
  legend.append(periodKey, countdownKey);
  screen.append(legend);

  const openPeriod = getOpenPeriod();
  const selectedPeriod = periodForDate(selected, today);
  const datePanel = makeNode('section', 'phone-calendar-panel');
  datePanel.append(makeNode('div', 'phone-calendar-selected', formatPhoneDate(selected)));

  const actions = makeNode('div', 'phone-calendar-actions');
  const startButton = makeNode('button', 'small-btn', '从这天开始经期');
  startButton.type = 'button';
  startButton.addEventListener('click', () => markPeriodStart(selected));
  const endButton = makeNode('button', 'small-btn', '到这天结束经期');
  endButton.type = 'button';
  const canEnd = Boolean(openPeriod && selected >= openPeriod.startDate);
  endButton.disabled = !canEnd;
  endButton.addEventListener('click', () => markPeriodEnd(selected));
  const countdownButton = makeNode('button', 'small-btn', '在这天加倒计时');
  countdownButton.type = 'button';
  countdownButton.addEventListener('click', () => openCountdownForDate(selected));
  actions.append(startButton, endButton, countdownButton);

  if (selectedPeriod) {
    const deleteButton = makeNode('button', 'small-btn memory-delete', '删掉这一期');
    deleteButton.type = 'button';
    deleteButton.addEventListener('click', () => deletePeriodForDate(selected));
    actions.append(deleteButton);
  }
  datePanel.append(actions);

  if (openPeriod && !openPeriod.endDate) {
    datePanel.append(
      makeNode(
        'p',
        'field-help',
        `正在记经期：从 ${openPeriod.startDate} 开始，还没点结束。点结束日，再按“到这天结束经期”。`,
      ),
    );
  }

  const eventsOnDate = state.countdowns.filter((item) => item.date === selected);
  if (eventsOnDate.length) {
    const events = makeNode('div', 'phone-calendar-events');
    events.append(makeNode('div', 'phone-calendar-events-title', '这天的倒计时'));
    for (const item of eventsOnDate) {
      const event = makeNode('button', 'phone-calendar-event');
      event.type = 'button';
      event.append(
        makeNode('span', '', item.title),
        makeNode(
          'span',
          'phone-calendar-event-days',
          `${item.time ? `${item.time} · ` : ''}${countdownRemainingLabel(item)}`,
        ),
      );
      event.addEventListener('click', () => {
        state.phoneView = 'countdowns';
        renderPhone();
      });
      events.append(event);
    }
    datePanel.append(events);
  }
  datePanel.append(
    makeNode('p', 'field-help', '点日期选择，再按开始或结束标注经期。倒计时的日子会冒一个小点。'),
  );
  screen.append(datePanel);
}

async function markPeriodStart(date) {
  if (!isDateOnly(date)) return;
  if (getOpenPeriod()) {
    showToast('上一段还没点结束，先点结束');
    return;
  }
  if (periodForDate(date)) {
    showToast('这天已经在经期里了');
    return;
  }
  const period = {
    id: newId(),
    startDate: date,
    endDate: '',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  try {
    await putPeriod(period);
  } catch (error) {
    console.error('Could not mark period start', error);
    showToast('没标上，稍后再试');
    return;
  }
  state.periods.push(period);
  showToast('标了开始');
  renderPhone();
}

async function markPeriodEnd(date) {
  if (!isDateOnly(date)) return;
  const openPeriod = getOpenPeriod();
  if (!openPeriod) {
    showToast('先点一个开始日');
    return;
  }
  if (date < openPeriod.startDate) {
    showToast('结束日不能早于开始日');
    return;
  }
  openPeriod.endDate = date;
  openPeriod.updatedAt = nowIso();
  try {
    await putPeriod(openPeriod);
  } catch (error) {
    openPeriod.endDate = '';
    openPeriod.updatedAt = nowIso();
    console.error('Could not mark period end', error);
    showToast('没标上，稍后再试');
    return;
  }
  showToast('标了结束');
  renderPhone();
}

async function deletePeriodForDate(date) {
  const period = periodForDate(date);
  if (!period) {
    showToast('这天没有经期记录');
    return;
  }
  const ok = await askConfirm({
    title: '删掉这一期？',
    message: `会删掉 ${period.startDate}${period.endDate ? ` ~ ${period.endDate}` : ' 开始的这一期'}。`,
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removePeriod(period.id);
  } catch (error) {
    console.error('Could not delete period', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.periods = state.periods.filter((item) => item.id !== period.id);
  showToast('删掉了');
  renderPhone();
}

function openCountdownForDate(date) {
  state.phoneCountdownDraftDate = isDateOnly(date) ? date : localDateOnly();
  state.phoneCountdownDraftTime = localTimeOnly();
  state.phoneCountdownDraftTitle = '';
  state.phoneCountdownDraftPinned = false;
  state.phoneView = 'countdowns';
  renderPhone();
  requestAnimationFrame(() => {
    const input = document.getElementById('phone-countdown-title');
    if (input) input.focus();
  });
}

function renderCountdownsView() {
  const screen = refs.phoneScreen;
  const form = makeNode('div', 'phone-countdown-form');
  const titleInput = makeNode('input', 'text-input');
  titleInput.id = 'phone-countdown-title';
  titleInput.type = 'text';
  titleInput.maxLength = 100;
  titleInput.placeholder = '比如：考试、见面、纪念日';
  titleInput.value = state.phoneCountdownDraftTitle || '';
  titleInput.addEventListener('input', () => {
    state.phoneCountdownDraftTitle = titleInput.value;
  });
  const dateInput = makeNode('input', 'text-input');
  dateInput.id = 'phone-countdown-date';
  dateInput.type = 'date';
  dateInput.value = isDateOnly(state.phoneCountdownDraftDate)
    ? state.phoneCountdownDraftDate
    : localDateOnly();
  dateInput.addEventListener('change', () => {
    state.phoneCountdownDraftDate = dateInput.value;
  });
  const timeInput = makeNode('input', 'text-input');
  timeInput.id = 'phone-countdown-time';
  timeInput.type = 'time';
  timeInput.value = isTimeOnly(state.phoneCountdownDraftTime)
    ? state.phoneCountdownDraftTime
    : localTimeOnly();
  timeInput.title = '具体时间';
  timeInput.setAttribute('aria-label', '倒计时具体时间');
  timeInput.addEventListener('change', () => {
    state.phoneCountdownDraftTime = timeInput.value;
  });
  const pinRow = makeNode('label', 'phone-check-row');
  const pinInput = makeNode('input');
  pinInput.id = 'phone-countdown-pinned';
  pinInput.type = 'checkbox';
  pinInput.checked = Boolean(state.phoneCountdownDraftPinned);
  pinInput.addEventListener('change', () => {
    state.phoneCountdownDraftPinned = pinInput.checked;
  });
  pinRow.append(pinInput, makeNode('span', '', '钉到桌面卡片'));
  const addButton = makeNode('button', 'primary-btn', '加进去');
  addButton.id = 'phone-countdown-add';
  addButton.type = 'button';
  addButton.addEventListener('click', () => addCountdownFromForm());
  form.append(titleInput, dateInput, timeInput, pinRow, addButton);
  screen.append(form);

  const list = makeNode('div', 'phone-countdown-list');
  const items = [...state.countdowns].sort(compareCountdownsForDisplay);
  if (!items.length) {
    list.append(phoneEmpty('还没有倒计时。加一个，重要的可以钉到桌面。'));
  } else {
    for (const item of items) {
      const card = makeNode('article', 'phone-countdown');
      card.dataset.countdownId = item.id;
      const head = makeNode('div', 'phone-countdown-head');
      head.append(
        makeNode('div', 'phone-countdown-title', item.title),
        makeNode(
          'div',
          'phone-countdown-meta',
          `${countdownDateLabel(item)} · ${countdownRemainingLabel(item)} · ${item.createdBy === 'assistant' ? '它设的' : '你设的'}`,
        ),
      );
      const actions = makeNode('div', 'phone-countdown-actions');
      const pinButton = makeNode('button', 'small-btn', item.pinned ? '取消桌面卡片' : '钉到桌面');
      pinButton.type = 'button';
      pinButton.addEventListener('click', () => toggleCountdownPinned(item.id));
      const deleteButton = makeNode('button', 'small-btn memory-delete', '删除');
      deleteButton.type = 'button';
      deleteButton.addEventListener('click', () => deleteCountdownById(item.id));
      actions.append(pinButton, deleteButton);
      card.append(head, actions);
      list.append(card);
    }
  }
  screen.append(list);
}

async function addCountdownFromForm() {
  const title = (state.phoneCountdownDraftTitle || '').trim();
  const date = state.phoneCountdownDraftDate;
  const time = state.phoneCountdownDraftTime;
  if (!title) {
    showToast('先写个标题');
    return;
  }
  if (!isDateOnly(date)) {
    showToast('选个日期');
    return;
  }
  if (!isTimeOnly(time)) {
    showToast('选个具体时间');
    return;
  }
  const countdown = {
    id: newId(),
    title: title.slice(0, 100),
    date,
    time,
    createdBy: 'user',
    pinned: Boolean(state.phoneCountdownDraftPinned),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  try {
    await putCountdown(countdown);
  } catch (error) {
    console.error('Could not add countdown', error);
    showToast('没加上，稍后再试');
    return;
  }
  state.countdowns.push(countdown);
  state.phoneCountdownDraftTitle = '';
  state.phoneCountdownDraftDate = localDateOnly();
  state.phoneCountdownDraftTime = localTimeOnly();
  state.phoneCountdownDraftPinned = false;
  showToast('记下了');
  renderPhone();
}

async function toggleCountdownPinned(id) {
  const item = state.countdowns.find((countdown) => countdown.id === id);
  if (!item) return;
  item.pinned = !item.pinned;
  item.updatedAt = nowIso();
  try {
    await putCountdown(item);
  } catch (error) {
    item.pinned = !item.pinned;
    console.error('Could not pin countdown', error);
    showToast('没改成，稍后再试');
    return;
  }
  renderPhone();
}

async function deleteCountdownById(id) {
  const item = state.countdowns.find((countdown) => countdown.id === id);
  if (!item) return;
  const ok = await askConfirm({
    title: '删掉这个倒计时？',
    message: `「${item.title}」会被删掉。`,
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeCountdown(id);
  } catch (error) {
    console.error('Could not delete countdown', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.countdowns = state.countdowns.filter((countdown) => countdown.id !== id);
  showToast('删掉了');
  renderPhone();
}

function getBookById(id) {
  return state.books.find((book) => book.id === id) || null;
}

function sortedBooks() {
  return [...state.books].sort((left, right) =>
    String(right.updatedAt || '').localeCompare(String(left.updatedAt || '')),
  );
}

function bookReaderMode(book) {
  return book && book.readerMode === 'paged' ? 'paged' : 'scroll';
}

function bookReaderFont(book) {
  return book && book.readerFont === 'songti' ? 'songti' : 'system';
}

function bookReadingTimeText(book) {
  return formatReadingDuration(book && book.readingSeconds);
}

function bookReaderStatusText(book) {
  const total = Array.isArray(book && book.chapters) ? book.chapters.length : 0;
  const chapter = Math.min(
    Math.max(Number(book && book.currentChapter) || 0, 0),
    Math.max(0, total - 1),
  );
  return `第 ${total ? chapter + 1 : 0}/${total} 章 · 已读 ${bookProgressPercent(book)}% · ${bookReadingTimeText(book)}`;
}

function bookNotesFor(bookId) {
  return state.bookNotes
    .filter((note) => note && note.bookId === bookId)
    .sort((left, right) => String(left.createdAt || '').localeCompare(String(right.createdAt || '')));
}

function updateBookProgress(book) {
  const percent = bookProgressPercent(book);
  book.progressPercent = percent;
  book.updatedAt = nowIso();
  return percent;
}

function updateBookReaderProgress(book) {
  if (!book) return;
  const percent = updateBookProgress(book);
  refreshBookReaderLabels(book, percent);
}

function refreshBookReaderLabels(book, percent = bookProgressPercent(book)) {
  if (!book) return;
  if (refs.phoneReaderProgressText) {
    refs.phoneReaderProgressText.textContent = bookReaderStatusText(book);
  }
  if (refs.phoneReaderProgressFill) refs.phoneReaderProgressFill.style.width = `${percent}%`;
  if (refs.dialogReaderSettings && refs.dialogReaderSettings.open) {
    updateReaderSettingsUI(book);
  }
}

function refreshBookPageIndicator() {
  const pageNumber = document.getElementById('book-page-number');
  if (pageNumber) {
    pageNumber.textContent = `${state.bookPage + 1} / ${state.bookPageCount}`;
  }
}

function bookReadingActive() {
  if (!refs.dialogPhone || !refs.dialogPhone.open) return false;
  if (state.phoneView !== 'book' || document.hidden) return false;
  if (refs.dialogBookNote && refs.dialogBookNote.open) return false;
  if (refs.dialogReaderSettings && refs.dialogReaderSettings.open) return false;
  return true;
}

function startBookReadingClock() {
  if (state.bookReadingTimer) return;
  const book = getBookById(state.bookId);
  if (!book) return;
  book.readingSeconds = Math.max(0, Number(book.readingSeconds) || 0);
  state.bookReadingTimer = window.setInterval(() => {
    if (!bookReadingActive()) return;
    const current = getBookById(state.bookId);
    if (!current) return;
    current.readingSeconds = Math.max(0, Number(current.readingSeconds) || 0) + 1;
    state.bookReadingDirty = true;
    refreshBookReaderLabels(current);
    if (current.readingSeconds % 15 === 0) {
      state.bookReadingDirty = false;
      putBook(current).catch((error) => {
        console.error('Could not save reading time', error);
        state.bookReadingDirty = true;
      });
    }
  }, 1000);
}

function stopBookReadingClock() {
  if (state.bookReadingTimer) {
    window.clearInterval(state.bookReadingTimer);
    state.bookReadingTimer = null;
  }
  if (!state.bookReadingDirty) return;
  state.bookReadingDirty = false;
  const book = getBookById(state.bookId);
  if (book) {
    putBook(book).catch((error) => {
      console.error('Could not save reading time', error);
      state.bookReadingDirty = true;
    });
  }
}

function scheduleBookProgressSave() {
  if (state.bookProgressTimer) {
    window.clearTimeout(state.bookProgressTimer);
  }
  state.bookProgressTimer = window.setTimeout(() => {
    state.bookProgressTimer = null;
    const book = getBookById(state.bookId);
    if (!book) return;
    updateBookProgress(book);
    putBook(book).catch((error) => {
      console.error('Could not save book progress', error);
      showToast('阅读进度没存下，稍后再试');
    });
  }, 700);
}

function flushBookProgress() {
  if (state.bookProgressTimer) {
    window.clearTimeout(state.bookProgressTimer);
    state.bookProgressTimer = null;
  }
  const book = getBookById(state.bookId);
  if (!book) return;
  updateBookProgress(book);
  putBook(book).catch((error) => {
    console.error('Could not save book progress', error);
  });
}

function handleBookScroll() {
  if (state.phoneView !== 'book') return;
  const book = getBookById(state.bookId);
  if (!book) return;
  const screen = refs.phoneScreen;
  const maxScroll = Math.max(0, screen.scrollHeight - screen.clientHeight);
  const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, screen.scrollTop / maxScroll)) : 0;
  book.chapterScroll = ratio;
  state.bookScroll = ratio;
  updateBookReaderProgress(book);
  scheduleBookProgressSave();
}

function handleBookSelectionChange() {
  if (state.phoneView !== 'book') return;
  const chapter = document.getElementById('book-chapter');
  const selection = window.getSelection();
  if (!chapter || !selection || !selection.rangeCount) return;
  const text = selection.toString().trim();
  if (!text) return;
  const anchor = selection.anchorNode;
  const focus = selection.focusNode;
  if (anchor && focus && chapter.contains(anchor) && chapter.contains(focus)) {
    state.bookSelection = text.slice(0, 2000);
  }
}

function updateBookNotesButton(bookId) {
  const button = refs.btnBookReaderNotes;
  if (!button) return;
  button.textContent = `本书想法 · ${bookNotesFor(bookId).length}`;
}

async function handleBookFileSelection(event) {
  const fileList = event.target.files ? Array.from(event.target.files) : [];
  event.target.value = '';
  const file = fileList[0];
  if (!file || state.bookImportBusy) return;
  state.bookImportBusy = true;
  showToast('正在解析 EPUB，书大一点会慢一些…');
  try {
    const parsed = await parseEpubFile(file);
    const book = {
      id: newId(),
      title: parsed.title,
      author: parsed.author,
      cover: parsed.cover || '',
      source: 'epub',
      chapters: parsed.chapters,
      currentChapter: 0,
      chapterScroll: 0,
      readerMode: 'scroll',
      readerFont: 'system',
      readingSeconds: 0,
      progressPercent: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await putBook(book);
    state.books.push(book);
    showToast(`《${book.title}》放进书架了`);
    if (state.phoneView === 'books') renderPhone();
  } catch (error) {
    console.error('Could not import EPUB', error);
    showToast(error && error.message ? error.message : '这本 EPUB 没导进来，换一本试试');
  } finally {
    state.bookImportBusy = false;
  }
}

function openBook(bookId) {
  const book = getBookById(bookId);
  if (!book) return;
  if (!Array.isArray(book.chapters) || !book.chapters.length) {
    showToast('这本书的正文不在本地了，重新导入一次 EPUB');
    return;
  }
  flushBookProgress();
  state.bookId = book.id;
  state.bookChapter = Math.min(
    Math.max(Number(book.currentChapter) || 0, 0),
    book.chapters.length - 1,
  );
  state.bookScroll = Math.min(1, Math.max(0, Number(book.chapterScroll) || 0));
  state.bookPage = 0;
  state.bookSelection = '';
  state.phoneView = 'book';
  renderPhone();
}

function goToBookChapter(index, { scroll = 0 } = {}) {
  const book = getBookById(state.bookId);
  if (!book || !Array.isArray(book.chapters) || !book.chapters.length) return;
  const target = Math.min(Math.max(Number(index) || 0, 0), book.chapters.length - 1);
  flushBookProgress();
  book.currentChapter = target;
  const targetScroll = Math.min(1, Math.max(0, Number(scroll) || 0));
  book.chapterScroll = targetScroll;
  state.bookChapter = target;
  state.bookScroll = targetScroll;
  state.bookPage = 0;
  state.bookSelection = '';
  state.phoneView = 'book';
  updateBookProgress(book);
  putBook(book).catch((error) => {
    console.error('Could not save book chapter', error);
  });
  renderPhone();
}

function renderBooksView() {
  const screen = refs.phoneScreen;
  if (refs.phoneAppbarRight) {
    const importButton = makeNode('button', 'small-btn', '导入');
    importButton.id = 'btn-import-book';
    importButton.type = 'button';
    importButton.addEventListener('click', () => {
      if (!state.bookImportBusy) refs.inputBookFile.click();
    });
    refs.phoneAppbarRight.append(importButton);
  }
  const books = sortedBooks();
  const wrapper = makeNode('div', 'book-shelf');
  if (!books.length) {
    wrapper.classList.add('is-empty');
    wrapper.append(phoneEmpty('书架还是空的。导入一本 EPUB，先和它一起读起来。'));
    const emptyImport = makeNode('button', 'primary-btn book-empty-import', '导入 EPUB');
    emptyImport.type = 'button';
    emptyImport.addEventListener('click', () => refs.inputBookFile.click());
    wrapper.append(emptyImport);
    screen.append(wrapper);
    return;
  }
  for (const book of books) {
    const card = makeNode('article', 'book-card');
    const openButton = makeNode('button', 'book-card-open');
    openButton.type = 'button';
    openButton.setAttribute('aria-label', `打开《${book.title}》`);
    const cover = makeNode('span', 'book-cover');
    if (book.cover) {
      const image = document.createElement('img');
      image.src = book.cover;
      image.alt = '';
      image.draggable = false;
      cover.append(image);
    } else {
      cover.append(
        makeNode('span', 'book-cover-fallback', (Array.from(book.title || '书')[0] || '书').toString()),
      );
    }
    const info = makeNode('span', 'book-card-info');
    info.append(
      makeNode('span', 'book-card-title', book.title || '没有名字的书'),
      makeNode('span', 'book-card-author', book.author || '未知作者'),
      makeNode(
        'span',
        'book-card-progress',
        `已读 ${bookProgressPercent(book)}%${
          Number(book.readingSeconds) > 0 ? ` · ${bookReadingTimeText(book)}` : ''
        }`,
      ),
    );
    const track = makeNode('span', 'book-progress-track');
    const fill = makeNode('span', 'book-progress-fill');
    fill.style.width = `${bookProgressPercent(book)}%`;
    track.append(fill);
    info.append(track);
    openButton.append(cover, info);
    openButton.addEventListener('click', () => openBook(book.id));
    const deleteButton = makeNode('button', 'book-delete', '×');
    deleteButton.type = 'button';
    deleteButton.title = '删除这本书';
    deleteButton.setAttribute('aria-label', '删除这本书');
    deleteButton.addEventListener('click', () => deleteBook(book.id));
    card.append(openButton, deleteButton);
    wrapper.append(card);
  }
  screen.append(wrapper);
}

function makeBookChapterHeading(book, chapterIndex, chapter, total) {
  const heading = makeNode('div', 'book-chapter-head');
  heading.append(
    makeNode(
      'div',
      'book-chapter-kicker',
      `${book.author || '未知作者'} · 第 ${chapterIndex + 1} / ${total} 章`,
    ),
    makeNode('h2', 'book-chapter-title', chapter.title || `第 ${chapterIndex + 1} 节`),
  );
  return heading;
}

function makeBookChapterArticle(chapter) {
  const content = makeNode('article', 'book-chapter');
  content.id = 'book-chapter';
  content.innerHTML = chapter.html || '';
  const firstChapterHeading = content.querySelector('h1, h2, h3, h4');
  if (
    firstChapterHeading &&
    collapseWhitespace(firstChapterHeading.textContent) === collapseWhitespace(chapter.title || '')
  ) {
    firstChapterHeading.remove();
  }
  return content;
}

function bookPageToScrollRatio(page, pageCount) {
  if (pageCount <= 1) return 0;
  return Math.min(1, Math.max(0, page / (pageCount - 1)));
}

function applyBookPagePosition() {
  const viewport = refs.phoneScreen.querySelector('.book-pages-viewport');
  const pages = refs.phoneScreen.querySelector('#book-pages');
  if (!viewport || !pages) return;
  const width = Math.max(1, viewport.clientWidth);
  pages.style.transform = `translateX(${-state.bookPage * width}px)`;
  refreshBookPageIndicator();
}

function layoutBookPages() {
  if (state.phoneView !== 'book') return;
  const book = getBookById(state.bookId);
  const viewport = refs.phoneScreen.querySelector('.book-pages-viewport');
  const pages = refs.phoneScreen.querySelector('#book-pages');
  if (!book || bookReaderMode(book) !== 'paged' || !viewport || !pages) return;
  const width = Math.max(120, viewport.clientWidth);
  const height = Math.max(120, viewport.clientHeight);
  pages.style.width = `${width}px`;
  pages.style.height = `${height}px`;
  pages.style.columnWidth = `${width}px`;
  pages.style.columnGap = '0px';
  pages.style.columnFill = 'auto';
  pages.style.transition = 'none';
  pages.style.transform = 'translateX(0px)';
  const measuredWidth = pages.scrollWidth;
  const pageCount = Math.max(1, Math.ceil((measuredWidth - 1) / width));
  state.bookPageCount = pageCount;
  const ratio = Math.min(1, Math.max(0, Number(state.bookScroll) || 0));
  state.bookPage = Math.min(
    pageCount - 1,
    Math.max(0, Math.round(ratio * (pageCount - 1))),
  );
  applyBookPagePosition();
  requestAnimationFrame(() => {
    if (pages.isConnected) pages.style.transition = '';
  });
  for (const image of pages.querySelectorAll('img')) {
    if (image.dataset.bookLayoutAttached) continue;
    image.dataset.bookLayoutAttached = '1';
    if (!image.complete) {
      image.addEventListener('load', () => requestAnimationFrame(layoutBookPages), {
        once: true,
      });
      image.addEventListener('error', () => requestAnimationFrame(layoutBookPages), {
        once: true,
      });
    }
  }
}

function turnBookPage(delta) {
  const book = getBookById(state.bookId);
  if (!book || bookReaderMode(book) !== 'paged') return;
  const total = book.chapters.length;
  const chapter = Math.min(Math.max(Number(state.bookChapter) || 0, 0), total - 1);
  const pageCount = Math.max(1, state.bookPageCount);
  const targetPage = state.bookPage + delta;
  if (targetPage >= 0 && targetPage < pageCount) {
    state.bookPage = targetPage;
    const ratio = bookPageToScrollRatio(targetPage, pageCount);
    state.bookScroll = ratio;
    book.chapterScroll = ratio;
    updateBookProgress(book);
    applyBookPagePosition();
    refreshBookReaderLabels(book);
    scheduleBookProgressSave();
    return;
  }
  if (delta > 0) {
    if (chapter >= total - 1) {
      showToast('已经是最后一页');
      return;
    }
    goToBookChapter(chapter + 1, { scroll: 0 });
  } else {
    if (chapter <= 0) {
      showToast('已经是第一页');
      return;
    }
    goToBookChapter(chapter - 1, { scroll: 1 });
  }
}

function attachBookPageInteractions(container) {
  let touchStartX = 0;
  let touchStartY = 0;
  let suppressClickUntil = 0;
  container.addEventListener('click', (event) => {
    if (Date.now() < suppressClickUntil) return;
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('a, button, input, textarea, select')) return;
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    if (x < rect.width * 0.32) turnBookPage(-1);
    else if (x > rect.width * 0.68) turnBookPage(1);
  });
  container.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true },
  );
  container.addEventListener('touchend', (event) => {
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) return;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    suppressClickUntil = Date.now() + 360;
    turnBookPage(dx < 0 ? 1 : -1);
  });
}

function renderBookView() {
  const book = getBookById(state.bookId);
  if (!book || !Array.isArray(book.chapters) || !book.chapters.length) {
    state.phoneView = 'books';
    stopBookReadingClock();
    renderBooksView();
    return;
  }
  const total = book.chapters.length;
  const chapterIndex = Math.min(
    Math.max(Number(state.bookChapter) || 0, 0),
    total - 1,
  );
  state.bookChapter = chapterIndex;
  book.currentChapter = chapterIndex;
  if (refs.phoneTitle) refs.phoneTitle.textContent = '';
  if (refs.phoneAppbarRight) {
    const settingsButton = makeNode('button', 'small-btn', '设置');
    settingsButton.id = 'btn-reader-settings';
    settingsButton.type = 'button';
    settingsButton.addEventListener('click', openReaderSettings);
    refs.phoneAppbarRight.append(settingsButton);
  }
  const mode = bookReaderMode(book);
  const font = bookReaderFont(book);
  const chapter = book.chapters[chapterIndex];
  refs.phoneScreen.dataset.readerMode = mode;
  const fontClass = font === 'songti' ? ' reading-font-songti' : '';
  refs.phoneScreen.scrollTop = 0;

  if (mode === 'paged') {
    const paged = makeNode('div', `book-paged${fontClass}`);
    const viewport = makeNode('div', 'book-pages-viewport');
    const pages = makeNode('div', 'book-pages');
    pages.id = 'book-pages';
    pages.append(
      makeBookChapterHeading(book, chapterIndex, chapter, total),
      makeBookChapterArticle(chapter),
    );
    viewport.append(pages);
    paged.append(viewport, makeNode('div', 'book-page-number', '1 / 1'));
    const pageNumber = paged.querySelector('.book-page-number');
    if (pageNumber) pageNumber.id = 'book-page-number';
    attachBookPageInteractions(paged);
    refs.phoneScreen.append(paged);
  } else {
    const wrapper = makeNode('div', `book-reader${fontClass}`);
    wrapper.append(
      makeBookChapterHeading(book, chapterIndex, chapter, total),
      makeBookChapterArticle(chapter),
    );
    const nav = makeNode('div', 'book-chapter-nav');
    const previous = makeNode('button', 'small-btn', '上一章');
    previous.type = 'button';
    previous.disabled = chapterIndex <= 0;
    previous.addEventListener('click', () => goToBookChapter(chapterIndex - 1));
    const next = makeNode('button', 'small-btn', '下一章');
    next.type = 'button';
    next.disabled = chapterIndex >= total - 1;
    next.addEventListener('click', () => goToBookChapter(chapterIndex + 1));
    nav.append(previous, next);
    wrapper.append(nav);
    refs.phoneScreen.append(wrapper);
  }
  updateBookNotesButton(book.id);
  updateBookReaderProgress(book);
  startBookReadingClock();

  if (mode === 'paged') {
    requestAnimationFrame(() => {
      if (state.phoneView !== 'book' || state.bookId !== book.id) return;
      layoutBookPages();
      window.setTimeout(() => {
        if (state.phoneView === 'book' && state.bookId === book.id) layoutBookPages();
      }, 80);
    });
  } else {
    const targetScroll = Math.min(1, Math.max(0, Number(state.bookScroll) || 0));
    requestAnimationFrame(() => {
      if (state.phoneView !== 'book' || state.bookId !== book.id) return;
      const screen = refs.phoneScreen;
      const maxScroll = Math.max(0, screen.scrollHeight - screen.clientHeight);
      screen.scrollTop = Math.round(targetScroll * maxScroll);
    });
  }
}

function renderBookNotesView() {
  const book = getBookById(state.bookId);
  if (!book) {
    state.phoneView = 'books';
    renderBooksView();
    return;
  }
  if (refs.phoneAppbarRight) {
    const backButton = makeNode('button', 'small-btn', '继续读');
    backButton.type = 'button';
    backButton.addEventListener('click', () => {
      state.phoneView = 'book';
      renderPhone();
    });
    refs.phoneAppbarRight.append(backButton);
  }
  const notes = bookNotesFor(book.id);
  const wrapper = makeNode('div', 'book-notes');
  if (!notes.length) {
    wrapper.append(phoneEmpty('这本书还没有想法。读的时候选中一句话，点“记想法”就行。'));
  } else {
    for (const note of notes) {
      const isAssistant = note.author === 'assistant';
      const isReply = note.kind === 'reply';
      const card = makeNode(
        'article',
        `book-note${isAssistant ? ' is-assistant' : ''}${isReply ? ' is-reply' : ''}`,
      );
      const authorLabel = isAssistant
        ? note.kind === 'mark'
          ? 'Char 的标记'
          : 'Char 回复'
        : '你';
      const meta = makeNode(
        'div',
        'book-note-meta',
        `${authorLabel} · ${note.chapterTitle || '未命名章节'} · ${formatDateOnly(note.createdAt) || ''}`,
      );
      card.append(meta);
      if (note.excerpt) {
        const quote = makeNode('blockquote', 'book-note-quote', `“${note.excerpt}”`);
        card.append(quote);
      }
      if (note.content) card.append(makeNode('div', 'book-note-body', note.content));
      const remove = makeNode('button', 'small-btn memory-delete', '删除');
      remove.type = 'button';
      remove.addEventListener('click', () => deleteBookNote(note.id));
      card.append(remove);
      wrapper.append(card);
    }
  }
  refs.phoneScreen.append(wrapper);
}

function renderBookTocView() {
  const book = getBookById(state.bookId);
  if (!book || !Array.isArray(book.chapters) || !book.chapters.length) {
    state.phoneView = 'books';
    renderBooksView();
    return;
  }
  const current = Math.min(
    Math.max(Number(state.bookChapter) || 0, 0),
    book.chapters.length - 1,
  );
  const wrapper = makeNode('div', 'book-toc');
  for (let index = 0; index < book.chapters.length; index += 1) {
    const chapter = book.chapters[index];
    const item = makeNode('button', `book-toc-item${index === current ? ' is-current' : ''}`);
    item.type = 'button';
    item.append(
      makeNode('span', 'book-toc-index', String(index + 1)),
      makeNode('span', 'book-toc-title', chapter.title || `第 ${index + 1} 节`),
    );
    item.addEventListener('click', () => goToBookChapter(index));
    wrapper.append(item);
  }
  refs.phoneScreen.append(wrapper);
}

function updateReaderSettingsUI(book) {
  if (!refs.dialogReaderSettings || !book) return;
  const mode = bookReaderMode(book);
  const font = bookReaderFont(book);
  for (const button of refs.dialogReaderSettings.querySelectorAll('[data-reader-mode]')) {
    const active = button.getAttribute('data-reader-mode') === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  for (const button of refs.dialogReaderSettings.querySelectorAll('[data-reader-font]')) {
    const active = button.getAttribute('data-reader-font') === font;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  if (refs.readerSettingsTime) {
    refs.readerSettingsTime.textContent = `本书已读 ${bookReadingTimeText(book)}`;
  }
  if (refs.readerSettingsNote) {
    refs.readerSettingsNote.textContent =
      mode === 'paged'
        ? '翻页时可以点屏幕左侧或右侧翻页，也可以左右滑动。'
        : '上下滑动模式按章节滚动；切换成翻页后会显示页码。';
  }
}

function openReaderSettings() {
  const book = getBookById(state.bookId);
  if (!book) return;
  updateReaderSettingsUI(book);
  if (refs.dialogReaderSettings && !refs.dialogReaderSettings.open) {
    refs.dialogReaderSettings.showModal();
  }
}

async function applyReaderSetting(kind, value) {
  const book = getBookById(state.bookId);
  if (!book) return;
  if (kind === 'mode') {
    book.readerMode = value === 'paged' ? 'paged' : 'scroll';
  } else if (kind === 'font') {
    book.readerFont = value === 'songti' ? 'songti' : 'system';
  } else {
    return;
  }
  state.bookScroll = Math.min(1, Math.max(0, Number(book.chapterScroll) || 0));
  try {
    await putBook(book);
  } catch (error) {
    console.error('Could not save reader setting', error);
    showToast('阅读设置没存下，稍后再试');
  }
  if (refs.dialogReaderSettings && refs.dialogReaderSettings.open) {
    refs.dialogReaderSettings.close();
  }
  if (state.phoneView === 'book') renderPhone();
}

function openBookNoteDialog() {
  const book = getBookById(state.bookId);
  if (!book) return;
  const excerpt = (state.bookSelection || '').trim().slice(0, 2000);
  refs.bookNoteExcerpt.textContent = excerpt ? `“${excerpt}”` : '';
  refs.bookNoteExcerpt.hidden = !excerpt;
  refs.bookNoteContent.value = '';
  if (refs.dialogBookNote && !refs.dialogBookNote.open) refs.dialogBookNote.showModal();
  requestAnimationFrame(() => refs.bookNoteContent.focus());
}

async function saveBookNoteFromDialog() {
  const book = getBookById(state.bookId);
  if (!book) return;
  const content = refs.bookNoteContent.value.trim();
  const excerpt = (state.bookSelection || '').trim().slice(0, 2000);
  if (!content && !excerpt) {
    showToast('先选中一句，或者写点想法');
    return;
  }
  const chapterTitle = bookChapterTitle(book, state.bookChapter);
  const note = {
    id: newId(),
    bookId: book.id,
    chapterIndex: state.bookChapter,
    chapterTitle,
    excerpt,
    content,
    author: 'user',
    createdAt: nowIso(),
  };
  try {
    await putBookNote(note);
  } catch (error) {
    console.error('Could not save book note', error);
    showToast('想法没存下，稍后再试');
    return;
  }
  state.bookNotes.push(note);
  state.bookSelection = '';
  if (window.getSelection) window.getSelection()?.removeAllRanges();
  if (refs.dialogBookNote && refs.dialogBookNote.open) refs.dialogBookNote.close();
  updateBookNotesButton(book.id);
  const canReply = Boolean(state.settings.apiKey.trim()) && !state.offline;
  showToast(canReply ? '记下了，Char 正在看这条想法…' : '记下了');
  if (canReply) void requestBookNoteReply(note);
}

async function requestBookNoteReply(userNote) {
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey || state.offline) return;
  if (!state.bookNotes.some((note) => note.id === userNote.id)) return;
  if (state.bookNotes.some((note) => note.replyTo === userNote.id)) return;
  const book = getBookById(userNote.bookId);
  if (!book || !Array.isArray(book.chapters) || !book.chapters.length) return;
  const chapterIndex = Math.min(
    Math.max(Number(userNote.chapterIndex) || 0, 0),
    book.chapters.length - 1,
  );
  const chapter = book.chapters[chapterIndex];
  if (!chapter) return;
  const chapterTitle = chapter.title || bookChapterTitle(book, chapterIndex);
  const currentChapter = Math.min(
    Math.max(Number(book.currentChapter) || 0, 0),
    book.chapters.length - 1,
  );
  const maxFraction =
    chapterIndex === currentChapter
      ? Math.max(0, Math.min(1, Number(book.chapterScroll) || 0))
      : 1;
  const chapterText = bookChapterPlainText(book, chapterIndex, {
    maxChars: 18000,
    focusText: userNote.excerpt || userNote.content,
    maxFraction,
  });
  const name = customName(state.settings.aiName);
  const persona = typeof state.settings.persona === 'string' ? state.settings.persona.trim() : '';
  const system = [
    name ? `你的名字是 ${name}。` : '',
    persona,
    '你正在和对方一起读一本书。你和对方保持同一阅读进度；你只能根据下面提供的本章原文和已有的标记来回应，不要假装读过后面的内容。',
    '请只返回一个 JSON 对象，不要 Markdown 代码块，不要多余解释。',
  ]
    .filter(Boolean)
    .join('\n\n');
  const previous = bookNotesFor(book.id)
    .filter((note) => note.id !== userNote.id && note.chapterIndex === chapterIndex)
    .slice(-6)
    .map((note) => {
      const who = note.author === 'assistant' ? '你' : '对方';
      const quote = note.excerpt ? `摘录：“${note.excerpt}” ` : '';
      return `- ${who} ${quote}想法：${note.content || '（无）'}`;
    })
    .join('\n');
  const userPrompt = [
    `书：《${book.title || '没有名字的书'}》${book.author ? `（${book.author}）` : ''}`,
    `当前进度：第 ${chapterIndex + 1}/${book.chapters.length} 章「${chapterTitle}」，约 ${bookProgressPercent(book)}%。`,
    `对方标记的原文：${userNote.excerpt ? `“${userNote.excerpt}”` : '（没有选原文）'}`,
    `对方的想法：${userNote.content || '（只摘了原文，没有写想法）'}`,
    previous ? `这一章里已有的标记：\n${previous}` : '',
    `你已经和对方同步读到的本章原文（只包含你们已经读到的部分，可能被截断；不要假装读到后面）：\n\n${chapterText || '（这一章还没有可读的文字）'}`,
    `请完成两件事：
1. 回应对方法想法或这段原文，像一起读书的人，具体、自然，不要泛泛夸，也不要提“根据原文”这类话。用 2-4 句中文回应。
2. 如果你也有想标记的一句，请从上面的本章原文中逐字摘出一句（quote，不能改写或引用后文），再写一句你的想法（thought）。没有真正想标的，mark 用 null，不要硬凑。
只返回：{"reply":"给对方的回应","mark":{"quote":"本章原文里的逐字一句","thought":"你的想法"}}
或：{"reply":"给对方的回应","mark":null}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120000);
  let result;
  try {
    result = await chatCompletion({
      apiKey,
      model: state.settings.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt },
      ],
      responseFormat: { type: 'json_object' },
      thinkingLevel: state.settings.thinkingLevel,
      signal: controller.signal,
    });
  } catch (error) {
    window.clearTimeout(timeout);
    if (error && error.name === 'AbortError') {
      showToast('Char 想得有点久，这条想法还没回复');
    } else {
      console.warn('Book note reply failed', error);
      showToast('Char 这次没回上这条想法，稍后再试');
    }
    return;
  }
  window.clearTimeout(timeout);
  let parsed;
  try {
    parsed = parseJsonObject(result.content);
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object') {
    showToast('Char 回得有点乱，这条想法先放着');
    return;
  }
  const reply = typeof parsed.reply === 'string' ? parsed.reply.trim().slice(0, 4000) : '';
  const rawMark =
    parsed.mark && typeof parsed.mark === 'object' && !Array.isArray(parsed.mark)
      ? parsed.mark
      : null;
  let mark = null;
  if (rawMark) {
    const quote = collapseWhitespace(rawMark.quote || '').slice(0, 500);
    const thought = typeof rawMark.thought === 'string' ? rawMark.thought.trim().slice(0, 2000) : '';
    const source = collapseWhitespace(chapterText);
    if (quote.length >= 2 && thought && source.includes(quote)) {
      mark = { quote, thought };
    }
  }
  const currentBook = getBookById(userNote.bookId);
  if (!currentBook) return;
  const now = nowIso();
  const generated = [];
  if (reply) {
    generated.push({
      id: newId(),
      bookId: currentBook.id,
      chapterIndex,
      chapterTitle,
      excerpt: '',
      content: reply,
      author: 'assistant',
      kind: 'reply',
      replyTo: userNote.id,
      createdAt: now,
    });
  }
  if (mark) {
    generated.push({
      id: newId(),
      bookId: currentBook.id,
      chapterIndex,
      chapterTitle,
      excerpt: mark.quote,
      content: mark.thought,
      author: 'assistant',
      kind: 'mark',
      createdAt: now,
    });
  }
  if (!generated.length) {
    showToast('Char 这次没有多说什么');
    return;
  }
  if (!state.bookNotes.some((note) => note.id === userNote.id)) return;
  try {
    for (const note of generated) {
      await putBookNote(note);
      state.bookNotes.push(note);
    }
  } catch (error) {
    console.error('Could not save Char reading reply', error);
    showToast('Char 的回应没存下，稍后再试');
    return;
  }
  updateBookNotesButton(currentBook.id);
  if (state.phoneView === 'bookNotes' && state.bookId === currentBook.id) {
    renderPhone();
  }
  const parts = [];
  if (reply) parts.push('Char 回了你的想法');
  if (mark) parts.push('它也标记了一句');
  showToast(parts.join('，'));
}

async function deleteBookNote(id) {
  const note = state.bookNotes.find((item) => item.id === id);
  if (!note) return;
  const ok = await askConfirm({
    title: '删掉这条想法？',
    message: '这条摘录和想法会一起删掉。',
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeBookNote(id);
  } catch (error) {
    console.error('Could not delete book note', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.bookNotes = state.bookNotes.filter((item) => item.id !== id);
  renderPhone();
}

async function deleteBook(bookId) {
  const book = getBookById(bookId);
  if (!book) return;
  const ok = await askConfirm({
    title: '从书架删掉？',
    message: `《${book.title}》和它下面的想法会一起删掉。`,
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeBook(bookId);
    const notes = state.bookNotes.filter((note) => note.bookId === bookId);
    for (const note of notes) await removeBookNote(note.id);
  } catch (error) {
    console.error('Could not delete book', error);
    showToast('没删掉，稍后再试');
    return;
  }
  state.books = state.books.filter((item) => item.id !== bookId);
  state.bookNotes = state.bookNotes.filter((note) => note.bookId !== bookId);
  if (state.bookId === bookId) {
    state.bookId = '';
    state.bookChapter = 0;
    state.bookScroll = 0;
  }
  showToast('删掉了');
  renderPhone();
}

function openConversations() {
  if (state.streaming) return;
  setListStatus('');
  state.chatSearchQuery = '';
  if (refs.convSearch) refs.convSearch.value = '';
  if (refs.convSearchResults) {
    refs.convSearchResults.hidden = true;
    refs.convSearchResults.replaceChildren();
  }
  if (refs.convList) refs.convList.hidden = false;
  renderConversationList();
  if (!refs.dialogConversations.open) refs.dialogConversations.showModal();
}

function renderConversationList() {
  refs.convList.replaceChildren();
  if (!state.conversations.length) {
    const empty = document.createElement('div');
    empty.className = 'conv-empty';
    empty.textContent = '还没有对话。点上面的按钮开始。';
    refs.convList.append(empty);
    return;
  }

  for (const conversation of state.conversations) {
    const row = document.createElement('div');
    row.className = 'conv-row';
    row.setAttribute('role', 'listitem');
    const active =
      state.currentPersisted && state.current && state.current.id === conversation.id;
    if (active) row.classList.add('active');

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'conv-main';
    main.setAttribute('aria-label', `打开对话：${conversation.title || '新对话'}`);

    const titleRow = document.createElement('span');
    titleRow.className = 'conv-title-row';
    const title = document.createElement('span');
    title.className = 'conv-title';
    title.textContent = conversation.title || '新对话';
    const time = document.createElement('span');
    time.className = 'conv-time';
    time.textContent = formatRelativeTime(conversation.updatedAt);
    titleRow.append(title, time);

    const preview = document.createElement('span');
    preview.className = 'conv-preview';
    const last = conversation.messages[conversation.messages.length - 1];
    preview.textContent = last
      ? clampText(plainPreview(messagePreviewText(last)), 24)
      : '还没有消息';
    main.append(titleRow, preview);
    main.addEventListener('click', () => {
      selectConversation(conversation.id, { closeDialog: true });
    });

    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'icon-btn conv-more';
    more.setAttribute('aria-label', `“${conversation.title || '新对话'}”的更多操作`);
    applyIcon(more, 'more');
    more.addEventListener('click', () => openConversationActions(conversation));

    row.append(main, more);
    refs.convList.append(row);
  }
}

function searchRoleLabel(role) {
  if (role !== 'assistant') return '我';
  return customName(state.settings.aiName) || '它';
}

function createSearchSnippet(text, query, maxChars = 160) {
  const source = collapseWhitespace(text);
  const needle = query.toLowerCase();
  const lower = source.toLowerCase();
  const first = lower.indexOf(needle);
  let start = 0;
  if (first > 60) start = first - 48;
  const end = Math.min(source.length, start + maxChars);
  const snippet = source.slice(start, end);
  const fragment = document.createDocumentFragment();
  if (start > 0) fragment.append(document.createTextNode('…'));
  if (!needle) {
    fragment.append(document.createTextNode(snippet));
  } else {
    const snippetLower = snippet.toLowerCase();
    let cursor = 0;
    while (cursor < snippet.length) {
      const index = snippetLower.indexOf(needle, cursor);
      if (index === -1) break;
      if (index > cursor) {
        fragment.append(document.createTextNode(snippet.slice(cursor, index)));
      }
      const mark = document.createElement('mark');
      mark.textContent = snippet.slice(index, index + needle.length);
      fragment.append(mark);
      cursor = index + needle.length;
    }
    if (cursor < snippet.length) fragment.append(document.createTextNode(snippet.slice(cursor)));
  }
  if (end < source.length) fragment.append(document.createTextNode('…'));
  return fragment;
}

function renderChatSearchResults(rawQuery) {
  const results = refs.convSearchResults;
  if (!results) return;
  const query = String(rawQuery || '').trim();
  if (!query) {
    results.hidden = true;
    results.replaceChildren();
    if (refs.convList) refs.convList.hidden = false;
    return;
  }
  if (refs.convList) refs.convList.hidden = true;
  results.hidden = false;
  results.replaceChildren();
  const needle = query.toLowerCase();
  const matches = [];
  for (const conversation of state.conversations) {
    for (const message of conversation.messages) {
      const text = messagePreviewText(message);
      if (!text || !text.toLowerCase().includes(needle)) continue;
      matches.push({ conversation, message, text });
    }
  }
  matches.sort((a, b) => Date.parse(b.message.createdAt || '') - Date.parse(a.message.createdAt || ''));
  const shown = matches.slice(0, 100);
  results.append(
    makeNode(
      'div',
      'chat-search-summary',
      matches.length
        ? `找到 ${matches.length} 条原文${matches.length > shown.length ? '，先显示最近 100 条' : ''}`
        : '没有找到相关的聊天原文',
    ),
  );
  for (const match of shown) {
    const button = makeNode('button', 'chat-search-result');
    button.type = 'button';
    const meta = makeNode('div', 'chat-search-meta');
    meta.append(
      makeNode('span', 'chat-search-title', clampText(match.conversation.title || '新对话', 26)),
      makeNode(
        'span',
        'chat-search-who',
        `${searchRoleLabel(match.message.role)} · ${formatDateOnly(match.message.createdAt) || formatRelativeTime(match.message.createdAt)}`,
      ),
    );
    button.append(meta);
    const snippet = makeNode('div', 'chat-search-snippet');
    snippet.append(createSearchSnippet(match.text, query));
    button.append(snippet);
    button.addEventListener('click', () => {
      jumpToSearchResult(match.conversation.id, match.message.id);
    });
    results.append(button);
  }
}

function jumpToSearchResult(conversationId, messageId) {
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation) return;
  selectConversation(conversationId, { closeDialog: true });
  requestAnimationFrame(() => {
    const row = [...refs.messages.querySelectorAll('.msg')].find(
      (element) => element.dataset.messageId === messageId,
    );
    if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('search-hit');
    window.setTimeout(() => row.classList.remove('search-hit'), 2600);
  });
}

function makeActionButton(label, danger, handler) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `action-btn${danger ? ' danger' : ''}`;
  button.textContent = label;
  button.addEventListener('click', handler);
  return button;
}

function openConversationActions(conversation) {
  refs.actionsTitle.textContent = conversation.title || '新对话';
  refs.actionStack.replaceChildren();
  refs.actionStack.append(
    makeActionButton('重命名', false, () => {
      if (refs.dialogActions.open) refs.dialogActions.close();
      performRename(conversation);
    }),
    makeActionButton('删除', true, () => {
      if (refs.dialogActions.open) refs.dialogActions.close();
      performDelete(conversation);
    }),
  );
  if (!refs.dialogActions.open) refs.dialogActions.showModal();
}

async function performRename(conversation) {
  if (state.streaming) return;
  const title = await askRename(conversation.title || '');
  if (title === null) return;
  const clean = title.trim();
  conversation.title = clean ? clampText(clean, 60) : '新对话';
  conversation.updatedAt = nowIso();
  sortConversations();
  try {
    await putConversation(conversation);
  } catch (error) {
    console.error('Rename failed', error);
    setListStatus('改名没存上，稍后再试。');
  }
  if (state.current && state.current.id === conversation.id) updateHeader();
  if (refs.dialogConversations.open) renderConversationList();
}

async function performDelete(conversation) {
  if (state.streaming) return;
  const ok = await askConfirm({
    title: '删掉这段对话？',
    message: `「${conversation.title || '新对话'}」里的消息会一起删掉，找不回来。已经钉的锚、记下的记忆和小结会留在记忆里。`,
    okText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await removeConversation(conversation.id);
  } catch (error) {
    console.error('Delete failed', error);
    setListStatus('删除没成功，稍后再试。');
    return;
  }
  state.conversations = state.conversations.filter((item) => item.id !== conversation.id);
  if (state.current && state.current.id === conversation.id) {
    state.error = null;
    const next = state.conversations[0] || null;
    if (next) {
      state.current = next;
      state.currentPersisted = true;
      setActiveConversationId(next.id);
    } else {
      state.current = createEmptyConversation();
      state.currentPersisted = false;
      setActiveConversationId(null);
    }
    state.stickToBottom = true;
    updateHeader();
    renderChat();
    updateComposer();
    requestAnimationFrame(() => scrollToBottom(true));
  }
  if (refs.dialogConversations.open) renderConversationList();
}

function askRename(currentTitle) {
  if (refs.dialogRename.open) refs.dialogRename.close();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      renameResolver = null;
      if (refs.dialogRename.open) refs.dialogRename.close();
      resolve(value);
    };
    renameResolver = finish;
    refs.renameInput.value = currentTitle || '';
    refs.dialogRename.showModal();
    requestAnimationFrame(() => {
      refs.renameInput.focus();
      refs.renameInput.select();
    });
  });
}

function saveRenameDialog() {
  if (!renameResolver) return;
  const value = refs.renameInput.value;
  const finish = renameResolver;
  renameResolver = null;
  if (refs.dialogRename.open) refs.dialogRename.close();
  finish(value);
}

function askConfirm({ title, message, okText = '确定', danger = false }) {
  if (refs.dialogConfirm.open) refs.dialogConfirm.close();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      confirmResolver = null;
      if (refs.dialogConfirm.open) refs.dialogConfirm.close();
      resolve(value);
    };
    confirmResolver = finish;
    refs.confirmTitle.textContent = title || '确认';
    refs.confirmText.textContent = message || '';
    refs.btnConfirmOk.textContent = okText || '确定';
    refs.btnConfirmOk.classList.toggle('danger-btn', Boolean(danger));
    refs.dialogConfirm.showModal();
  });
}

function acceptConfirmDialog() {
  if (!confirmResolver) return;
  const finish = confirmResolver;
  confirmResolver = null;
  if (refs.dialogConfirm.open) refs.dialogConfirm.close();
  finish(true);
}

function askEditText({ title, value, help = '', maxLength = 4000 } = {}) {
  if (refs.dialogEditText.open) refs.dialogEditText.close();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      editTextResolver = null;
      if (refs.dialogEditText.open) refs.dialogEditText.close();
      resolve(result);
    };
    editTextResolver = finish;
    refs.editTextTitle.textContent = title || '编辑';
    refs.editTextInput.value = value || '';
    refs.editTextInput.maxLength = maxLength;
    refs.editTextHelp.textContent = help || '';
    refs.editTextHelp.hidden = !help;
    refs.dialogEditText.showModal();
    requestAnimationFrame(() => refs.editTextInput.focus());
  });
}

function saveEditTextDialog() {
  if (!editTextResolver) return;
  const value = refs.editTextInput.value.trim();
  if (!value) {
    showToast('不能是空的');
    return;
  }
  const finish = editTextResolver;
  editTextResolver = null;
  if (refs.dialogEditText.open) refs.dialogEditText.close();
  finish(value);
}

function openMessageEditDialog(message) {
  if (state.streaming) {
    showToast('等它说完再改');
    return;
  }
  const conversation = state.current;
  if (!conversation || !message || message.role !== 'user') return;
  const index = conversation.messages.findIndex((item) => item.id === message.id);
  if (index === -1) return;
  const later = conversation.messages.length - index - 1;
  const summarized = index < (conversation.summaryThrough || 0);
  const anchored = state.anchors.some((anchor) => anchor.messageId === message.id);
  const notes = [];
  if (later) {
    notes.push(`后面还有 ${later} 条消息；只保存不会动它们，保存并重说会把它们删掉。`);
  } else {
    notes.push('只保存不会让它重新说；保存并重说会重新生成回复。');
  }
  if (summarized) notes.push('这句话已经在旧小结里了；改字不会自动改小结。');
  if (anchored) notes.push('这句话已经钉成锚；改字不会改锚里的原话。');
  if (Array.isArray(message.attachments) && message.attachments.length) {
    notes.push('附件会保留，文字可以留空。');
  }
  refs.dialogEditMessage.dataset.messageId = message.id;
  refs.editMessageInput.value = message.content || '';
  refs.editMessageInput.maxLength = MAX_INPUT_CHARS;
  refs.editMessageHelp.textContent = notes.join(' ');
  refs.editMessageHelp.hidden = false;
  refs.dialogEditMessage.showModal();
  requestAnimationFrame(() => {
    refs.editMessageInput.focus();
    const end = refs.editMessageInput.value.length;
    refs.editMessageInput.setSelectionRange(end, end);
  });
}

async function saveMessageEdit(regenerate) {
  if (state.streaming) {
    showToast('等它说完再改');
    return;
  }
  const conversation = state.current;
  const messageId = refs.dialogEditMessage.dataset.messageId;
  if (!conversation || !messageId) return;
  const index = conversation.messages.findIndex(
    (item) => item.id === messageId && item.role === 'user',
  );
  if (index === -1) return;
  const message = conversation.messages[index];
  const text = refs.editMessageInput.value.trim();
  const hasAttachments = Array.isArray(message.attachments) && message.attachments.length > 0;
  if (!text && !hasAttachments) {
    showToast('不能是空的');
    return;
  }
  const laterCount = conversation.messages.length - index - 1;
  const canResend = !state.offline && Boolean(state.settings.apiKey.trim());
  if (regenerate && canResend && laterCount > 0) {
    const ok = await askConfirm({
      title: '保存并重说？',
      message: `这句话后面还有 ${laterCount} 条消息，会一起删掉，再用新的话重新生成回复。`,
      okText: '保存并重说',
    });
    if (!ok) return;
  }
  if (state.current !== conversation || state.streaming) return;
  const oldContent = message.content || '';
  const firstUser = conversation.messages.find((item) => item.role === 'user');
  message.content = text;
  if (firstUser && firstUser.id === message.id) {
    const oldSource = oldContent || attachmentTitle(message.attachments);
    const newSource = text || attachmentTitle(message.attachments);
    if (
      !conversation.title ||
      conversation.title === '新对话' ||
      conversation.title === titleFromText(oldSource)
    ) {
      conversation.title = titleFromText(newSource);
    }
  }
  conversation.updatedAt = nowIso();
  sortConversations();
  if (regenerate && canResend) {
    conversation.messages = conversation.messages.slice(0, index + 1);
    await persistConversation(conversation);
    if (refs.dialogEditMessage.open) refs.dialogEditMessage.close();
    state.error = null;
    updateHeader();
    await generateReply(conversation);
    return;
  }
  await persistConversation(conversation);
  if (refs.dialogEditMessage.open) refs.dialogEditMessage.close();
  updateHeader();
  rerenderChatKeepingPlace();
  if (regenerate && !canResend) {
    showToast('改好了；现在没联网或没填 key，等会儿再点重说');
  } else {
    showToast('改好了');
  }
}

async function copyText(text) {
  const value = String(text ?? '');
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      const helper = document.createElement('textarea');
      helper.value = value;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.append(helper);
      helper.select();
      const ok = document.execCommand('copy');
      helper.remove();
      if (!ok) throw new Error('Copy command was rejected');
    }
    showToast('复制好了');
  } catch (error) {
    console.error('Copy failed', error);
    showToast('复制失败了，长按文字试试');
  }
}

function rerenderChatKeepingPlace() {
  const top = refs.chatScroll.scrollTop;
  const atBottom =
    state.stickToBottom ||
    refs.chatScroll.scrollHeight - refs.chatScroll.clientHeight - refs.chatScroll.scrollTop < 32;
  renderChat();
  if (atBottom) {
    requestAnimationFrame(() => scrollToBottom(true));
  } else {
    refs.chatScroll.scrollTop = top;
  }
}

async function pinMessage(message) {
  if (state.streaming) {
    showToast('等它说完再钉');
    return;
  }
  const conversation = state.current;
  if (!conversation) return;
  if (state.anchors.some((anchor) => anchor.messageId === message.id)) {
    showToast('这条已经钉成锚了');
    return;
  }
  const anchor = {
    id: newId(),
    text: messageAnchorText(message),
    role: message.role,
    conversationId: conversation.id,
    conversationTitle: conversation.title || '新对话',
    messageId: message.id,
    messageCreatedAt: message.createdAt || nowIso(),
    createdAt: nowIso(),
  };
  try {
    await putAnchor(anchor);
  } catch (error) {
    console.error('Could not pin message', error);
    showToast('没钉上，稍后再试');
    return;
  }
  state.anchors.unshift(anchor);
  showToast('已钉成锚');
  rerenderChatKeepingPlace();
  if (refs.dialogMemory.open) renderMemoryLists();
}

function stopGeneration() {
  if (state.streaming && state.streaming.controller) {
    state.streaming.controller.abort();
  }
}

async function regenerateFromAssistant(messageId) {
  if (state.streaming) return;
  const conversation = state.current;
  if (!conversation) return;
  const assistantIndex = conversation.messages.findIndex(
    (message) => message.id === messageId && message.role === 'assistant',
  );
  if (assistantIndex === -1) return;
  let userIndex = -1;
  for (let index = assistantIndex - 1; index >= 0; index -= 1) {
    if (conversation.messages[index].role === 'user') {
      userIndex = index;
      break;
    }
  }
  if (userIndex === -1) {
    showToast('这一条前面没有你的话');
    return;
  }
  if (state.offline) {
    showToast('现在没网，等联网再试');
    return;
  }
  if (!state.settings.apiKey.trim()) {
    openSettings({ focusKey: true });
    return;
  }
  const laterCount = conversation.messages.length - assistantIndex - 1;
  if (laterCount > 0) {
    const summarized = assistantIndex < (conversation.summaryThrough || 0);
    const ok = await askConfirm({
      title: '重新生成这一条？',
      message: `这条回复后面还有 ${laterCount} 条消息，会一起删掉，再从上一条你的话重新生成。${
        summarized ? '已经做进旧小结的内容不会自动改。' : ''
      }`,
      okText: '重新生成',
    });
    if (!ok) return;
  }
  if (state.current !== conversation || state.streaming) return;
  conversation.messages = conversation.messages.slice(0, userIndex + 1);
  conversation.updatedAt = nowIso();
  sortConversations();
  await persistConversation(conversation);
  state.error = null;
  await generateReply(conversation);
}

async function retryLast() {
  if (state.streaming) return;
  const conversation = state.current;
  if (!conversation) return;
  if (state.offline) {
    showToast('现在没网，等联网再试');
    return;
  }
  if (!state.settings.apiKey.trim()) {
    openSettings({ focusKey: true });
    return;
  }
  if (!conversation.messages.length) {
    showToast('先发一句话吧');
    return;
  }
  let lastUserIndex = -1;
  for (let index = conversation.messages.length - 1; index >= 0; index -= 1) {
    if (conversation.messages[index].role === 'user') {
      lastUserIndex = index;
      break;
    }
  }
  if (lastUserIndex === -1) {
    showToast('先发一句话吧');
    return;
  }
  const removed = conversation.messages.length !== lastUserIndex + 1;
  if (removed) {
    conversation.messages = conversation.messages.slice(0, lastUserIndex + 1);
    conversation.updatedAt = nowIso();
    sortConversations();
    await persistConversation(conversation);
  }
  state.error = null;
  await generateReply(conversation);
}

async function sendMessage() {
  if (state.streaming || state.attachmentBusy) return;
  if (state.offline) {
    showToast('现在没网，等联网再发');
    return;
  }
  const hasAttachments = state.pendingAttachments.length > 0;
  if (!refs.input.value.trim() && !hasAttachments) return;
  if (!state.settings.apiKey.trim()) {
    openSettings({ focusKey: true });
    return;
  }
  if (!state.current) {
    state.current = createEmptyConversation();
    state.currentPersisted = false;
  }
  state.attachmentBusy = true;
  updateComposer();
  let uploaded = false;
  try {
    uploaded = await uploadPendingDocuments();
  } catch (error) {
    console.error('Could not upload attachment', error);
    state.attachmentStatus = '';
    showToast('文件没传上去，等会儿再试。');
    uploaded = false;
  }
  if (!uploaded) {
    state.attachmentBusy = false;
    renderAttachmentTray();
    updateComposer();
    return;
  }

  const text = refs.input.value.trim();
  const pending = state.pendingAttachments;
  if (!text && !pending.length) {
    state.attachmentBusy = false;
    renderAttachmentTray();
    updateComposer();
    return;
  }
  const attachments = pending.map((attachment) => {
    if (attachment.kind === 'image') {
      return {
        id: attachment.id,
        kind: 'image',
        name: attachment.name,
        mime: attachment.mime,
        size: attachment.size,
        width: attachment.width,
        height: attachment.height,
        dataUrl: attachment.dataUrl,
      };
    }
    return {
      id: attachment.id,
      kind: 'file',
      name: attachment.name,
      mime: attachment.mime,
      size: attachment.size,
      fileId: attachment.fileId,
      purpose: attachment.purpose,
    };
  });
  const conversation = state.current;
  const userMessage = {
    id: newId(),
    role: 'user',
    content: text,
    createdAt: nowIso(),
  };
  if (attachments.length) userMessage.attachments = attachments;
  conversation.messages.push(userMessage);
  const titleSource = text || attachmentTitle(attachments);
  const wasPersisted = state.currentPersisted;
  if (!wasPersisted) {
    conversation.title = titleFromText(titleSource);
    conversation.createdAt = conversation.createdAt || nowIso();
    setActiveConversationFor(conversation);
  } else if (!conversation.title || conversation.title === '新对话') {
    conversation.title = titleFromText(titleSource);
  }
  conversation.updatedAt = nowIso();
  sortConversations();
  state.error = null;
  state.pendingAttachments = [];
  state.attachmentStatus = '';
  state.attachmentBusy = false;
  refs.input.value = '';
  resetInputHeight();
  autoGrowInput();
  renderAttachmentTray();
  updateHeader();
  updateComposer();
  refs.input.focus({ preventScroll: true });
  await persistConversation(conversation);
  await generateReply(conversation);
}

async function generateReply(conversation) {
  if (state.streaming) return;
  if (state.offline) {
    showToast('现在没网，等联网再试');
    return;
  }
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey) {
    openSettings({ focusKey: true });
    return;
  }
  if (state.current && conversation.id !== state.current.id) return;

  state.error = null;
  const unsummarizedMessages = getUnsummarizedMessages(conversation);
  const recentMessages = selectRecentMessages(unsummarizedMessages);
  const excludedMessageIds = new Set(recentMessages.map((message) => message.id));
  const today = localDateOnly();
  const latestMomentForChat = selectLatestMomentForChat(state.moments);
  const memoryContext = buildMemoryContext({
    currentConversation: conversation,
    settings: state.settings,
    conversations: state.conversations,
    anchors: state.anchors,
    notes: state.notes,
    summaries: state.summaries,
    moments: state.moments.filter(
      (moment) => !latestMomentForChat || moment.id !== latestMomentForChat.id,
    ),
    books: state.books,
    bookNotes: state.bookNotes,
    excludedMessageIds,
  });
  const phoneContext = buildPhoneContext({
    periods: state.periods,
    countdowns: state.countdowns,
    latestMoment: latestMomentForChat,
    today,
  });
  const memoryText = [memoryContext, phoneContext].filter(Boolean).join('\n\n');
  const promptMessages = buildPromptMessages(conversation, state.settings, {
    memoryText,
    messages: recentMessages,
  });
  const usesAttachmentModel = promptUsesAttachmentModel(promptMessages);
  const modelUsed = usesAttachmentModel ? 'deepseek-flash' : state.settings.model;
  if (usesAttachmentModel && state.settings.model !== 'deepseek-flash') {
    const lastUserMessage = [...recentMessages].reverse().find((message) => message.role === 'user');
    if (lastUserMessage && Array.isArray(lastUserMessage.attachments) && lastUserMessage.attachments.length) {
      showToast('图片/文件这一轮会用 DeepSeek Flash 理解');
    }
  }
  const controller = new AbortController();
  state.streaming = {
    conversationId: conversation.id,
    controller,
    content: '',
    reasoning: '',
    row: null,
    bubble: null,
    thinkingDetails: null,
    thinkingSummary: null,
    thinkingContent: null,
  };
  state.stickToBottom = true;
  renderChat();
  const streamingUI = appendStreamingMessage();
  state.streaming.row = streamingUI.row;
  state.streaming.bubble = streamingUI.bubble;
  state.streaming.thinkingDetails = streamingUI.thinkingDetails;
  state.streaming.thinkingSummary = streamingUI.thinkingSummary;
  state.streaming.thinkingContent = streamingUI.thinkingContent;
  updateComposer();
  requestAnimationFrame(() => scrollToBottom(true));

  try {
    const result = await streamChat({
      apiKey,
      model: modelUsed,
      messages: promptMessages,
      signal: controller.signal,
      thinkingLevel: state.settings.thinkingLevel,
      onDelta: (delta) => {
        if (!state.streaming) return;
        state.streaming.content += delta;
        if (state.streaming.bubble) {
          state.streaming.bubble.textContent = visibleStreamingContent(state.streaming.content);
        }
        if (state.stickToBottom) scrollToBottom(false);
      },
      onReasoning: (delta) => {
        if (!state.streaming) return;
        state.streaming.reasoning += delta;
        if (state.streaming.thinkingDetails) {
          state.streaming.thinkingDetails.hidden = false;
          if (state.streaming.thinkingSummary) {
            state.streaming.thinkingSummary.textContent = '思考中…';
          }
          if (state.streaming.thinkingContent) {
            state.streaming.thinkingContent.textContent = state.streaming.reasoning;
          }
        }
        if (state.stickToBottom) scrollToBottom(false);
      },
    });
    const parsedReply = parseAssistantActions(result.content);
    const assistant = {
      id: newId(),
      role: 'assistant',
      content: parsedReply.cleanContent.trim() || '……',
      createdAt: nowIso(),
      model: modelUsed,
    };
    if (typeof result.reasoning === 'string' && result.reasoning.trim()) {
      assistant.reasoning = result.reasoning;
    }
    if (result.usage) assistant.usage = result.usage;
    if (result.finishReason) assistant.finishReason = result.finishReason;
    conversation.messages.push(assistant);
    conversation.updatedAt = nowIso();
    sortConversations();
    state.error = null;
    await persistConversation(conversation);
    if (latestMomentForChat) {
      latestMomentForChat.chatInjectedAt = nowIso();
      try {
        await putMoment(latestMomentForChat);
      } catch (error) {
        console.error('Could not mark moment as introduced', error);
      }
    }
    state.streaming = null;
    const stick = state.stickToBottom;
    renderChat();
    if (stick) requestAnimationFrame(() => scrollToBottom(true));
    updateComposer();
    const actionTranscript = buildActionTranscript(conversation);
    if (actionTranscript) {
      window.setTimeout(() => {
        void runAssistantActionCheck({
          conversationId: conversation.id,
          assistantId: assistant.id,
          transcript: actionTranscript,
        });
      }, 0);
    }
    window.setTimeout(() => maybeAutoSummarize(conversation.id), 0);
  } catch (error) {
    const partial = state.streaming ? state.streaming.content : '';
    const partialContent = parseAssistantActions(partial).cleanContent.trim();
    const partialReasoning = state.streaming ? state.streaming.reasoning : '';
    const aborted = (error && error.name === 'AbortError') || controller.signal.aborted;
    state.streaming = null;
    if (aborted) {
      if (partialContent) {
        conversation.messages.push({
          id: newId(),
          role: 'assistant',
          content: partialContent,
          createdAt: nowIso(),
          model: modelUsed,
          stopped: true,
          ...(partialReasoning.trim() ? { reasoning: partialReasoning } : {}),
        });
        conversation.updatedAt = nowIso();
        sortConversations();
        await persistConversation(conversation);
      }
      state.error = null;
      renderChat();
      updateComposer();
      showToast('停下来了');
    } else {
      const message = error instanceof ApiError ? error.message : '出了点问题，再试一次。';
      const detail =
        error instanceof ApiError
          ? error.detail
          : String(error && error.stack ? error.stack : error);
      const kind = error instanceof ApiError ? error.kind : 'other';
      if (partialContent) {
        conversation.messages.push({
          id: newId(),
          role: 'assistant',
          content: partialContent,
          createdAt: nowIso(),
          model: modelUsed,
          interrupted: true,
          ...(partialReasoning.trim() ? { reasoning: partialReasoning } : {}),
        });
        conversation.updatedAt = nowIso();
        sortConversations();
        await persistConversation(conversation);
      }
      state.error = { conversationId: conversation.id, message, detail, kind };
      const stick = state.stickToBottom;
      renderChat();
      if (stick) requestAnimationFrame(() => scrollToBottom(true));
      updateComposer();
      console.error('Stream failed', error);
    }
  }
}

function buildActionTranscript(conversation) {
  const messages =
    conversation && Array.isArray(conversation.messages)
      ? conversation.messages.slice(-8)
      : [];
  const lines = [];
  for (const message of messages) {
    const text = messagePreviewText(message).trim();
    if (!text) continue;
    const who = message.role === 'assistant' ? '你' : '对方';
    lines.push(`${who}：${clampText(text, 1400)}`);
  }
  return lines.join('\n\n');
}

function refreshAnchorNotes() {
  const anchoredIds = new Set(
    state.anchors.map((anchor) => anchor.messageId).filter(Boolean),
  );
  for (const row of refs.messages.querySelectorAll('.msg')) {
    if (!anchoredIds.has(row.dataset.messageId)) continue;
    const body = row.querySelector('.msg-body');
    if (!body) continue;
    let note = body.querySelector('.msg-note');
    if (!note) {
      note = makeNode('div', 'msg-note', '');
      const actions = body.querySelector('.msg-actions');
      if (actions) body.insertBefore(note, actions);
      else body.append(note);
    }
    if (!note.textContent.includes('已钉成锚')) {
      note.textContent = note.textContent ? `${note.textContent} · 已钉成锚` : '已钉成锚';
    }
  }
}

async function executeAssistantTool(name, args, conversation) {
  if (name === 'pin_message') {
    const quote = typeof args.quote === 'string' ? args.quote.trim() : '';
    if (quote.length < 2) return { result: '没有给出一句原话，没有钉。', notice: '' };
    let source = findQuoteSource(conversation, quote);
    let sourceConversation = conversation;
    if (!source) {
      const otherConversations = state.conversations
        .filter((item) => item && item.id !== conversation.id)
        .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
      for (const candidate of otherConversations) {
        const candidateSource = findQuoteSource(candidate, quote);
        if (candidateSource) {
          source = candidateSource;
          sourceConversation = candidate;
          break;
        }
      }
    }
    if (!source || !source.message) {
      return { result: '没有找到这句原话，没有钉上。', notice: '' };
    }
    const text = source.text.trim();
    const duplicate = state.anchors.some(
      (anchor) =>
        anchor.messageId === source.message.id && String(anchor.text || '').trim() === text,
    );
    if (duplicate) return { result: '这句已经钉过了。', notice: '' };
    const anchor = {
      id: newId(),
      text,
      role: source.message.role === 'assistant' ? 'assistant' : 'user',
      conversationId: sourceConversation.id,
      conversationTitle: sourceConversation.title || '新对话',
      messageId: source.message.id,
      messageCreatedAt: source.message.createdAt || nowIso(),
      createdAt: nowIso(),
    };
    try {
      await putAnchor(anchor);
    } catch (error) {
      console.error('Could not pin through tool', error);
      return { result: '钉锚失败了，这次没有保存。', notice: '' };
    }
    state.anchors.unshift(anchor);
    return { result: `已经钉住了：“${text}”`, notice: '它自己钉了一句' };
  }
  if (name === 'post_moment') {
    const text = typeof args.text === 'string' ? args.text.trim() : '';
    if (!text) return { result: '朋友圈正文是空的，没有发。', notice: '' };
    const moment = {
      id: newId(),
      author: 'assistant',
      text: text.slice(0, 2000),
      images: [],
      comments: [],
      awaitingAutoReply: false,
      chatInjectedAt: '',
      createdAt: nowIso(),
    };
    try {
      await putMoment(moment);
    } catch (error) {
      console.error('Could not post moment through tool', error);
      return { result: '朋友圈没发出去。', notice: '' };
    }
    state.moments.unshift(moment);
    return { result: '已经发了一条朋友圈。', notice: '它发了一条朋友圈' };
  }
  if (name === 'create_countdown') {
    const title = typeof args.title === 'string' ? args.title.trim() : '';
    const date = typeof args.date === 'string' ? args.date.trim() : '';
    const time = typeof args.time === 'string' ? args.time.trim() : '';
    if (!title || !isDateOnly(date) || !isTimeOnly(time)) {
      return { result: '倒计时的标题、日期或具体时间不完整，没有记。', notice: '' };
    }
    const countdown = {
      id: newId(),
      title: title.slice(0, 100),
      date,
      time,
      createdBy: 'assistant',
      pinned: args.pinned === true,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    try {
      await putCountdown(countdown);
    } catch (error) {
      console.error('Could not add countdown through tool', error);
      return { result: '倒计时没记上。', notice: '' };
    }
    state.countdowns.push(countdown);
    return { result: `已经记下倒计时：${title}（${date} ${time}）。`, notice: '它记了一个倒计时' };
  }
  return { result: '没有这个动作。', notice: '' };
}

async function runAssistantActionCheck({ conversationId, assistantId, transcript }) {
  if (!transcript || state.offline) return;
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey || assistantActionChecks.has(assistantId)) return;
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (
    !conversation ||
    !conversation.messages.some(
      (message) => message.id === assistantId && message.role === 'assistant',
    )
  ) {
    return;
  }
  assistantActionChecks.add(assistantId);
  try {
    const today = localDateOnly();
    const phoneContext = buildPhoneContext({
      periods: state.periods,
      countdowns: state.countdowns,
      today,
    });
    const name = customName(state.settings.aiName);
    const persona = typeof state.settings.persona === 'string' ? state.settings.persona.trim() : '';
    const system = [
      name ? `你的名字是 ${name}。` : '',
      persona,
      phoneContext,
      buildActionCheckPrompt(today),
      formatClockContext(),
    ]
      .filter(Boolean)
      .join('\n\n');
    const actionMessages = [
      { role: 'system', content: system },
      { role: 'user', content: `最近的对话：\n\n${transcript}` },
    ];
    const tools = buildAssistantActionTools();
    const notices = [];
    const runs = [];
    const narrations = [];
    let usedTools = false;
    for (let round = 0; round < 3; round += 1) {
      const liveConversation = state.conversations.find((item) => item.id === conversationId);
      if (
        !liveConversation ||
        !liveConversation.messages.some(
          (message) => message.id === assistantId && message.role === 'assistant',
        )
      ) {
        break;
      }
      let result;
      try {
        result = await chatCompletion({
          apiKey,
          model: state.settings.model,
          messages: actionMessages,
          tools,
          thinkingLevel: 'off',
        });
      } catch (error) {
        console.warn('Assistant action check failed', error);
        break;
      }
      if (!result.toolCalls.length) break;
      const explanation =
        typeof result.message.content === 'string' ? result.message.content.trim() : '';
      if (explanation) narrations.push(explanation);
      const assistantTurn = {
        role: 'assistant',
        content: typeof result.message.content === 'string' ? result.message.content : null,
        tool_calls: result.toolCalls,
      };
      if (typeof result.message.reasoning_content === 'string' && result.message.reasoning_content) {
        assistantTurn.reasoning_content = result.message.reasoning_content;
      }
      actionMessages.push(assistantTurn);
      for (const call of result.toolCalls) {
        let args = null;
        try {
          args = JSON.parse(call.function.arguments || '{}');
        } catch {
          args = null;
        }
        const outcome =
          args && typeof args === 'object'
            ? await executeAssistantTool(call.function.name, args, conversation)
            : { result: '工具参数看不懂，没有执行。', notice: '' };
        runs.push({
          name: call.function.name,
          arguments: args && typeof args === 'object' ? args : {},
          result: outcome.result,
          notice: outcome.notice || '',
          createdAt: nowIso(),
        });
        actionMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: outcome.result,
        });
        if (outcome.notice) notices.push(outcome.notice);
        usedTools = true;
      }
    }
    if (!usedTools) return;
    const liveConversation = state.conversations.find((item) => item.id === conversationId);
    const assistantMessage =
      liveConversation && liveConversation.messages.find(
        (message) => message.id === assistantId && message.role === 'assistant',
      );
    if (!liveConversation || !assistantMessage) return;
    assistantMessage.toolRuns = [
      ...(Array.isArray(assistantMessage.toolRuns) ? assistantMessage.toolRuns : []),
      ...runs,
    ].slice(-20);
    if (narrations.length) {
      const existing =
        typeof assistantMessage.toolNarration === 'string' ? assistantMessage.toolNarration : '';
      const merged = [existing, ...narrations].filter(Boolean).join('\n').trim();
      assistantMessage.toolNarration = merged.slice(0, 1600);
    }
    await persistConversation(liveConversation);
    if (state.current && state.current.id === conversationId) {
      refreshAnchorNotes();
      refreshToolTraceForMessage(
        assistantId,
        assistantMessage.toolRuns,
        assistantMessage.toolNarration || '',
      );
    }
    if (notices.length) showToast([...new Set(notices)].join('；'));
  } finally {
    assistantActionChecks.delete(assistantId);
  }
}

function maybeAutoSummarize(conversationId) {
  if (!state.settings.autoMemory) return;
  if (state.memoryJobActive) return;
  if (state.offline) return;
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey) return;
  const conversation = state.conversations.find((item) => item.id === conversationId);
  if (!conversation) return;
  const chunk = pickSummaryChunk(conversation);
  if (!chunk) return;
  const startIndex = chunk.startIndex;
  const endIndex = chunk.endIndex;
  const messages = chunk.messages;
  const fromMessageId = messages[0] && messages[0].id ? messages[0].id : '';
  const toMessageId = messages[messages.length - 1] && messages[messages.length - 1].id
    ? messages[messages.length - 1].id
    : '';
  const title = conversation.title || '新对话';
  const generation = state.memoryGeneration;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120000);
  let shouldContinue = false;

  state.memoryJobActive = true;
  state.memoryJobConversationId = conversationId;
  if (refs.dialogMemory.open && state.memoryTab === 'summaries') renderMemoryLists();

  createMemoryDigest({
    apiKey,
    title,
    messages,
    signal: controller.signal,
    thinkingLevel: state.settings.thinkingLevel,
  })
    .then(async (result) => {
      if (generation !== state.memoryGeneration) return;
      const latestConversation = state.conversations.find((item) => item.id === conversationId);
      if (!latestConversation) return;
      if (getSummaryThrough(latestConversation) !== startIndex) return;
      const first = latestConversation.messages[startIndex];
      const last = latestConversation.messages[endIndex];
      if (!first || !last || first.id !== fromMessageId || last.id !== toMessageId) return;

      const summary = {
        id: newId(),
        conversationId,
        conversationTitle: latestConversation.title || title,
        fromIndex: startIndex,
        toIndex: endIndex,
        fromMessageId,
        toMessageId,
        fromDate: first.createdAt || '',
        toDate: last.createdAt || '',
        content: result.summary,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      const existingTexts = [
        ...state.notes.map((note) => note.text),
        ...state.anchors.map((anchor) => anchor.text),
        state.settings.memoryDoc || '',
      ];
      const newNotes = [];
      for (const fact of result.facts || []) {
        if (!fact || !fact.text) continue;
        if (isDuplicateMemoryText(fact.text, existingTexts)) continue;
        const note = {
          id: newId(),
          text: fact.text,
          kind: fact.kind === 'promise' ? 'promise' : 'fact',
          status: 'pending',
          sourceSummaryId: summary.id,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        newNotes.push(note);
        existingTexts.push(note.text);
      }

      const previousThrough = latestConversation.summaryThrough;
      latestConversation.summaryThrough = endIndex + 1;
      try {
        await commitMemoryDigest({ conversation: latestConversation, summary, notes: newNotes });
      } catch (error) {
        latestConversation.summaryThrough = previousThrough;
        throw error;
      }
      state.summaries.push(summary);
      state.notes.push(...newNotes);
      updateMemoryBadge();
      if (refs.dialogMemory.open) renderMemoryLists();
      if (newNotes.length && !refs.dialogMemory.open) {
        showToast(`整理好了，有 ${newNotes.length} 条新记忆等你看看`);
      }
      shouldContinue = true;
    })
    .catch((error) => {
      if (error && error.name !== 'AbortError') {
        console.warn('Automatic memory digest failed', error);
      }
    })
    .finally(() => {
      window.clearTimeout(timeout);
      state.memoryJobActive = false;
      state.memoryJobConversationId = null;
      if (refs.dialogMemory.open && state.memoryTab === 'summaries') renderMemoryLists();
      if (shouldContinue && generation === state.memoryGeneration) {
        window.setTimeout(() => maybeAutoSummarize(conversationId), 0);
      }
    });
}

function handleExport() {
  if (state.streaming) {
    setDataStatus('等它说完再导出。', 'error');
    return;
  }
  try {
    const backup = createBackup(
      state.conversations,
      state.settings,
      {
        anchors: state.anchors,
        notes: state.notes,
        summaries: state.summaries,
      },
      {
        moments: state.moments,
        periods: state.periods,
        countdowns: state.countdowns,
      },
    );
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `xiaowo-backup-${fileDateStamp()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    state.lastExportAt = nowIso();
    setLastExportAt(state.lastExportAt);
    updateExportNote();
    setDataStatus(
      `导出好了：${state.conversations.length} 段对话，${state.anchors.length} 个锚，${state.notes.length} 条记忆，${state.summaries.length} 条小结，${state.moments.length} 条朋友圈。`,
      'success',
    );
  } catch (error) {
    console.error('Export failed', error);
    setDataStatus('导出失败了，稍后再试。', 'error');
  }
}

function handleImportClick() {
  if (state.streaming) {
    setDataStatus('等它说完再导入。', 'error');
    return;
  }
  refs.inputImportFile.value = '';
  refs.inputImportFile.click();
}

async function handleImportFile(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (state.streaming) {
    setDataStatus('等它说完再导入。', 'error');
    return;
  }
  if (file.size > MAX_IMPORT_BYTES) {
    setDataStatus('这个文件太大了，不像小窝的备份。', 'error');
    return;
  }
  let text;
  try {
    text = await file.text();
  } catch (error) {
    console.error('Read backup failed', error);
    setDataStatus('读不了这个文件，换个文件试试。', 'error');
    return;
  }
  let parsed;
  try {
    parsed = parseBackup(text);
  } catch (error) {
    setDataStatus(error.message || '这个文件不是小窝的备份。', 'error');
    return;
  }
  const ok = await askConfirm({
    title: '导入备份',
    message: `会用文件里的 ${parsed.conversations.length} 段对话，替换手机里现在的 ${state.conversations.length} 段对话。\n${
      parsed.hasMemoryData
        ? `备份里的 ${parsed.memory.anchors.length} 个锚、${parsed.memory.notes.length} 条记忆、${parsed.memory.summaries.length} 条小结也会一起恢复。`
        : '这是旧版备份，不带记忆；你现在的底稿、锚、记忆和小结会保留。'
    }\n${
      parsed.hasPhoneData
        ? `备份里的 ${parsed.phone.moments.length} 条朋友圈、${parsed.phone.periods.length} 段经期、${parsed.phone.countdowns.length} 个倒计时也会一起恢复。`
        : '旧版备份不带小手机；你现在的朋友圈、经期和倒计时会保留。'
    }\nAPI key 会保留现在的，不会被文件覆盖。\n\n要继续吗？`,
    okText: '导入',
  });
  if (!ok) return;
  try {
    await replaceAllData({
      conversations: parsed.conversations,
      replaceMemory: parsed.hasMemoryData,
      memory: parsed.memory,
      replacePhone: parsed.hasPhoneData,
      phone: parsed.phone,
    });
  } catch (error) {
    console.error('Import failed', error);
    setDataStatus('导入没成功，手机里原来的对话没有动。', 'error');
    return;
  }
  state.conversations = parsed.conversations;
  if (parsed.hasMemoryData) {
    state.anchors = parsed.memory.anchors;
    state.notes = parsed.memory.notes;
    state.summaries = parsed.memory.summaries;
  }
  if (parsed.hasPhoneData) {
    state.moments = parsed.phone.moments;
    state.periods = parsed.phone.periods;
    state.countdowns = parsed.phone.countdowns;
  }
  state.memoryGeneration += 1;
  state.phoneGeneration += 1;
  state.pendingAttachments = [];
  state.attachmentStatus = '';
  renderAttachmentTray();
  sortConversations();
  state.settings = {
    ...state.settings,
    ...parsed.settings,
    apiKey: state.settings.apiKey,
  };
  saveSettings(state.settings);
  applyAppearance();
  state.current = state.conversations[0] || null;
  state.currentPersisted = Boolean(state.current);
  state.error = null;
  state.stickToBottom = true;
  setActiveConversationId(state.current ? state.current.id : null);
  if (!state.current) {
    state.current = createEmptyConversation();
    state.currentPersisted = false;
  }
  fillSettingsFields();
  updateHeader();
  renderChat();
  updateComposer();
  updateMemoryBadge();
  if (refs.dialogMemory.open) renderMemoryLists();
  if (refs.dialogPhone.open) renderPhone();
  requestAnimationFrame(() => scrollToBottom(true));
  setDataStatus(`导入好了：${parsed.conversations.length} 段对话。`, 'success');
}

async function handleTestConnection() {
  saveSettingsFromInputs();
  clearTestResult();
  const apiKey = state.settings.apiKey.trim();
  if (!apiKey) {
    setTestResult('先填一下 API key。', 'error');
    return;
  }
  refs.btnTestKey.disabled = true;
  refs.btnTestKey.textContent = '测试中…';
  try {
    await testConnection(apiKey);
    setTestResult('连上了，key 可以用。', 'success');
  } catch (error) {
    console.error('Connection test failed', error);
    const message = error instanceof ApiError ? error.message : '连接失败，稍后再试。';
    setTestResult(message, 'error');
  } finally {
    refs.btnTestKey.disabled = false;
    refs.btnTestKey.textContent = '测试连接';
  }
}

async function handleInstall() {
  const promptEvent = state.installPrompt;
  if (!promptEvent) {
    renderInstallSection();
    return;
  }
  state.installPrompt = null;
  try {
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice && choice.outcome === 'accepted') {
      refs.installName.textContent = '正在装到桌面…';
      refs.installDesc.textContent = '装好后从桌面图标打开它。';
      refs.btnInstall.hidden = true;
    }
  } catch (error) {
    console.error('Install prompt failed', error);
  }
  renderInstallSection();
}

function handleKeyVisibility() {
  const showing = refs.inputKey.type === 'text';
  refs.inputKey.type = showing ? 'password' : 'text';
  applyIcon(refs.btnToggleKey, showing ? 'eye' : 'eyeOff');
  refs.btnToggleKey.setAttribute('aria-label', showing ? '显示 API key' : '隐藏 API key');
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Service worker registration failed', error);
  });
}

function bindEvents() {
  refs.btnMenu.addEventListener('click', openConversations);
  refs.btnNewChat.addEventListener('click', () => startNewChat());
  refs.btnMemory.addEventListener('click', () => openMemory());
  refs.btnPhone.addEventListener('click', () => openPhone());
  refs.btnPhoneBack.addEventListener('click', () => {
    if (state.phoneView === 'book') {
      flushBookProgress();
      state.phoneView = 'books';
    } else if (state.phoneView === 'bookNotes' || state.phoneView === 'bookToc') {
      state.phoneView = 'book';
    } else if (state.phoneView === 'compose') {
      state.phoneView = 'moments';
    } else {
      state.phoneView = 'home';
    }
    renderPhone();
  });
  refs.btnAttach.addEventListener('click', () => pickChatAttachments('all'));
  refs.inputAttachments.addEventListener('change', handleAttachmentSelection);
  if (refs.inputMomentImages) {
    refs.inputMomentImages.addEventListener('change', handleMomentImageSelection);
  }
  if (refs.inputBookFile) {
    refs.inputBookFile.addEventListener('change', handleBookFileSelection);
  }
  if (refs.btnBookNoteSave) {
    refs.btnBookNoteSave.addEventListener('click', saveBookNoteFromDialog);
  }
  if (refs.btnReaderToc) {
    refs.btnReaderToc.addEventListener('click', () => {
      flushBookProgress();
      state.phoneView = 'bookToc';
      renderPhone();
    });
  }
  if (refs.btnBookReaderNote) {
    refs.btnBookReaderNote.addEventListener('click', openBookNoteDialog);
  }
  if (refs.btnBookReaderNotes) {
    refs.btnBookReaderNotes.addEventListener('click', () => {
      flushBookProgress();
      state.phoneView = 'bookNotes';
      renderPhone();
    });
  }
  if (refs.btnReaderSettingsClose) {
    refs.btnReaderSettingsClose.addEventListener('click', () => {
      if (refs.dialogReaderSettings && refs.dialogReaderSettings.open) {
        refs.dialogReaderSettings.close();
      }
    });
  }
  if (refs.dialogReaderSettings) {
    refs.dialogReaderSettings.addEventListener('click', (event) => {
      if (event.target === refs.dialogReaderSettings) {
        refs.dialogReaderSettings.close();
        return;
      }
      const option = event.target.closest('[data-reader-mode], [data-reader-font]');
      if (!option) return;
      if (option.hasAttribute('data-reader-mode')) {
        void applyReaderSetting('mode', option.getAttribute('data-reader-mode'));
      } else {
        void applyReaderSetting('font', option.getAttribute('data-reader-font'));
      }
    });
  }
  refs.phoneScreen.addEventListener('scroll', handleBookScroll);
  document.addEventListener('selectionchange', handleBookSelectionChange);
  refs.btnSettings.addEventListener('click', () => openSettings());
  refs.btnOpenMemory.addEventListener('click', openMemoryFromSettings);
  refs.btnSend.addEventListener('click', sendMessage);
  refs.btnStop.addEventListener('click', stopGeneration);
  window.addEventListener('resize', () => {
    if (state.phoneView !== 'book') return;
    const book = getBookById(state.bookId);
    if (book && bookReaderMode(book) === 'paged') {
      requestAnimationFrame(layoutBookPages);
    }
  });

  refs.input.addEventListener('input', () => {
    autoGrowInput();
    updateComposer();
  });
  refs.input.addEventListener('keydown', (event) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.isComposing &&
      refs.input.value.trim() &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      event.preventDefault();
      sendMessage();
    }
  });

  refs.emptyKeyBtn.addEventListener('click', () => openSettings({ focusKey: true }));
  refs.promptChips.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-prompt]') : null;
    if (!target) return;
    refs.input.value = target.getAttribute('data-prompt') || '';
    autoGrowInput();
    updateComposer();
    refs.input.focus();
  });

  refs.btnNewChatSheet.addEventListener('click', () => {
    if (refs.dialogConversations.open) refs.dialogConversations.close();
    startNewChat();
  });
  if (refs.convSearch) {
    refs.convSearch.addEventListener('input', () => {
      state.chatSearchQuery = refs.convSearch.value;
      renderChatSearchResults(state.chatSearchQuery);
    });
  }

  refs.btnToggleKey.addEventListener('click', handleKeyVisibility);
  refs.btnTestKey.addEventListener('click', handleTestConnection);
  refs.btnExport.addEventListener('click', handleExport);
  refs.btnImport.addEventListener('click', handleImportClick);
  refs.inputImportFile.addEventListener('change', handleImportFile);

  refs.inputKey.addEventListener('input', () => {
    saveSettingsFromInputs();
    clearTestResult();
  });
  refs.inputModel.addEventListener('change', saveSettingsFromInputs);
  refs.inputThinking.addEventListener('change', saveSettingsFromInputs);
  refs.inputName.addEventListener('input', saveSettingsFromInputs);
  refs.inputPersona.addEventListener('input', saveSettingsFromInputs);
  refs.inputAutoMemory.addEventListener('change', saveSettingsFromInputs);

  if (refs.btnPickAiAvatar) {
    refs.btnPickAiAvatar.addEventListener('click', () => pickAppearanceImage('ai'));
  }
  if (refs.btnPickUserAvatar) {
    refs.btnPickUserAvatar.addEventListener('click', () => pickAppearanceImage('user'));
  }
  if (refs.btnPickChatBackground) {
    refs.btnPickChatBackground.addEventListener('click', () =>
      pickAppearanceImage('background'),
    );
  }
  if (refs.btnPickPhoneBackground) {
    refs.btnPickPhoneBackground.addEventListener('click', () =>
      pickAppearanceImage('phone-background'),
    );
  }
  if (refs.btnClearAiAvatar) {
    refs.btnClearAiAvatar.addEventListener('click', () => clearAppearanceImage('ai'));
  }
  if (refs.btnClearUserAvatar) {
    refs.btnClearUserAvatar.addEventListener('click', () => clearAppearanceImage('user'));
  }
  if (refs.btnClearChatBackground) {
    refs.btnClearChatBackground.addEventListener('click', () =>
      clearAppearanceImage('background'),
    );
  }
  if (refs.btnClearPhoneBackground) {
    refs.btnClearPhoneBackground.addEventListener('click', () =>
      clearAppearanceImage('phone-background'),
    );
  }
  if (refs.inputAppearanceFile) {
    refs.inputAppearanceFile.addEventListener('change', handleAppearanceFileSelection);
  }
  for (const [input, field] of [
    [refs.inputAccentColor, 'accentColor'],
    [refs.inputUserBubbleColor, 'userBubbleColor'],
    [refs.inputAiBubbleColor, 'aiBubbleColor'],
    [refs.inputAppBackgroundColor, 'appBackgroundColor'],
    [refs.inputPhoneBackgroundColor, 'phoneBackgroundColor'],
  ]) {
    if (!input) continue;
    input.addEventListener('input', () => {
      state.settings[field] = input.value;
      if (!saveSettings(state.settings)) showToast('颜色没存下，稍后再试');
      applyAppearance();
      updateThemePresetState();
      updatePhoneBackgroundPreview();
    });
  }
  if (refs.btnResetTheme) {
    refs.btnResetTheme.addEventListener('click', () => {
      state.settings.accentColor = DEFAULT_THEME.accentColor;
      state.settings.userBubbleColor = DEFAULT_THEME.userBubbleColor;
      state.settings.aiBubbleColor = DEFAULT_THEME.aiBubbleColor;
      state.settings.appBackgroundColor = DEFAULT_THEME.appBackgroundColor;
      state.settings.phoneBackgroundColor = DEFAULT_THEME.phoneBackgroundColor;
      if (!saveSettings(state.settings)) showToast('颜色没存下，稍后再试');
      applyAppearance();
      syncThemeColorInputs();
      updateThemePresetState();
      updatePhoneBackgroundPreview();
    });
  }
  if (refs.btnEditMessageSave) {
    refs.btnEditMessageSave.addEventListener('click', () => saveMessageEdit(false));
  }
  if (refs.btnEditMessageResend) {
    refs.btnEditMessageResend.addEventListener('click', () => saveMessageEdit(true));
  }

  for (const tabButton of refs.dialogMemory.querySelectorAll('[data-memory-tab]')) {
    tabButton.addEventListener('click', () => {
      state.memoryTab = tabButton.getAttribute('data-memory-tab') || 'doc';
      renderMemoryPage();
    });
  }
  refs.memorySearch.addEventListener('input', () => {
    state.memorySearch = refs.memorySearch.value;
    renderMemoryLists();
  });
  refs.memoryDocInput.addEventListener('input', handleMemoryDocInput);
  refs.btnEditTextSave.addEventListener('click', saveEditTextDialog);

  refs.btnInstall.addEventListener('click', handleInstall);
  refs.btnRenameSave.addEventListener('click', saveRenameDialog);
  refs.renameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      saveRenameDialog();
    }
  });
  refs.btnConfirmOk.addEventListener('click', acceptConfirmDialog);

  refs.dialogConversations.addEventListener('close', () => {
    state.chatSearchQuery = '';
    if (refs.convSearch) refs.convSearch.value = '';
    if (refs.convSearchResults) {
      refs.convSearchResults.hidden = true;
      refs.convSearchResults.replaceChildren();
    }
    if (refs.convList) refs.convList.hidden = false;
  });
  refs.dialogSettings.addEventListener('close', handleSettingsClosed);
  refs.dialogMemory.addEventListener('close', flushMemoryDocSave);
  refs.dialogPhone.addEventListener('close', () => {
    if (state.phoneView === 'book') flushBookProgress();
    stopBookReadingClock();
    document.body.classList.remove('phone-open');
    state.phoneView = 'home';
    state.momentSearch = '';
    state.momentSearchOpen = false;
    const shouldLeaveHistory = phoneHistoryEntry && !phoneClosingFromHistory;
    phoneHistoryEntry = false;
    phoneClosingFromHistory = false;
    if (shouldLeaveHistory) history.back();
  });
  if (refs.dialogBookNote) {
    refs.dialogBookNote.addEventListener('close', () => {
      state.bookSelection = '';
    });
  }
  refs.dialogEditText.addEventListener('close', () => {
    if (editTextResolver) {
      const finish = editTextResolver;
      editTextResolver = null;
      finish(null);
    }
  });
  refs.dialogRename.addEventListener('close', () => {
    if (renameResolver) {
      const finish = renameResolver;
      renameResolver = null;
      finish(null);
    }
  });
  refs.dialogConfirm.addEventListener('close', () => {
    if (confirmResolver) {
      const finish = confirmResolver;
      confirmResolver = null;
      finish(false);
    }
  });

  for (const dialog of [
    refs.dialogConversations,
    refs.dialogSettings,
    refs.dialogMemory,
    refs.dialogPhone,
    refs.dialogImage,
    refs.dialogActions,
    refs.dialogRename,
    refs.dialogConfirm,
    refs.dialogEditText,
    refs.dialogEditMessage,
    refs.dialogSource,
    refs.dialogBookNote,
  ]) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  }

  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-close-dialog]') : null;
    if (!button) return;
    const dialog = button.closest('dialog');
    if (dialog && dialog.open) dialog.close();
  });

  window.addEventListener('online', updateOnlineState);
  window.addEventListener('offline', updateOnlineState);
  window.addEventListener('popstate', () => {
    if (refs.dialogPhone.open && phoneHistoryEntry) {
      phoneClosingFromHistory = true;
      phoneHistoryEntry = false;
      refs.dialogPhone.close();
    }
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    renderInstallSection();
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    renderInstallSection();
  });
}

function setStaticIcons() {
  applyIcon(refs.btnMenu, 'menu');
  applyIcon(refs.btnNewChat, 'plus');
  applyIcon(refs.btnMemoryIcon, 'bookmark');
  applyIcon(refs.btnPhoneIcon, 'phone');
  applyIcon(refs.btnPhoneBack, 'back');
  applyIcon(refs.btnSettings, 'settings');
  applyIcon(refs.btnSend, 'send');
  applyIcon(refs.btnStop, 'stop');
  applyIcon(refs.btnToggleKey, 'eye');
  applyIcon(refs.btnAttach, 'attach');
  applyIcon(refs.phoneClose, 'close');
}

async function init() {
  setStaticIcons();
  populateModelSelect();
  populateThinkingSelect();
  bindEvents();
  buildThemePresets();
  applyAppearance();
  refs.input.maxLength = 12000;
  refs.memoryDocInput.maxLength = MEMORY_DOC_MAX_CHARS;
  refs.settingsFoot.textContent = `${APP_NAME} v${APP_VERSION} · 记录只在这台设备 · 由 DeepSeek 提供模型`;
  updateOnlineState();
  renderAttachmentTray();
  registerServiceWorker();
  requestPersistentStorage();

  let loadFailed = false;
  try {
    state.conversations = await getAllConversations();
  } catch (error) {
    console.error('Could not read conversations', error);
    state.conversations = [];
    loadFailed = true;
  }
  let memoryLoadFailed = false;
  try {
    const [anchors, notes, summaries] = await Promise.all([
      getAllAnchors(),
      getAllNotes(),
      getAllSummaries(),
    ]);
    state.anchors = anchors;
    state.notes = notes;
    state.summaries = summaries;
  } catch (error) {
    console.error('Could not read memory', error);
    memoryLoadFailed = true;
  }
  let phoneLoadFailed = false;
  try {
    const [moments, periods, countdowns] = await Promise.all([
      getAllMoments(),
      getAllPeriods(),
      getAllCountdowns(),
    ]);
    state.moments = moments;
    state.periods = periods;
    state.countdowns = countdowns;
  } catch (error) {
    console.error('Could not read little phone data', error);
    phoneLoadFailed = true;
  }
  let booksLoadFailed = false;
  try {
    const [books, bookNotes] = await Promise.all([getAllBooks(), getAllBookNotes()]);
    state.books = books;
    state.bookNotes = bookNotes;
  } catch (error) {
    console.error('Could not read books', error);
    booksLoadFailed = true;
  }
  sortConversations();
  chooseInitialConversation();
  updateHeader();
  renderChat();
  updateComposer();
  updateMemoryBadge();
  updateOfflineUI();
  renderInstallSection();
  if (state.current && state.current.messages.length) {
    requestAnimationFrame(() => {
      state.stickToBottom = true;
      scrollToBottom(true);
    });
  }
  restorePhoneFromHistory();
  if (loadFailed) showToast('读不出旧记录，试试刷新或换 Chrome 打开');
  if (memoryLoadFailed) showToast('记忆读不出来，刷新再试试');
  if (phoneLoadFailed) showToast('小手机里的数据读不出来，刷新再试试');
  if (booksLoadFailed) showToast('读书数据读不出来，刷新再试试');
  if (!phoneLoadFailed) {
    window.setTimeout(() => resumePendingMomentReplies(), 1200);
  }
}

init().catch((error) => {
  console.error('Init failed', error);
  showToast('启动时出了点问题，刷新试试');
});
