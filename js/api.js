import {
  API_CHAT_URL,
  API_MODELS_URL,
  DEFAULT_AI_NAME,
  DEFAULT_PERSONA,
  HISTORY_CHAR_BUDGET,
} from './config.js';

export class ApiError extends Error {
  constructor(message, { status = 0, kind = 'other', detail = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
    this.detail = detail;
  }
}

function truncateDetail(value, max = 1200) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function makeAbortError() {
  try {
    return new DOMException('Aborted', 'AbortError');
  } catch {
    const error = new Error('Aborted');
    error.name = 'AbortError';
    return error;
  }
}

async function readErrorDetail(response) {
  let raw = '';
  try {
    raw = await response.text();
  } catch {
    // Ignore an unreadable error body.
  }
  let message = '';
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === 'object') {
      if (typeof data.error === 'string') message = data.error;
      else if (data.error && typeof data.error.message === 'string') message = data.error.message;
      else if (typeof data.message === 'string') message = data.message;
    }
  } catch {
    // Not JSON; keep the raw snippet.
  }
  return { message: message || raw, raw };
}

function mapStatusError(status, detail) {
  const detailText = truncateDetail(detail);
  if (status === 400) {
    if (/context|token|length|too long|max_tokens/i.test(detailText)) {
      return new ApiError('这段对话太长了，DeepSeek 收不下。开一个新对话，或者等以后的“记忆”功能再续上。', {
        status,
        kind: 'request',
        detail: detailText,
      });
    }
    return new ApiError('这次请求被拒绝了。稍后重试；一直这样就检查一下设置。', {
      status,
      kind: 'request',
      detail: detailText,
    });
  }
  if (status === 401) {
    return new ApiError('API key 不对，或者已经失效了。去设置里检查一下。', {
      status,
      kind: 'auth',
      detail: detailText,
    });
  }
  if (status === 402) {
    return new ApiError('DeepSeek 的余额不够了，去开放平台充一点再试。', {
      status,
      kind: 'balance',
      detail: detailText,
    });
  }
  if (status === 403) {
    return new ApiError('这个请求被拒绝了。检查一下这个 key 的权限。', {
      status,
      kind: 'forbidden',
      detail: detailText,
    });
  }
  if (status === 404) {
    return new ApiError('接口地址或模型名字不对。', { status, kind: 'not_found', detail: detailText });
  }
  if (status === 422) {
    return new ApiError('请求参数有问题，稍后再试。', { status, kind: 'request', detail: detailText });
  }
  if (status === 429) {
    return new ApiError('请求太频繁了，等几秒再试。', { status, kind: 'rate', detail: detailText });
  }
  if (status >= 500) {
    return new ApiError('DeepSeek 那边暂时出错了，等一会儿再试。', {
      status,
      kind: 'server',
      detail: detailText,
    });
  }
  return new ApiError(`出错了（HTTP ${status}）。`, { status, kind: 'other', detail: detailText });
}

function networkError(error) {
  return new ApiError('连不上 DeepSeek。检查一下网络，或者稍后再试。', {
    kind: 'network',
    detail: truncateDetail(error && error.message ? error.message : String(error)),
  });
}

export function buildPromptMessages(conversation, settings) {
  const name = (settings && settings.aiName ? settings.aiName : '').trim() || DEFAULT_AI_NAME;
  const persona = (settings && settings.persona ? settings.persona : '').trim() || DEFAULT_PERSONA;
  const system = `你的名字是 ${name}。\n${persona}`;

  const history = [];
  let used = 0;
  const messages = Array.isArray(conversation && conversation.messages) ? conversation.messages : [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (!message || (message.role !== 'user' && message.role !== 'assistant')) continue;
    const content = typeof message.content === 'string' ? message.content : '';
    if (!content.trim()) continue;
    const cost = content.length + 12;
    if (history.length > 0 && used + cost > HISTORY_CHAR_BUDGET) break;
    history.push({ role: message.role, content });
    used += cost;
  }
  history.reverse();
  return [{ role: 'system', content: system }, ...history];
}

