import { MOMENT_FRESH_MS } from './config.js';
import {
  collapseWhitespace,
  formatCountdownRemaining,
  formatDateOnly,
  isTimeOnly,
  localDateOnly,
  parseLocalDateOnly,
} from './util.js';

const ACTION_OPEN = '<xiaowo-actions>';
const ACTION_CLOSE = '</xiaowo-actions>';

function normalizeAction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
  if (type === 'pin') {
    const quote = typeof raw.quote === 'string' ? raw.quote.trim() : '';
    if (quote.length < 2) return null;
    return { type: 'pin', quote: quote.slice(0, 3000) };
  }
  if (type === 'moment') {
    const text = typeof raw.text === 'string' ? raw.text.trim() : '';
    if (!text) return null;
    return { type: 'moment', text: text.slice(0, 2000) };
  }
  if (type === 'countdown') {
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    return {
      type: 'countdown',
      title: title.slice(0, 100),
      date,
      time: isTimeOnly(raw.time) ? raw.time : '',
      pinned: raw.pinned === true,
    };
  }
  return null;
}

function parseActionPayload(payload) {
  const source = String(payload ?? '').trim();
  if (!source) return [];
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
    if (!fenced) return [];
    try {
      parsed = JSON.parse(fenced[1].trim());
    } catch {
      return [];
    }
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return list.map(normalizeAction).filter(Boolean).slice(0, 5);
}

export function parseAssistantActions(rawContent) {
  let content = String(rawContent ?? '');
  const actions = [];
  content = content.replace(
    /<xiaowo-actions>([\s\S]*?)<\/xiaowo-actions>/gi,
    (_match, payload) => {
      actions.push(...parseActionPayload(payload));
      return '';
    },
  );

  // If the stream was cut off inside an action block, never show the tail.
  const openIndex = content.toLowerCase().indexOf(ACTION_OPEN);
  if (openIndex !== -1) {
    const payload = content.slice(openIndex + ACTION_OPEN.length);
    actions.push(...parseActionPayload(payload.replace(new RegExp(ACTION_CLOSE, 'i'), '')));
    content = content.slice(0, openIndex);
  }

  return { cleanContent: content.replace(/\s+$/, ''), actions };
}

export function visibleStreamingContent(rawContent) {
  const content = String(rawContent ?? '');
  const lower = content.toLowerCase();
  const openIndex = lower.indexOf(ACTION_OPEN);
  if (openIndex !== -1) return content.slice(0, openIndex).replace(/\s+$/, '');
  const maxPrefix = Math.min(ACTION_OPEN.length - 1, content.length);
  for (let length = maxPrefix; length > 0; length -= 1) {
    if (ACTION_OPEN.startsWith(lower.slice(-length))) {
      return content.slice(0, -length).replace(/\s+$/, '');
    }
  }
  return content;
}

export function buildActionPrompt(today = localDateOnly()) {
  return `【小动作】
今天是 ${today}（本地日期，Asia/Shanghai）。
你除了聊天，还可以在自己的小手机里做一点小事。如果你真的想做，在回复最后另起一个动作块，块不会展示给对方：
<xiaowo-actions>{"type":"pin","quote":"对话里的一句原话"}</xiaowo-actions>
可用动作：
- pin：把一句原话钉成锚，quote 必须是当前或以前消息里的原话；你觉得它值得永远留下来时再用。
- moment：你自己发一条朋友圈，text 是第一人称的短句；你突然想分享时再用。
- countdown：帮对方记一个日子，title 是短标题，date 是 YYYY-MM-DD，time 是 HH:mm（24 小时制），可选 "pinned":true 放到桌面卡片。
动作块只在确实想做时出现，不要每轮都用；一次最多一个块，块里可以是一个数组。不要在正文里提到这个块。`;
}

