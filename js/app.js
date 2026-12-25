import {
  APP_NAME,
  APP_VERSION,
  MAX_IMPORT_BYTES,
  MEMORY_DOC_MAX_CHARS,
  MODELS,
  THINKING_LEVELS,
} from './config.js';
import {
  commitMemoryDigest,
  createBackup,
  getAllAnchors,
  getAllConversations,
  getAllNotes,
  getAllSummaries,
  getActiveConversationId,
  getLastExportAt,
  loadSettings,
  parseBackup,
  putAnchor,
  putConversation,
  putNote,
  putSummary,
  removeAnchor,
  removeConversation,
  removeNote,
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
  createMemoryDigest,
  streamChat,
  testConnection,
} from './api.js';
import { renderMarkdown } from './markdown.js';
import { applyIcon } from './icons.js';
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
  fileDateStamp,
  formatDateOnly,
  formatFullTime,
  formatRelativeTime,
  newId,
  nowIso,
  titleFromText,
} from './util.js';

const $ = (selector, root = document) => root.querySelector(selector);

const refs = {
  btnMenu: $('#btn-menu'),
  btnNewChat: $('#btn-new-chat'),
  btnMemory: $('#btn-memory'),
  btnMemoryIcon: $('#btn-memory-icon'),
  memoryBadge: $('#memory-badge'),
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
  btnSend: $('#btn-send'),
  btnStop: $('#btn-stop'),
  dialogConversations: $('#dialog-conversations'),
  btnNewChatSheet: $('#btn-new-chat-sheet'),
  convList: $('#conv-list'),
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
  memoryAnchorList: $('#memory-anchor-list'),
  memoryNoteList: $('#memory-note-list'),
  memorySummaryList: $('#memory-summary-list'),
  memoryAnchorCount: $('#memory-anchor-count'),
  memoryNoteCount: $('#memory-note-count'),
  memorySummaryCount: $('#memory-summary-count'),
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
  toast: $('#toast'),
};

const state = {
  settings: loadSettings(),
  conversations: [],
  anchors: [],
  notes: [],
  summaries: [],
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
};

