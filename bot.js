const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
require('dotenv').config();
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, 'config.json');
const STATE_PATH = path.join(__dirname, 'reply-state.json');
const MEMORY_PATH = path.join(__dirname, 'chat-memory.json');

function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    console.error('读取 config.json 失败，请检查格式:', e.message);
    process.exit(1);
  }
}

function loadReplyState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const raw = fs.readFileSync(STATE_PATH, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('读取回复记录失败，将重新开始:', e.message);
  }
  return {};
}

function saveReplyState(state) {
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch (e) {
    console.error('保存回复记录失败:', e.message);
  }
}

let config = loadConfig();
const replyIntervalMs = (Number.isFinite(config.replyIntervalHours) ? config.replyIntervalHours : 0) * 60 * 60 * 1000;
let replyState = loadReplyState();

function getAiConfig() {
  const ai = (config && config.ai && typeof config.ai === 'object') ? config.ai : {};
  return {
    enabled: ai.enabled === true,
    mode: ai.mode === 'auto' ? 'auto' : 'draft',
    model: ai.model || 'gpt-4o-mini',
    temperature: Number.isFinite(ai.temperature) ? ai.temperature : 0.4,
    maxOutputTokens: Number.isFinite(ai.maxOutputTokens) ? ai.maxOutputTokens : 220,
    replyToGroups: ai.replyToGroups === true,
    memory: {
      enabled: !!(ai.memory && ai.memory.enabled),
      maxMessagesPerChat: Number.isFinite(ai.memory && ai.memory.maxMessagesPerChat) ? ai.memory.maxMessagesPerChat : 12
    },
    autoAllowListChatIds: Array.isArray(ai.autoAllowListChatIds) ? ai.autoAllowListChatIds : [],
    ownerChatId: typeof ai.ownerChatId === 'string' ? ai.ownerChatId.trim() : '',
    systemPrompt:
      (typeof ai.systemPrompt === 'string' && ai.systemPrompt.trim())
        ? ai.systemPrompt.trim()
        : '你是公司人事（HR）助理，通过 WhatsApp 回复消息。语气专业、严肃但带点温暖。尽量用对方来信语言回复。'
  };
}

const aiCfg = getAiConfig();
let openaiClient = null;
let openaiKeyWarned = false;

function getOpenAIClient() {
  if (!aiCfg.enabled) return null;
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    if (!openaiKeyWarned) {
      openaiKeyWarned = true;
      console.error('缺少 OPENAI_API_KEY。请在项目根目录创建 .env 并写入：OPENAI_API_KEY=你的key，然后重启 npm start。');
    }
    return null;
  }
  if (!openaiClient) {
    try {
      openaiClient = new OpenAI({ apiKey: key });
    } catch (e) {
      console.error('OpenAI 初始化失败:', e && e.message ? e.message : e);
      return null;
    }
  }
  return openaiClient;
}