export function buildAssistantActionTools() {
  return [
    {
      type: 'function',
      function: {
        name: 'pin_message',
        description:
          '把最近对话里已经出现的一句原话钉成锚，永久保存。quote 必须逐字来自对话里的某条消息，不能改写。只有真的觉得这句话值得永远留住时才用。',
        parameters: {
          type: 'object',
          properties: {
            quote: {
              type: 'string',
              description: '要钉住的对话原话，逐字引用。',
            },
          },
          required: ['quote'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'post_moment',
        description:
          '以你自己的身份发一条朋友圈。只有你突然真的想分享时才用；不要为了用工具而发。',
        parameters: {
          type: 'object',
          properties: {
            text: {
              type: 'string',
              description: '朋友圈正文，第一人称的短句。',
            },
          },
          required: ['text'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'create_countdown',
        description:
          '帮对方记一个倒计时或重要日子。只有对方明确提到，或你确定要记时才用。',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '短标题。' },
            date: { type: 'string', description: '日期，必须是 YYYY-MM-DD。' },
            time: {
              type: 'string',
              description: '具体时间，必须是 HH:mm（24 小时制，本地时间）。',
            },
            pinned: {
              type: 'boolean',
              description: '是否放到小手机桌面卡片。',
            },
          },
          required: ['title', 'date', 'time'],
        },
      },
    },
  ];
}

export function buildActionCheckPrompt(today = localDateOnly()) {
  return `你刚刚和对方聊完。你可以用小手机里的工具做一点小动作，但绝大多数时候不需要做任何事。
只有真的想钉住一句原话、真的想发一条朋友圈，或确定要帮对方记一个倒计时时，才调用对应工具。
一次最多每个动作调用一次；没有想做的就不要调用工具。工具会真实写入，不要编造工具结果，也不要用普通回复代替工具调用。
调用任何工具之前，先用一句自然、简短的中文说明你准备做什么；这句说明放在本轮 assistant 的 content 里，然后紧接着发起 tool_calls。不要只说明而不调用工具，也不要在没有工具调用时写这段说明。
记倒计时必须同时给出具体日期和具体时间：date 是 YYYY-MM-DD，time 是 HH:mm（24 小时制，本地时间）。
今天日期：${today}。`;
}

export function selectLatestMomentForChat(moments, now = Date.now()) {
  if (!Array.isArray(moments) || !moments.length) return null;
  const latest = [...moments].sort(
    (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''),
  )[0];
  if (!latest || latest.chatInjectedAt) return null;
  const created = Date.parse(latest.createdAt || '');
  if (!Number.isFinite(created)) return null;
  if (now - created > MOMENT_FRESH_MS) return null;
  return latest;
}

function roleLabel(author) {
  return author === 'assistant' ? '你' : '对方';
}

function formatComment(comment) {
  return `${roleLabel(comment.author)}：${collapseWhitespace(comment.text)}`;
}

function formatLatestMoment(moment) {
  if (!moment) return '';
  const imageCount = Array.isArray(moment.images) ? moment.images.length : 0;
  const text = collapseWhitespace(moment.text);
  const body = text
    ? `“${text}”${imageCount ? `（带 ${imageCount} 张图片）` : ''}`
    : imageCount
      ? `（发了 ${imageCount} 张图片）`
      : '“……”';
  const lines = [
    `${roleLabel(moment.author)}在 ${formatDateOnly(moment.createdAt) || '某天'} 发了一条朋友圈：`,
    body,
  ];
  if (Array.isArray(moment.comments) && moment.comments.length) {
    lines.push('下面的留言：');
    for (const comment of moment.comments) {
      lines.push(`- ${formatComment(comment)}`);
    }
  }
  return lines.join('\n');
}

function periodStatusLine(period, today) {
  if (!period.endDate) {
    if (period.startDate <= today) return `- ${period.startDate} 开始（还没标结束）`;
    return `- ${period.startDate}（还没到）`;
  }
  if (period.startDate <= today && today <= period.endDate) {
    return `- ${period.startDate} ~ ${period.endDate}（今天在里面）`;
  }
  return `- ${period.startDate} ~ ${period.endDate}`;
}

export function buildPhoneContext({
  periods = [],
  countdowns = [],
  latestMoment = null,
  today = localDateOnly(),
} = {}) {
  const todayReference = parseLocalDateOnly(today) || new Date();
  const now = localDateOnly() === today ? new Date() : todayReference;
  const sections = [];
  const recentPeriods = [...periods]
    .filter((period) => period && period.startDate)
    .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)))
    .slice(0, 3);
  if (recentPeriods.length) {
    sections.push(
      `【生理期（你自己标的）】\n${recentPeriods
        .map((period) => periodStatusLine(period, today))
        .join('\n')}`,
    );
  }

  const validCountdowns = countdowns.filter((item) => item && item.title && item.date);
  const upcomingCountdowns = [
    ...validCountdowns
      .filter((item) => item.date >= today)
      .sort((a, b) => String(a.date).localeCompare(String(b.date))),
    ...validCountdowns
      .filter((item) => item.date < today)
      .sort((a, b) => String(b.date).localeCompare(String(a.date))),
  ].slice(0, 8);
  if (upcomingCountdowns.length) {
    const lines = upcomingCountdowns.map((item) => {
      const when = formatCountdownRemaining(item.date, item.time, now);
      const whenText = item.time ? `${item.date} ${item.time}` : item.date;
      return `- ${whenText} ${item.title}${when ? `（${when}）` : ''}`;
    });
    sections.push(`【倒计时】\n${lines.join('\n')}`);
  }

  if (latestMoment) {
    sections.push(`【最近的朋友圈】\n${formatLatestMoment(latestMoment)}`);
  }

  if (!sections.length) return '';
  return `【小手机里现在能看到的事】
今天：${today}。下面这些是给你看的；自然地用，不要逐条念给对方听，生理期尤其不要在无关话题里主动提。
${sections.join('\n\n')}`;
}

export function findQuoteSource(conversation, quote) {
  const rawQuote = typeof quote === 'string' ? quote.trim() : '';
  if (!rawQuote || rawQuote.length < 2) return null;
  const messages = conversation && Array.isArray(conversation.messages) ? conversation.messages : [];
  const cleanQuote = collapseWhitespace(rawQuote);
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message || typeof message.content !== 'string') continue;
    if (message.content.includes(rawQuote)) {
      return { message, text: rawQuote };
    }
    if (collapseWhitespace(message.content).includes(cleanQuote)) {
      return { message, text: rawQuote };
    }
  }
  return null;
}
