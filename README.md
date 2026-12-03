# X Polish

专为 **x.com / twitter.com** 打造的职场防窥屏与页面伪装 Chrome 扩展（Manifest V3）。

## 核心功能

1. **防窥屏与隐身浏览**
   - **媒体 / 头像 / 正文模糊**：可自定义模糊强度（2–40px），支持鼠标悬停临时清晰预览。
   - **老板键（默认 `Alt+Shift+X`）**：一键为所有 X 标签页覆上办公伪装遮罩（双击遮罩恢复，且遮罩期间屏蔽页面快捷键并自动暂停视频），或直接跳转到自定义安全网址。
   - **失焦与闲置遮罩**：切走窗口或无操作达到设定秒数后自动触发伪装遮罩，可选要求点击解锁。
   - **低调模式**：整页低对比度灰度显示，可选隐藏右侧推荐栏。
   - **不留浏览历史（可选）**：按需授予 `history` 权限后，访问 `x.com` / `twitter.com` 自动从历史记录清除，并支持在设置页一键清理历史。

2. **首屏防闪烁隐藏账号信息**
   - 静态 CSS 在 `document_start` 阶段先悲观隐藏账号切换器，读取本地配置后再平滑交由动态样式接管，彻底杜绝首屏闪烁暴露。
   - 自动识别当前登录账号的 `@handle` 与显示名称并缓存在 `chrome.storage.local`，精准模糊或隐藏：账号切换器、自己的头像、昵称与 `@handle`、未读角标与认证徽章、自己个人主页头部，以及标题中的账号信息。

3. **替换网页 Logo**
   - 内置 7 套自绘通用办公伪装图标（文档 / 表格 / 邮件 / 日历 / 看板 / 知识库 / 空白页），开箱即用。
   - 支持「隐藏」「跟随预设」或「自定义上传图片 / 粘贴安全校验后的 SVG 代码」。

4. **标签页图标（Favicon）与标题守护**
   - `HeadGuard` 仅监听 `<head>` 子树，实时对抗 X.com SPA 动态篡改未读计数（如 `(5) Home / X`）与未读红点图标（`twitter-pip.*.ico`）。
   - 支持「去除未读数 / 去除未读红点」「跟随预设」「自定义标题 / 自定义图标」。

## 安装方法（加载已解压扩展）

1. 在 `x-polish/` 目录构建产物：
   ```bash
   cd x-polish
   npm install
   npm run build
   ```
2. 打开 Chrome 浏览器，访问 `chrome://extensions/`。
3. 开启右上角 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择 `x-polish/dist` 目录即可。

## 快捷键设置

- 默认老板键：`Alt+Shift+X`（可在弹窗或设置页点击「修改快捷键」跳转至 `chrome://extensions/shortcuts` 自定义）。

## 开发与验证命令

```bash
npm run icons      # 重新生成 static/icons/*.png（已入库，通常无需重跑）
npm run typecheck  # TypeScript 类型检查（tsc --noEmit）
npm test           # 运行全部 Vitest 单元测试
npm run build      # esbuild 打包至 dist/
npm run watch      # 监听 src/ 与 static/ 自动增量构建
npm run pack       # 构建并打包为 x-polish-v<version>.zip
npm run verify     # 依次执行 typecheck + test + build
npm run test:e2e   # 运行 Playwright 端到端冒烟测试（需安装 playwright）
```

## X.com 改版导致选择器失效如何修复

本项目将所有依赖 X.com DOM 结构与 `data-testid` 的选择器**集中注册在一个文件中**：

- [`src/content/selectors.ts`](src/content/selectors.ts)
- 首屏静态悲观隐藏规则位于 [`static/content-base.css`](static/content-base.css)

当 X.com 前端改版导致某个元素隐藏或模糊失效时，只需在浏览器 DevTools 中确认新的 `data-testid` 或属性选择器，更新 `src/content/selectors.ts`（如涉及账号切换器同步更新 `static/content-base.css`），再执行 `npm run verify` 即可。

## 隐私与安全声明

- **纯本地运行**：不发起任何网络请求，不加载任何远程脚本或字体，不包含任何遥测或统计代码。
- **不污染页面环境**：所有设置、自定义图标与识别缓存均保存在扩展隔离的 `chrome.storage.local` 中，**绝不向 `x.com` 的 `localStorage` 或 Cookie 写入任何数据**。
- **最小权限原则**：基础运行仅申请 `storage` 与 X/Twitter 站点权限；`history` 为可选权限，仅在用户主动开启「不留浏览历史」或点击「立即清除」时才向浏览器申请。
- **零 `innerHTML` / 零 `eval`**：遮罩使用闭合 Shadow DOM 与纯 DOM API 构造，自定义 SVG 严格校验并拦截 `<script>` 与事件属性。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。

- 仓库地址：<https://github.com/kozora/X-Polish>