function loadMemory() {
  try {
    if (fs.existsSync(MEMORY_PATH)) {
      const raw = fs.readFileSync(MEMORY_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    }
  } catch (e) {
    console.warn('读取 chat-memory.json 失败，将忽略历史上下文:', e.message);
  }
  return {};
}

function saveMemory(mem) {
  try {
    fs.writeFileSync(MEMORY_PATH, JSON.stringify(mem, null, 2), 'utf8');
  } catch (e) {
    console.warn('保存 chat-memory.json 失败:', e.message);
  }
}

let memoryStore = loadMemory();

function getChatHistory(chatId) {
  const arr = memoryStore[chatId];
  if (!Array.isArray(arr)) return [];
  return arr.filter((x) => x && typeof x === 'object' && (x.role === 'user' || x.role === 'assistant') && typeof x.content === 'string');
}

function pushChatHistory(chatId, item) {
  if (!aiCfg.memory.enabled) return;
  if (!memoryStore[chatId] || !Array.isArray(memoryStore[chatId])) memoryStore[chatId] = [];
  memoryStore[chatId].push(item);
  const max = aiCfg.memory.maxMessagesPerChat;
  if (Number.isFinite(max) && max > 0 && memoryStore[chatId].length > max) {
    memoryStore[chatId] = memoryStore[chatId].slice(-max);
  }
  saveMemory(memoryStore);
}

function getDateYMDInTimeZone(date, timeZone) {
  try {
    const dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    // en-CA -> YYYY-MM-DD
    return dtf.format(date);
  } catch {
    // fallback: local timezone
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function isWithinActiveWindow(now = new Date()) {
  const start = (config.activeFrom || '').trim();
  const end = (config.activeTo || '').trim();
  if (!start && !end) return true;

  const tz = (config.timeZone || 'Asia/Shanghai').trim();
  const today = getDateYMDInTimeZone(now, tz);

  if (start && today < start) return false;
  if (end && today > end) return false;
  return true;
}

function canReplyNow(chatId) {
  // replyIntervalHours <= 0 表示不限制回复次数
  if (!replyIntervalMs || replyIntervalMs <= 0) return true;
  const last = replyState[chatId];
  if (!last) return true;
  const elapsed = Date.now() - last;
  return elapsed >= replyIntervalMs;
}

function markReplied(chatId) {
  if (!replyIntervalMs || replyIntervalMs <= 0) return;
  replyState[chatId] = Date.now();
  saveReplyState(replyState);
}

async function generateAiReply({ chatId, incomingText }) {
  const openai = getOpenAIClient();
  if (!openai) return null;

  const history = getChatHistory(chatId);
  const messages = [
    { role: 'system', content: aiCfg.systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: incomingText }
  ];

  const resp = await openai.chat.completions.create({
    model: aiCfg.model,
    temperature: aiCfg.temperature,
    max_tokens: aiCfg.maxOutputTokens,
    messages
  });

  const text = resp && resp.choices && resp.choices[0] && resp.choices[0].message && resp.choices[0].message.content;
  const reply = (text || '').trim();
  return reply || null;
}

function getChromePath() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const paths = [
    localAppData ? path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

const chromePath = getChromePath();
if (!chromePath) {
  console.error('未检测到 Chrome 或 Edge 浏览器。请安装 Google Chrome 或 Microsoft Edge 后再运行。');
  console.error('下载 Chrome: https://www.google.com/chrome/');
  process.exit(1);
}
const client = new Client({
  authStrategy: new LocalAuth({
    clientId: 'whatsapp-auto-reply',
    dataPath: path.join(__dirname, '.wwebjs_auth')
  }),
  puppeteer: {
    headless: true,
    ...(chromePath && { executablePath: chromePath }),
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

client.on('qr', (qr) => {
  console.log('请用手机 WhatsApp 扫描下方二维码登录：\n');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('WhatsApp 已连接，自动回复已开启。');
  if (aiCfg.enabled) {
    console.log('AI 模式:', aiCfg.mode, 'model:', aiCfg.model, 'replyToGroups:', aiCfg.replyToGroups);
    if (aiCfg.mode === 'auto' && aiCfg.autoAllowListChatIds.length > 0) {
      console.log('AUTO 允许名单 chatId 数量:', aiCfg.autoAllowListChatIds.length);
    }
    if (aiCfg.memory.enabled) {
      console.log('上下文记忆: 开启, 每会话最多', aiCfg.memory.maxMessagesPerChat, '条');
    } else {
      console.log('上下文记忆: 关闭');
    }
  } else {
    console.log('AI 未启用（config.json 的 ai.enabled=false）。');
  }
  if (config.activeFrom || config.activeTo) {
    console.log('生效日期范围:', config.activeFrom || '(不限)', '~', config.activeTo || '(不限)', '时区:', config.timeZone || 'Asia/Shanghai');
  }
});

client.on('authenticated', () => {
  console.log('已通过认证。');
});

client.on('auth_failure', (msg) => {
  console.error('认证失败:', msg);
});

client.on('message', async (msg) => {
  try {
    if (msg.fromMe) return;

    if (!isWithinActiveWindow()) return;

    const chatId = msg.from;
    const body = msg.body;
    const chat = await msg.getChat();
    if (chat && chat.isGroup && !aiCfg.replyToGroups) return;

    if (!aiCfg.enabled) return;

    console.log('[收到]', chatId, chat && chat.isGroup ? '(group)' : '(dm)', String(body || '').slice(0, 120));

    pushChatHistory(chatId, { role: 'user', content: String(body || '') });

    const draft = await generateAiReply({ chatId, incomingText: String(body || '') });
    if (!draft) return;

    const shouldAuto =
      aiCfg.mode === 'auto' &&
      (aiCfg.autoAllowListChatIds.length === 0 || aiCfg.autoAllowListChatIds.includes(chatId));

    if (!shouldAuto) {
      console.log('\n[DRAFT]', chatId, '\n' + draft + '\n');
      if (aiCfg.ownerChatId) {
        await client.sendMessage(aiCfg.ownerChatId, `【DRAFT】from ${chatId}\n用户：${String(body || '').slice(0, 500)}\n\n建议回复：\n${draft}`);
      }
      return;
    }

    if (!canReplyNow(chatId)) return;

    await msg.reply(draft);
    pushChatHistory(chatId, { role: 'assistant', content: draft });
    markReplied(chatId);
    console.log('[已回复]', chatId, 'AI 自动回复已发送。');
  } catch (e) {
    console.error('处理消息时出错:', e.message);
  }
});

client.initialize().catch((e) => {
  const msg = (e && e.message) ? e.message : String(e);
  if (msg.includes('The browser is already running')) {
    console.error('初始化失败：检测到上一次启动的浏览器仍在占用会话目录。');
    console.error('解决办法（任选其一）：');
    console.error('1) 关闭所有 Chrome/Edge 窗口后重试 npm start');
    console.error('2) 在任务管理器结束所有 chrome.exe / msedge.exe 后重试');
    console.error('3) 重启电脑后重试');
    console.error('会话目录：', path.join(__dirname, '.wwebjs_auth', 'session-whatsapp-auto-reply'));
    process.exit(1);
  }

  console.error('初始化失败:', e);
  process.exit(1);
});
