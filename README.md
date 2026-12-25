# 小窝

手机上的本地 AI 聊天 PWA（第一版，v0.1.0）。

打开就聊，像 Chatbox；不用电脑常开、不用买服务器。这一版只做“能好好聊天”，同步、主动开口、提醒、长期记忆/锚、钱包、小手机都留给以后。

> **注意**：这一版的数据只存在你当前手机的浏览器里。清除这个网站的数据、卸载 PWA 或换手机，记录就会丢；换设备前请先到设置里“导出备份”。服务器版之后再做。

## 能做什么

- 装到安卓/桌面主屏幕，打开像 App。
- 填一次 DeepSeek API key，直接和 DeepSeek 聊天（key 不经过任何自建服务器）。
- 多段对话：新建、切换、改名、删除。
- 流式回复；支持 Markdown 排版（加粗、列表、代码块、表格、链接）；内容经过白名单清洗，不会执行 AI 返回的 HTML/脚本。
- 复制回复；对最后一条回复“重说”；出错/中断后可重试。
- 聊天记录只增不删（全量留在手机上）；每次发给模型的是最近一段上下文，避免越聊越贵。
- 人设：设置它的名字，以及“它是谁、怎么说话”。
- 一键导出 / 导入备份（JSON，不含 API key）；显示上次导出时间。
- 离线仍能打开 App 查看旧记录；发消息需要联网。
- 测试连接按钮（调用 DeepSeek 的 `/models`，不消耗对话额度）。
- 安装到主屏幕的引导；支持 Chrome 的安装提示。

## 第一版明确没做的

- 长期记忆和“锚”：现在只有当前对话的滑窗上下文，超出最近 32,000 字符的旧消息仍保存，但不会再发给模型；换新对话也不会互相记着。
- AI 主动开口、定时提醒（起床/催睡）、离线太久主动找你。
- 跨设备同步、自动备份到服务器。
- 钱包、承诺清单、状态栏、AI 的小手机、待机模式、MCP。
- 多模型/多家供应商；这一版只有 DeepSeek 的 `deepseek-flash` 和 `deepseek-v4-pro`。
- 花费上限：App 内不设限，请到 DeepSeek 开放平台查看用量和余额。

## 怎么用

1. 到 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 准备一个 API key（如果现在和我聊天用的就是 DeepSeek API key，可以直接用）。
2. 用手机 Chrome 打开部署好的地址（见下一节），创建一个主屏幕图标。
3. 打开 App → 设置 → 填 API key → 点“测试连接”。
4. 在“它”里写名字和人设；不填人设会用内置的温和聊天风格。
5. 回到聊天页直接发消息。
6. 定期到设置里“导出备份”。备份不包含 API key；导入时当前的 key 会保留。

## 放到 GitHub Pages

### 第一次部署

