# dsh-message-edit

从 [@istarry/dsh-chat-edit](https://www.npmjs.com/package/@istarry/dsh-chat-edit) 提取的消息编辑能力——**座位友好版**：不遮蔽宿主渲染器。

## 功能

- **用户消息编辑**：编辑按钮注册在 `conversation.chat.user-actions` 列表座位，与宿主官方用户行共存（dsh-codinput 等 Markdown 渲染原样保留）。点开出弹窗内嵌编辑器：改正文、移除/追加图片文件，确认后从这条消息分叉重发。
- **AI 回复编辑（铅笔）**：注册在 `conversation.chat.assistant-actions` 列表座位。点开读取这一轮的所有正文段，选一段修改，然后整份复制会话开新对话。
- 按钮样式逐条对齐宿主原生动作按钮（28px 方盒、`--dsw-alias-label-tertiary` 图标色、悬停 `--dsw-alias-interactive-bg-hover` 底框），不可用态用 `data-unavailable`（与原生一致，不用 `disabled`）。
- 后端复用 chat-edit 的 `chatEdit` Remote 服务（readReply / rewriteReply / fileUploads）；宿主半端直接委托 `@istarry/dsh-chat-edit` 的 ChatEdit 服务类。

## 安装

在 DSH profile 目录的 `package.json` 中：

```jsonc
{
  "dependencies": {
    "dsh-message-edit": "link:D:/path/to/dsh-message-edit" // 或版本号
  },
  "dsh": {
    "profile": {
      "bundles": [ /* ...其余 bundle... */ "dsh-message-edit" ]
    }
  }
}
```

然后在 profile 目录 `pnpm install`，重启 DSH。插件自带的 `cordis.patch.yml` 会注入 bundle 条目。

## 开发

```bash
pnpm install
pnpm run build   # esbuild CJS 打包 + ModuleLoader 头包裹 → lib/client.js
pnpm test        # 离线渲染测试（react-dom/server + primitives stub）
```

构建约束（踩过的坑）：

- `lib/client.js` 必须是 **CJS**，且头部带 `window.__ModuleLoader__.load({ id, factory })` 包裹（`scripts/wrap-client.mjs`，幂等）；
- 包 `package.json` **不能**带 `"type": "module"`（否则宿主按 ESM 原样 serve → module undefined）；
- `react` / `react-dom` / `react/jsx-runtime` / `@deepseek-ai/dsh-client-ui-primitives` 走 external，由宿主平台模块提供；
- 宿主半端 `src/host.mjs` 用 `export { default } from '@istarry/dsh-chat-edit'`（其 exports 不暴露 lib/index.js 子路径）；
- 槽位列表座位的 entry 组件渲染抛错会被错误边界吞成 null（表现为按钮不可见但动作行留空位）——排查时先跑 `pnpm test`。

仓库附带预构建的 `lib/client.js`，link 安装开箱即用；改 `src` 后记得重新 `pnpm run build`。

## 致谢

功能与组件逻辑移植自 [@istarry/dsh-chat-edit](https://www.npmjs.com/package/@istarry/dsh-chat-edit)（MIT），宿主半端委托其 ChatEdit 服务。

## License

MIT
