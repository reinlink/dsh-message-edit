/**
 * 浏览器半端：座位友好版消息编辑。
 * 1. 用户行「编辑」：conversation.chat.user-actions 列表座位（不遮蔽宿主用户行渲染器，
 *    dsh-codinput 的用户消息 Markdown 因此保留）。
 * 2. AI 回复「改」：conversation.chat.assistant-actions 列表座位（与上游一致）。
 * 后端复用 dsh-chat-edit 的 chatEdit Remote 命名空间（宿主半端由其 ChatEdit 服务类提供）。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { TYPERT_REMOTE } from '@istarry/dsh-chat-edit/remote'
import { UserEditAction } from './UserEditAction.tsx'
import { ReplyEditAction } from './ReplyEditAction.tsx'
import { createEditActions } from './actions.ts'
import { createReplyActions } from './replyActions.ts'
import { en, zh, type MessageEditKey } from './locales.ts'
import { injectStyles } from './styles.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** 座位友好版消息编辑的词典。 */
    messageEdit: MessageEditKey
  }
}

const NS = 'messageEdit'
const USER_ACTION_ORDER = 10
const REPLY_ACTION_ORDER = 20

export const inject = ['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace', 'remote']

export function apply(ctx: ClientContext): void {
  const disposeStyles = injectStyles()
  ctx.effect(() => disposeStyles, 'dsh-message-edit: styles')
  ;(globalThis as unknown as { __dmeCtx?: unknown }).__dmeCtx = ctx
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-message-edit: dictionaries')

  const whenRemoteReady = ctx.remote.$mount(TYPERT_REMOTE).then(() => undefined, () => undefined)
  const actions = createEditActions({
    ctx,
    sessions: ctx.sessions,
    workspaces: ctx.workspaces,
    uiWorkspace: ctx.uiWorkspace,
    remote: ctx.remote,
  }, whenRemoteReady)
  const replyActions = createReplyActions({
    ctx,
    sessions: ctx.sessions,
    uiWorkspace: ctx.uiWorkspace,
  }, whenRemoteReady)

  const findUserMessage = (sessionId: string, messageId: string) => {
    try {
      const ui = (ctx as unknown as { get: (name: string) => unknown }).get('uiConversation') as
        | { binding?: (sessionId: string) => { snapshot?: { getSnapshot?: () => { views?: { get?: (target: string) => { legacy?: { nodes?: readonly unknown[] } } } } } } }
        | undefined
      const nodes = ui?.binding?.(sessionId)?.snapshot?.getSnapshot?.()?.views?.get?.('chat')?.legacy?.nodes ?? []
      const node = nodes.find((n) => {
        const rec = n as { kind?: string; messageId?: string; seq?: number; content?: readonly unknown[] }
        return rec.kind === 'user' && rec.messageId === messageId
      }) as { seq?: number; content?: readonly unknown[] } | undefined
      return node && node.seq !== undefined ? { seq: node.seq, content: node.content ?? [] } : undefined
    } catch { return undefined }
  }
  ctx.slots.inject('conversation.chat.user-actions', () => ctx.slots.register({
    name: 'conversation.chat.user-actions',
    id: 'user-edit',
    order: USER_ACTION_ORDER,
    locale: NS,
    inject: (sessionId: string) => ({
      sessionId,
      rewriteFrom: actions.rewriteFrom,
      findUserMessage,
    }),
  }, UserEditAction))

  ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
    name: 'conversation.chat.assistant-actions',
    id: 'reply-edit',
    order: REPLY_ACTION_ORDER,
    locale: NS,
    inject: (sessionId: string) => ({
      sessionId,
      readReply: replyActions.readReply,
      rewriteReply: replyActions.rewriteReply,
    }),
  }, ReplyEditAction))
}