1. 登录 [GitHub](https://github.com)，右上角 **+ → New repository**。
2. 仓库名随便取（例如 `xiaowo`），选 **Public**，不要勾选初始化 README，点 **Create repository**。
3. 在电脑上打开本项目文件夹（就是包含 `index.html`、`css`、`js`、`icons`、`vendor` 的这个文件夹）。**选中文件夹里的全部内容**（不是选中文件夹本身），拖到 GitHub 空仓库页面的上传区域，等文件传完，点 **Commit changes**。
   - 保持 `css/`、`js/`、`vendor/`、`icons/` 的目录结构不变。
   - API key 不会在这个文件夹里，不要手动把 key 填进任何文件。
4. 打开仓库的 **Settings → Pages**，Source 选 **Deploy from a branch**，Branch 选 **main**、目录选 **/(root)**，点 **Save**。
5. 等 1～2 分钟，刷新 Pages 页面，会出现 `https://你的用户名.github.io/仓库名/`。
6. 手机 Chrome 打开它 → 右上角菜单 → **添加到主屏幕 / 安装应用**。以后从主屏幕图标进。
7. 第一次打开后在设置里填 API key、名字和人设。

如果 GitHub Pages 在国内访问很慢或打不开，再告诉我，我们可以换 Cloudflare Pages 之类的免费静态托管；PWA 文件本身不用改。

以后更新：把新文件覆盖上传即可。每次改静态资源我会同时改 `sw.js` 里的缓存版本，手机会慢慢换到新版本；如果还看到旧界面，把 App 完全关掉再开，**不要**去清网站数据（那会删掉聊天记录）。

### GitHub Pages 的可见性

免费账号的 GitHub Pages 需要公开仓库；网页本身也是公开的。但这不等于你的聊天泄露：API key 和聊天记录只存在你手机浏览器里，别人打开同一个网址看到的是他们自己本地的空数据，也看不到你的 key。不要把自己的手机或浏览器给别人用。

## 数据和隐私

- 对话：浏览器 IndexedDB 里的 `conversations`。
- 设置：API key、模型、名字、人设、上次打开的对话，存在浏览器 localStorage。
- 聊天内容在调用模型时会直接发给 `https://api.deepseek.com`；除此之外没有自建服务器，也没有统计、广告或第三方脚本。
- AI 返回的 Markdown 经过 DOMPurify 白名单清洗；用户消息按纯文本显示，不执行 HTML。
- 记录没有做应用层加密，依赖手机锁屏/浏览器自身保护；手机借人或丢失请自己权衡。
- 备份文件是明文 JSON；不要放到公开的地方。备份里故意不带 API key。
- 清理网站“数据”、卸载 App、换手机/换浏览器、使用无痕模式，都会看不到旧记录。只有同一浏览器同一来源才能看到同一份数据。

## 花费

聊天费用由 DeepSeek 按 token 计费，充值和账单在 DeepSeek 开放平台。当前这一版没有花费提醒或上限。日常聊天先用 `deepseek-flash` 更便宜；`deepseek-v4-pro` 更强也更贵。主动/待机功能还没做，目前不会在你不在的时候自己调用模型。

## 目录

```
.
├── index.html              页面骨架
├── manifest.json           PWA 清单
├── sw.js                   Service Worker 缓存
├── css/style.css           手机优先样式
├── js/
│   ├── app.js              界面与流程
│   ├── api.js              DeepSeek 请求、SSE 解析、错误映射
│   ├── storage.js          IndexedDB、设置、导出/导入
│   ├── markdown.js         Markdown 渲染 + 清洗
│   ├── config.js           模型、API 地址、默认值
│   ├── icons.js            内联图标
│   └── util.js             纯函数工具
├── vendor/                 marked（MIT）、DOMPurify（Apache-2.0/MPL-2.0）
└── icons/                  App 图标、头像
```

没有构建步骤，直接上传这些文件即可。`README.md` 和 `.nojekyll` 可传可不传。

## 技术说明

- 只接 DeepSeek 的 OpenAI 兼容 Chat Completions 接口：`POST https://api.deepseek.com/chat/completions`。
- 请求显式关闭思考模式（`thinking: { type: "disabled" }`），日常聊天更快更便宜；不需要的思考 token 不会返回给页面。
- 浏览器直连 DeepSeek，依赖 DeepSeek 接口的 CORS 支持。当前 DeepSeek 对浏览器 Origin 是回显的；如果以后对方改策略导致连不上，再考虑加一个极小的代理（不必是常开电脑）。
- 上下文裁剪按字符数，上限 32,000 字符（约 2 万 token 的中文对话），只影响发给模型的最近一段，不影响本地保存。
- Service Worker 采用网络优先、离线回退缓存的策略；首次安装后会缓存整个 App 壳，离线能打开看旧记录。
- 第三方的版权/许可文件在 `vendor/` 下。

## 下一步

第二阶段优先把“永远不丢”和“它真的记得”补上：本地锚/长期记忆（仍可先不依赖电脑），以及把数据放到那台常开的电脑上做同步和定时任务。钱包、承诺、AI 的小手机、待机这些在骨架稳定后加；MCP 放最后。

**名字只是暂时的**：App 叫“小窝”，里面的它默认叫“阿深”；你在设置里改，App 名以后想换也行。
