export const APP_NAME = '小窝';
export const APP_VERSION = '0.3.0';

export const DEFAULT_MODEL = 'deepseek-flash';
export const AI_DISPLAY_FALLBACK = 'DeepSeek';
export const MEMORY_MODEL = 'deepseek-flash';
export const MODELS = [
  { id: 'deepseek-flash', label: 'DeepSeek Flash · 便宜，适合日常聊天' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro · 更聪明，也更贵' },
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

// A latest moment is offered to the next chat turn only while it is this
// fresh; it is also marked after one successful delivery.
export const MOMENT_FRESH_MS = 24 * 60 * 60 * 1000;

export const SETTINGS_KEY = 'xiaowo:settings:v1';
export const ACTIVE_CONVERSATION_KEY = 'xiaowo:activeConversation';
export const LAST_EXPORT_KEY = 'xiaowo:lastExportAt';

export const APP_ID = 'xiaowo';
export const SETTINGS_VERSION = 2;
export const BACKUP_VERSION = 3;
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
