/**
 * 用户行「编辑」入口：注册在 conversation.chat.user-actions 列表座位（宿主官方用户行
 * 的动作图标行里），不遮蔽任何渲染器——宿主营用户行（含 dsh-codinput 的 Markdown）
 * 原样保留。点开弹窗，内嵌移植自 dsh-chat-edit 的内联编辑器。
 */
import { useState, type ReactNode } from 'react'
import { IconCloseOutlineRegular, IconEditOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { EditActionsInjected } from './actions.ts'
import type { MessageEditKey } from './locales.ts'
import { UserMessageEditor, type EditableMessage } from './UserMessageEditor.tsx'
import { css } from './styles.ts'

export interface UserEditInjected extends Pick<EditActionsInjected, 'rewriteFrom'> {
  /** 从会话快照按 messageId 取回持久用户消息的 seq 与 content。 */
  readonly findUserMessage: (sessionId: string, messageId: string) => EditableMessage | undefined
}

export type UserActionProps =
  PropsRuntime<'conversation.chat.user-actions'>
  & PropsLocale<'messageEdit'>
  & InjectFace<UserEditInjected>
  & { readonly sessionId: string }

export function UserEditAction(props: UserActionProps): ReactNode {
  const { messageId, sessionId, rewriteFrom, findUserMessage, t } = props
  const useSession = (props as { useSession?: (sel: (s: unknown) => unknown) => unknown }).useSession
  const session = useSession === undefined ? undefined : useSession((snapshot: unknown) => snapshot) as
    { running?: boolean; subagent?: unknown } | undefined
  const unavailable = Boolean(session && (session.running || session.subagent !== null && session.subagent !== undefined))
  const [open, setOpen] = useState(false)
  if (messageId === undefined) return null
  const node = open ? findUserMessage(sessionId, messageId as string) : undefined
  const close = (): void => { setOpen(false) }
  return (
    <>
      <Tooltip label={unavailable ? t('edit.unavailable.running') : t('edit.action')} side="bottom">
        <button
          type="button"
          className={css.actionBtn}
          aria-label={t('edit.action')}
          aria-disabled={unavailable || undefined}
          data-unavailable={unavailable || undefined}
          onClick={unavailable ? undefined : () => { setOpen(true) }}
        >
          <IconEditOutlineRegular />
        </button>
      </Tooltip>
      {open && (
        <div className={css.backdrop} onClick={close}>
          <div className={css.panel} role="dialog" aria-modal="true" aria-label={t('edit.action')}
            onClick={(event) => { event.stopPropagation() }}>
            <div className={css.head}>
              <span className={css.title}>{t('edit.action')}</span>
              <button type="button" className={css.close} aria-label={t('edit.cancel')} onClick={close}>
                <IconCloseOutlineRegular />
              </button>
            </div>
            <div className={css.body}>
              {node === undefined
                ? <div className={css.failure} role="alert">{t('edit.failed', { reason: 'message not found' })}</div>
                : (
                  <UserMessageEditor
                    sessionId={sessionId}
                    node={node}
                    rewriteFrom={rewriteFrom}
                    onCancel={close}
                    t={t}
                  />
                )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
