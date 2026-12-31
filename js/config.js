export const APP_NAME = '小窝';
export const APP_VERSION = '0.10.0';

export const DEFAULT_MODEL = 'deepseek-flash';
export const AI_DISPLAY_FALLBACK = 'DeepSeek';
export const MEMORY_MODEL = 'deepseek-flash';
export const MODELS = [
  { id: 'deepseek-flash', label: 'DeepSeek Flash · 日常聊天，支持图片和文件' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro · 更聪明，目前只接文字' },
];

// DeepSeek defaults to thinking on and effort "high". "default" leaves the
// choice to the provider; "default" is not the same as "off".
export const THINKING_LEVELS = [
  { id: 'default', label: '默认（交给模型）' },
  { id: 'off', label: '无（关闭思考）' },
  { id: 'low', label: '低' },
  { id: 'high', label: '高（最深）' },
];
export const DEFAULT_THINKING_LEVEL = 'default';

export const MAX_AI_NAME_CHARS = 40;
export const MAX_PERSONA_CHARS = 4000;

export const API_BASE = 'https://api.deepseek.com';
export const API_CHAT_URL = `${API_BASE}/chat/completions`;
export const API_MODELS_URL = `${API_BASE}/models`;
export const API_FILES_URL = `${API_BASE}/files`;

// Recent raw messages sent with a chat request. Older unsummarized messages are
// turned into chapter summaries; originals are never deleted.
export const HISTORY_CHAR_BUDGET = 32000;
export const AUTO_SUMMARY_TRIGGER_CHARS = 28000;
export const AUTO_SUMMARY_KEEP_CHARS = 16000;
export const AUTO_SUMMARY_MAX_CHUNK_CHARS = 30000;

export const MEMORY_DOC_MAX_CHARS = 20000;
export const MEMORY_ANCHORS_CHAR_BUDGET = 6000;
export const MEMORY_NOTES_CHAR_BUDGET = 2500;
export const MEMORY_SUMMARIES_CHAR_BUDGET = 4000;
export const MEMORY_RETRIEVAL_CHAR_BUDGET = 3000;
export const MEMORY_RETRIEVAL_MAX_ITEMS = 5;
export const MEMORY_DIGEST_MAX_FACTS = 4;
export const MAX_INPUT_CHARS = 12000;

// Attachments are sent as DeepSeek content blocks. Images are compressed in
// the browser; documents are uploaded once with the Files API and referenced
// by file_id. Older attachment blocks are dropped after a few user turns to
// keep the request bounded.
export const ATTACHMENT_MAX_PENDING = 6;
export const ATTACHMENT_IMAGE_MAX_EDGE = 2048;
export const ATTACHMENT_IMAGE_QUALITY = 0.86;
export const ATTACHMENT_IMAGE_DATA_URL_MAX_BYTES = 2500000;
export const ATTACHMENT_PROMPT_USER_TURNS = 4;
export const ATTACHMENT_PROMPT_MAX_IMAGES = 12;
export const ATTACHMENT_PROMPT_MAX_FILES = 8;

// A latest moment is offered to the next chat turn only while it is this
// fresh; it is also marked after one successful delivery.
export const MOMENT_FRESH_MS = 24 * 60 * 60 * 1000;

export const SETTINGS_KEY = 'xiaowo:settings:v1';
export const ACTIVE_CONVERSATION_KEY = 'xiaowo:activeConversation';
export const LAST_EXPORT_KEY = 'xiaowo:lastExportAt';

export const APP_ID = 'xiaowo';
export const SETTINGS_VERSION = 2;

export const DEFAULT_THEME = {
  accentColor: '#b16b64',
  userBubbleColor: '#f0dbd5',
  aiBubbleColor: '#fffcf8',
  appBackgroundColor: '#f7f1ea',
  phoneBackgroundColor: '#703d4e',
};

export const AVATAR_IMAGE_MAX_CHARS = 300000;
export const CHAT_BACKGROUND_MAX_CHARS = 1500000;
export const BACKUP_VERSION = 3;
export const MAX_IMPORT_BYTES = 80 * 1024 * 1024;
