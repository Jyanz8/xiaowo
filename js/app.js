import { APP_NAME, APP_VERSION, MAX_IMPORT_BYTES, MODELS } from './config.js';
import {
  createBackup,
  getAllConversations,
  getActiveConversationId,
  getLastExportAt,
  loadSettings,
  parseBackup,
  putConversation,
  removeConversation,
  replaceAllConversations,
  requestPersistentStorage,
  saveSettings,
  setActiveConversationId,
  setLastExportAt,
} from './storage.js';
import { ApiError, buildPromptMessages, streamChat, testConnection } from './api.js';
import { renderMarkdown } from './markdown.js';
import { applyIcon } from './icons.js';
import {
  clampText,
  collapseWhitespace,
  displayName,
  fileDateStamp,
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
  inputName: $('#input-name'),
  inputPersona: $('#input-persona'),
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
  toast: $('#toast'),
};

const state = {
  settings: loadSettings(),
  conversations: [],
  current: null,
  currentPersisted: false,
  streaming: null,
  error: null,
  offline: !navigator.onLine,
  installPrompt: null,
  lastExportAt: getLastExportAt(),
  stickToBottom: true,
};

let toastTimer = null;
let dataStatusTimer = null;
let confirmResolver = null;
let renameResolver = null;

function sortConversations() {
  state.conversations.sort((a, b) => {
    const ta = Date.parse(a.updatedAt) || 0;
    const tb = Date.parse(b.updatedAt) || 0;
    return tb - ta;
  });
}

function createEmptyConversation() {
  return { id: newId(), title: '新对话', createdAt: nowIso(), updatedAt: nowIso(), messages: [] };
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
  refs.headerTitle.textContent = title;
  refs.headerSub.textContent = name;
  const hasMessages = Boolean(state.current && state.current.messages.length);
  document.title = hasMessages ? `${title} · ${APP_NAME}` : APP_NAME;
  refs.input.placeholder = `和${name}说点什么…`;
}

function renderEmptyState() {
  const hasKey = Boolean(state.settings.apiKey.trim());
  const name = displayName(state.settings.aiName);
  refs.emptyTitle.textContent = hasKey ? `和${name}说点什么` : '先把钥匙放进来';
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

function buildMessageElement(message, { isLast = false } = {}) {
  const row = document.createElement('div');
  row.className = `msg ${message.role === 'assistant' ? 'assistant' : 'user'}`;

  if (message.role === 'assistant') {
    const avatar = createAssistantAvatar();
    const body = document.createElement('div');
    body.className = 'msg-body';
    const bubble = document.createElement('div');
    bubble.className = 'bubble markdown';
    bubble.innerHTML = renderMarkdown(message.content);
    body.append(bubble);

    const notes = messageNotes(message);
    if (notes.length) {
      const note = document.createElement('div');
      note.className = 'msg-note';
      note.textContent = notes.join(' · ');
      body.append(note);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    actions.append(createTextButton('复制', () => copyText(message.content)));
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
  const bubble = document.createElement('div');
  bubble.className = 'bubble streaming';

  const typing = document.createElement('span');
  typing.className = 'typing';
  typing.setAttribute('role', 'status');
  typing.setAttribute('aria-label', '正在回复');
  typing.innerHTML = '<i></i><i></i><i></i>';
  bubble.append(typing);

  body.append(bubble);
  row.append(avatar, body);
  refs.messages.append(row);
  return { row, bubble };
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

  messages.forEach((message, index) => {
    refs.messages.append(
      buildMessageElement(message, {
        isLast: index === messages.length - 1 && !state.streaming,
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
  state.settings.aiName = refs.inputName.value;
  state.settings.persona = refs.inputPersona.value;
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
  refs.inputName.value = state.settings.aiName || '';
  refs.inputPersona.value = state.settings.persona || '';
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
    message: `「${conversation.title || '新对话'}」里的消息会一起删掉，找不回来。`,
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
  const promptMessages = buildPromptMessages(conversation, state.settings);
  const controller = new AbortController();
  state.streaming = {
    conversationId: conversation.id,
    controller,
    content: '',
    row: null,
    bubble: null,
  };
  state.stickToBottom = true;
  renderChat();
  const streamingUI = appendStreamingMessage();
  state.streaming.row = streamingUI.row;
  state.streaming.bubble = streamingUI.bubble;
  updateComposer();
  requestAnimationFrame(() => scrollToBottom(true));

  try {
    const result = await streamChat({
      apiKey,
      model: modelUsed,
      messages: promptMessages,
      signal: controller.signal,
      onDelta: (delta) => {
        if (!state.streaming) return;
        state.streaming.content += delta;
        if (state.streaming.bubble) {
          state.streaming.bubble.textContent = state.streaming.content;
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
  } catch (error) {
    const partial = state.streaming ? state.streaming.content : '';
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

function handleExport() {
  if (state.streaming) {
    setDataStatus('等它说完再导出。', 'error');
    return;
  }
  try {
    const backup = createBackup(state.conversations, state.settings);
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
    setDataStatus(`导出好了：${state.conversations.length} 段对话。`, 'success');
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
    message: `会用文件里的 ${parsed.conversations.length} 段对话，替换手机里现在的 ${state.conversations.length} 段对话。\nAPI key 会保留现在的，不会被文件覆盖。\n\n要继续吗？`,
    okText: '导入',
  });
  if (!ok) return;
  try {
    await replaceAllConversations(parsed.conversations);
  } catch (error) {
    console.error('Import failed', error);
    setDataStatus('导入没成功，手机里原来的对话没有动。', 'error');
    return;
  }
  state.conversations = parsed.conversations;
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
  refs.btnSettings.addEventListener('click', () => openSettings());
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
  refs.inputName.addEventListener('input', saveSettingsFromInputs);
  refs.inputPersona.addEventListener('input', saveSettingsFromInputs);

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
    refs.dialogActions,
    refs.dialogRename,
    refs.dialogConfirm,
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
  applyIcon(refs.btnSettings, 'settings');
  applyIcon(refs.btnSend, 'send');
  applyIcon(refs.btnStop, 'stop');
  applyIcon(refs.btnToggleKey, 'eye');
}

async function init() {
  setStaticIcons();
  populateModelSelect();
  bindEvents();
  refs.input.maxLength = 12000;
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
  sortConversations();
  chooseInitialConversation();
  updateHeader();
  renderChat();
  updateComposer();
  updateOfflineUI();
  renderInstallSection();
  if (state.current && state.current.messages.length) {
    requestAnimationFrame(() => {
      state.stickToBottom = true;
      scrollToBottom(true);
    });
  }
  if (loadFailed) showToast('读不出旧记录，试试刷新或换 Chrome 打开');
}

init().catch((error) => {
  console.error('Init failed', error);
  showToast('启动时出了点问题，刷新试试');
});