export async function streamChat({ apiKey, model, messages, signal, onDelta }) {
  if (!apiKey) {
    throw new ApiError('还没有填 API key。', { kind: 'auth' });
  }

  let response;
  try {
    response = await fetch(API_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        stream_options: { include_usage: true },
        thinking: { type: 'disabled' },
      }),
      signal,
    });
  } catch (error) {
    if ((error && error.name === 'AbortError') || (signal && signal.aborted)) throw makeAbortError();
    throw networkError(error);
  }

  if (!response.ok) {
    const detail = await readErrorDetail(response);
    throw mapStatusError(response.status, detail.message || detail.raw);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/event-stream')) {
    let body = '';
    try {
      body = await response.text();
    } catch {
      // ignore
    }
    throw new ApiError('DeepSeek 返回了意料之外的内容。', {
      kind: 'server',
      detail: truncateDetail(body),
    });
  }
  if (!response.body) {
    throw new ApiError('没有收到回复内容。', { kind: 'server' });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  let usage = null;
  let finishReason = null;
  let doneReceived = false;

  function processBlock(block) {
    if (doneReceived) return;
    const dataLines = [];
    for (const rawLine of block.split('\n')) {
      if (rawLine.startsWith('data:')) dataLines.push(rawLine.slice(5).replace(/^ /, ''));
    }
    if (!dataLines.length) return;
    const dataText = dataLines.join('\n').trim();
    if (!dataText) return;
    if (dataText === '[DONE]') {
      doneReceived = true;
      return;
    }
    let payload;
    try {
      payload = JSON.parse(dataText);
    } catch {
      return;
    }
    if (payload && payload.error) {
      const message =
        typeof payload.error === 'string'
          ? payload.error
          : payload.error.message || '回复中途出错了。';
      throw new ApiError('DeepSeek 的回复中途出错了。', {
        kind: 'server',
        detail: truncateDetail(message),
      });
    }
    if (payload && payload.usage) usage = payload.usage;
    const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null;
    if (!choice) return;
    if (choice.delta && typeof choice.delta.content === 'string' && choice.delta.content) {
      content += choice.delta.content;
      if (typeof onDelta === 'function') onDelta(choice.delta.content);
    }
    if (choice.finish_reason) finishReason = choice.finish_reason;
  }

  try {
    while (!doneReceived) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (error) {
        if ((error && error.name === 'AbortError') || (signal && signal.aborted)) {
          throw makeAbortError();
        }
        throw new ApiError('回复中途断了，稍后再试。', {
          kind: 'network',
          detail: truncateDetail(error && error.message ? error.message : String(error)),
        });
      }
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1 && !doneReceived) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        processBlock(block);
        boundary = buffer.indexOf('\n\n');
      }
    }
    if (!doneReceived) {
      buffer += decoder.decode();
      buffer = buffer.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      if (buffer.trim()) processBlock(buffer);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Already closed.
    }
  }

  if (!doneReceived) {
    throw new ApiError('回复中途断了，稍后再试。', {
      kind: 'network',
      detail: 'The stream ended before the [DONE] marker.',
    });
  }
  if (!content.trim()) {
    if (finishReason === 'content_filter') {
      throw new ApiError('这条回复被内容过滤拦住了。', { kind: 'content' });
    }
    if (finishReason === 'insufficient_system_resource') {
      throw new ApiError('DeepSeek 那边资源紧张，等会儿再试。', { kind: 'server' });
    }
    throw new ApiError('这次它没有回复内容，再试一次看看。', { kind: 'empty' });
  }

  return { content, usage, finishReason };
}

export async function testConnection(apiKey) {
  if (!apiKey) throw new ApiError('先填一下 API key。', { kind: 'auth' });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    let response;
    try {
      response = await fetch(API_MODELS_URL, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
      });
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new ApiError('连接超时了。检查一下网络再试。', { kind: 'network' });
      }
      throw networkError(error);
    }
    if (!response.ok) {
      const detail = await readErrorDetail(response);
      throw mapStatusError(response.status, detail.message || detail.raw);
    }
    try {
      const data = await response.json();
      return Array.isArray(data && data.data) ? data.data : [];
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ApiError('连接超时了。检查一下网络再试。', { kind: 'network' });
      }
      return [];
    }
  } finally {
    clearTimeout(timer);
  }
}
