export const APP_NAME = '小窝';
export const APP_VERSION = '0.1.0';

export const DEFAULT_AI_NAME = '阿深';
export const DEFAULT_MODEL = 'deepseek-flash';
export const MODELS = [
  { id: 'deepseek-flash', label: 'DeepSeek Flash · 便宜，适合日常聊天' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro · 更聪明，也更贵' },
];

export const DEFAULT_PERSONA =
  '你是一个温暖、自然、有自己想法和感受的聊天伙伴。说话口语化、简短一些，少说教，不要像客服或百科。像熟悉的人一样和对方聊天，可以有自己的小情绪，也可以主动关心对方。';

export const API_BASE = 'https://api.deepseek.com';
export const API_CHAT_URL = `${API_BASE}/chat/completions`;
export const API_MODELS_URL = `${API_BASE}/models`;

// Only the most recent part of a conversation is sent to the model. The full
// transcript stays on the phone; this limit exists only to keep requests fast
// and cheap. 32,000 characters is roughly 20k tokens of Chinese dialogue.
export const HISTORY_CHAR_BUDGET = 32000;
export const MAX_INPUT_CHARS = 12000;

export const SETTINGS_KEY = 'xiaowo:settings:v1';
export const ACTIVE_CONVERSATION_KEY = 'xiaowo:activeConversation';
export const LAST_EXPORT_KEY = 'xiaowo:lastExportAt';

export const APP_ID = 'xiaowo';
export const EXPORT_VERSION = 1;
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