let toastTimer = null;
let dataStatusTimer = null;
let memoryDocSaveTimer = null;
let confirmResolver = null;
let renameResolver = null;
let editTextResolver = null;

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
  avatar.src = './icons/avatar.png';
  avatar.alt = '';
  avatar.width = 28;
  avatar.height = 28;
  avatar.draggable = false;
  return avatar;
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
    if (isLast) {
      actions.append(createTextButton('重说', () => retryLast()));
    }
    body.append(actions);
    row.append(avatar, body);
  } else {
    const body = document.createElement('div');
    body.className = 'msg-body';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = message.content;
    body.append(bubble);
    if (anchored) {
      const note = document.createElement('div');
      note.className = 'msg-note';
      note.textContent = '已钉成锚';
      body.append(note);
    } else {
      const actions = document.createElement('div');
      actions.className = 'msg-actions';
      actions.append(createTextButton('钉住', () => pinMessage(message)));
      body.append(actions);
    }
    row.append(body);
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
  const streaming = Boolean(state.streaming);
  refs.btnSend.hidden = streaming;
  refs.btnStop.hidden = !streaming;
  refs.btnSend.disabled = streaming || state.offline || !hasText;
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
  state.current = createEmptyConversation();
  state.currentPersisted = false;
  state.stickToBottom = true;
  setActiveConversationId(null);
  if (render) {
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
  state.current = conversation;
  state.currentPersisted = true;
  state.stickToBottom = true;
  setActiveConversationId(conversation.id);
  if (closeDialog && refs.dialogConversations.open) refs.dialogConversations.close();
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
  updateHeader();
  if (state.current && state.current.messages.length === 0) {
    renderChat();
  } else {
    updateComposer();
  }
  if (state.installPrompt) renderInstallSection();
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

function openConversations() {
  if (state.streaming) return;
  setListStatus('');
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
      ? clampText(plainPreview(last.content), 64)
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
    text: message.content,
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
  if (state.streaming) return;
  if (state.offline) {
    showToast('现在没网，等联网再发');
    return;
  }
  const text = refs.input.value.trim();
  if (!text) return;
  if (!state.settings.apiKey.trim()) {
    openSettings({ focusKey: true });
    return;
  }
  if (!state.current) {
    state.current = createEmptyConversation();
    state.currentPersisted = false;
  }
  const conversation = state.current;
  const userMessage = {
    id: newId(),
    role: 'user',
    content: text,
    createdAt: nowIso(),
  };
  conversation.messages.push(userMessage);
  const wasPersisted = state.currentPersisted;
  if (!wasPersisted) {
    conversation.title = titleFromText(text);
    conversation.createdAt = conversation.createdAt || nowIso();
    setActiveConversationFor(conversation);
  } else if (!conversation.title || conversation.title === '新对话') {
    conversation.title = titleFromText(text);
  }
  conversation.updatedAt = nowIso();
  sortConversations();
  state.error = null;
  refs.input.value = '';
  resetInputHeight();
  autoGrowInput();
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
  const modelUsed = state.settings.model;
  const unsummarizedMessages = getUnsummarizedMessages(conversation);
  const recentMessages = selectRecentMessages(unsummarizedMessages);
  const excludedMessageIds = new Set(recentMessages.map((message) => message.id));
  const memoryText = buildMemoryContext({
    currentConversation: conversation,
    settings: state.settings,
    conversations: state.conversations,
    anchors: state.anchors,
    notes: state.notes,
    summaries: state.summaries,
    excludedMessageIds,
  });
  const promptMessages = buildPromptMessages(conversation, state.settings, {
    memoryText,
    messages: recentMessages,
  });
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
          state.streaming.bubble.textContent = state.streaming.content;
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
    const assistant = {
      id: newId(),
      role: 'assistant',
      content: result.content,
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
    state.streaming = null;
    state.error = null;
    await persistConversation(conversation);
    const stick = state.stickToBottom;
    renderChat();
    if (stick) requestAnimationFrame(() => scrollToBottom(true));
    updateComposer();
    window.setTimeout(() => maybeAutoSummarize(conversation.id), 0);
  } catch (error) {
    const partial = state.streaming ? state.streaming.content : '';
    const partialReasoning = state.streaming ? state.streaming.reasoning : '';
    const aborted = (error && error.name === 'AbortError') || controller.signal.aborted;
    state.streaming = null;
    if (aborted) {
      if (partial.trim()) {
        conversation.messages.push({
          id: newId(),
          role: 'assistant',
          content: partial,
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
      if (partial.trim()) {
        conversation.messages.push({
          id: newId(),
          role: 'assistant',
          content: partial,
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
    const backup = createBackup(state.conversations, state.settings, {
      anchors: state.anchors,
      notes: state.notes,
      summaries: state.summaries,
    });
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
      `导出好了：${state.conversations.length} 段对话，${state.anchors.length} 个锚，${state.notes.length} 条记忆，${state.summaries.length} 条小结。`,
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
    }\nAPI key 会保留现在的，不会被文件覆盖。\n\n要继续吗？`,
    okText: '导入',
  });
  if (!ok) return;
  try {
    await replaceAllData({
      conversations: parsed.conversations,
      replaceMemory: parsed.hasMemoryData,
      memory: parsed.memory,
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
  state.memoryGeneration += 1;
  sortConversations();
  state.settings = {
    ...state.settings,
    ...parsed.settings,
    apiKey: state.settings.apiKey,
  };
  saveSettings(state.settings);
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
  refs.btnSettings.addEventListener('click', () => openSettings());
  refs.btnOpenMemory.addEventListener('click', openMemoryFromSettings);
  refs.btnSend.addEventListener('click', sendMessage);
  refs.btnStop.addEventListener('click', stopGeneration);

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
    // Nothing to flush here; kept for symmetry and future use.
  });
  refs.dialogSettings.addEventListener('close', handleSettingsClosed);
  refs.dialogMemory.addEventListener('close', flushMemoryDocSave);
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
    refs.dialogActions,
    refs.dialogRename,
    refs.dialogConfirm,
    refs.dialogEditText,
    refs.dialogSource,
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
  applyIcon(refs.btnSettings, 'settings');
  applyIcon(refs.btnSend, 'send');
  applyIcon(refs.btnStop, 'stop');
  applyIcon(refs.btnToggleKey, 'eye');
}

async function init() {
  setStaticIcons();
  populateModelSelect();
  populateThinkingSelect();
  bindEvents();
  refs.input.maxLength = 12000;
  refs.memoryDocInput.maxLength = MEMORY_DOC_MAX_CHARS;
  refs.settingsFoot.textContent = `${APP_NAME} v${APP_VERSION} · 记录只在这台设备 · 由 DeepSeek 提供模型`;
  updateOnlineState();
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
  if (loadFailed) showToast('读不出旧记录，试试刷新或换 Chrome 打开');
  if (memoryLoadFailed) showToast('记忆读不出来，刷新再试试');
}

init().catch((error) => {
  console.error('Init failed', error);
  showToast('启动时出了点问题，刷新试试');
});
