# WhatsApp AI（OpenAI）自动回复

通过 WhatsApp Web + OpenAI 实现“像真人一样”的自动回复（HR 人事风格），支持先 **draft 测试**（只生成不发送），确认效果后再切换到自动发送。

## 功能

- **AI 自动回复**：基于 OpenAI 模型按语境生成回复
- **Draft 测试模式**：默认只在终端输出建议回复，不自动发送
- **可控上线**：切换 `mode=auto` 后才会自动发送，可配置允许名单仅对指定 chatId 自动发送
- **会话持久化**：登录状态与回复时间记录会保存，重启不丢失
- **上下文记忆（可选）**：保存每个会话最近 N 条消息，提高“像真人”的连贯性

## 环境要求

- Node.js 18+
- 可访问 WhatsApp Web 的网络

## 安装

```bash
npm install
```

## 配置

复制示例配置并按需修改：

```bash
copy config.example.json config.json
```

编辑 `config.json`：

| 字段 | 说明 |
|------|------|
| `activeFrom` | 生效开始日期（YYYY-MM-DD），留空表示不限 |
| `activeTo` | 生效结束日期（YYYY-MM-DD），留空表示不限；超过该日期将不再自动回复 |
| `timeZone` | 日期判断用的时区（默认 `Asia/Shanghai`） |
| `ai` | AI 配置（OpenAI） |

### AI 字段说明（`config.json.ai`）

| 字段 | 说明 |
|------|------|
| `enabled` | 是否启用 AI |
| `mode` | `draft`（只生成不发送）或 `auto`（自动发送） |
| `model` | OpenAI 模型名，例如 `gpt-4o-mini` |
| `temperature` | 生成随机度（建议 0.2～0.7） |
| `maxOutputTokens` | 回复最大 token（越大越长） |
| `replyToGroups` | 是否回复群聊（默认 false） |
| `systemPrompt` | 你的人设/语气/边界规则（决定“像不像真人”） |
| `autoAllowListChatIds` | 仅在 `mode=auto` 时生效：允许自动发送的 chatId 列表；空数组表示对所有会话生效 |
| `ownerChatId` | 可选：draft 时把建议回复转发到你的 WhatsApp（填你的 chatId，如 `86xxxxxxxxxxx@c.us`） |
| `memory.enabled` | 是否启用上下文记忆（写入 `chat-memory.json`） |
| `memory.maxMessagesPerChat` | 每个会话保留最近多少条消息 |

示例：

```json
{
  "activeFrom": "2026-02-28",
  "activeTo": "2026-03-08",
  "timeZone": "Asia/Shanghai",
  "ai": {
    "enabled": true,
    "mode": "draft",
    "model": "gpt-4o-mini",
    "temperature": 0.4,
    "maxOutputTokens": 220,
    "replyToGroups": false,
    "memory": { "enabled": true, "maxMessagesPerChat": 12 },
    "autoAllowListChatIds": [],
    "ownerChatId": "",
    "systemPrompt": "你是公司人事（HR）助理，通过 WhatsApp 回复消息。语气专业、严肃但带点温暖……"
  }
}
```

## 配置 OpenAI Key

在项目根目录创建 `.env`（不要提交到 git）：

```bash
OPENAI_API_KEY=你的key
```

然后重新运行 `npm start`。

## 运行

```bash
npm start
```

首次运行会打印二维码，用手机 WhatsApp **扫一扫** → 链接设备 → 登录后即可开始自动回复。

- 登录信息保存在 `.wwebjs_auth/`，下次启动一般无需再扫码。
- 每个会话的「上次回复时间」保存在 `reply-state.json`，用于限流。

## 逻辑说明

1. 收到一条非自己发送的消息。
2. 若在生效日期范围内：调用 OpenAI 生成一条“建议回复”。
3. `mode=draft`：只在终端输出建议回复（可选转发到 `ownerChatId`），不发送给对方。
4. `mode=auto`：自动回复对方；若配置了 `autoAllowListChatIds`，则只对名单内会话自动发送，其余仍按 draft 处理。

因此：**每个会话**在**每 X 小时**内最多收到**一次**自动回复，避免对同一人/群刷屏。

## 注意事项

- 本项目基于 [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js)，使用非官方方式连接 WhatsApp，存在账号风险，请自行评估后使用。
- 建议使用小号或备用号测试，避免主号被封。
- 不要频繁修改配置或重启，以免被风控。

## 文件说明

| 文件 | 说明 |
|------|------|
| `bot.js` | 主程序：连接 WhatsApp、监听消息、调用 OpenAI 生成回复（draft/auto） |
| `config.json` | 当前使用的配置（勿提交到 git，可参考 config.example.json） |
| `config.example.json` | 配置示例 |
| `chat-memory.json` | AI 上下文记忆（可选，运行后自动生成） |
| `.wwebjs_auth/` | 登录会话目录（运行后自动生成） |

## 从测试到上线（推荐流程）

1. 先用 `mode=draft` 运行，观察终端输出的建议回复是否像“真人 HR”。
2. 若 OK，改为 `mode=auto`。
3. 建议先填 `autoAllowListChatIds` 只允许你的测试会话自动发送（你可以从终端日志里的 `[收到] chatId ...` 看到 chatId），确认稳定后再清空名单让其对所有会话生效。

## 手机学习页

这个项目现在额外带了一个面向印尼用户的中文学习手机网页，包含：

- 拼音内容
- 简体 / 繁体切换
- 印尼语说明
- 浏览器发音播放
- 简单练习

### 本地运行

```bash
npm run learn-app
```

然后打开：

```text
http://localhost:4173
```

### 免费部署到 Vercel

如果你想先免费上线，推荐直接部署这个静态页面到 Vercel，得到一个公开网址，例如：

```text
https://bopiimandarin.vercel.app
```

推荐步骤：

1. 把项目上传到 GitHub
2. 登录 Vercel
3. 选择 `Add New Project`
4. 导入这个 GitHub 仓库
5. 保持默认设置直接部署
6. 部署完成后，Vercel 会自动给你一个可公开访问的网址

如果以后要绑定自己的正式域名，例如 `bopiimandarin.com`，再在 Vercel 里添加自定义域名即可。

