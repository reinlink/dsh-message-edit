/**
 * AI 回复动作行上的「改」入口（移植自 dsh-chat-edit 的 ReplyEditAction，样式改为自注入 dme- 类）：
 * 点开读取这一轮的所有正文段，选一段改，然后整份复制会话开新对话。不遮蔽官方渲染器。
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconCloseOutlineRegular, IconEditOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { ReplyActionsInjected, ReplyOption } from './replyActions.ts'
import type { MessageEditKey } from './locales.ts'
import { css } from './styles.ts'

export interface ReplyActionInjected extends ReplyActionsInjected {
  readonly sessionId: string
}

export type ReplyActionProps =
  PropsRuntime<'conversation.chat.assistant-actions'>
  & PropsLocale<'messageEdit'>
  & InjectFace<ReplyActionInjected>

export function ReplyEditAction(props: ReplyActionProps): ReactNode {
  const { messageId, sessionId, readReply, rewriteReply, t } = props
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [turn, setTurn] = useState(0)
  const [replies, setReplies] = useState<readonly ReplyOption[]>([])
  const [picked, setPicked] = useState(-1)
  const [blocks, setBlocks] = useState<readonly string[]>([])
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const alive = useRef(true)
  const firstRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => () => { alive.current = false }, [])

  useEffect(() => {
    if (!open || loading || picked < 0) return
    const el = firstRef.current
    if (el === null) return
    el.focus()
    const end = el.value.length
    el.setSelectionRange(end, end)
  }, [open, loading, picked])

  const openEditor = useCallback(() => {
    setOpen(true)
    setLoading(true)
    setFailure(null)
    readReply(sessionId, messageId as string)
      .then((snapshot) => {
        if (!alive.current) return
        setTurn(snapshot.turn)
        setReplies(snapshot.replies)
        const last = snapshot.replies.length - 1
        setPicked(last)
        setBlocks(last >= 0 ? snapshot.replies[last].textBlocks : [])
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!alive.current) return
        setLoading(false)
        setFailure(error instanceof Error ? error.message : String(error))
      })
  }, [readReply, sessionId, messageId])

  const pick = useCallback((index: number) => {
    setPicked(index)
    setBlocks(replies[index]?.textBlocks ?? [])
    setFailure(null)
  }, [replies])

  const confirm = useCallback(() => {
    const target = replies[picked]
    if (target === undefined) return
    setSaving(true)
    setFailure(null)
    rewriteReply(sessionId, turn, target.step, blocks)
      .then(() => { /* 成功会切到新会话，这个组件随之卸载 */ })
      .catch((error: unknown) => {
        if (!alive.current) return
        setSaving(false)
        setFailure(error instanceof Error ? error.message : String(error))
      })
  }, [rewriteReply, sessionId, turn, replies, picked, blocks])

  const cancel = useCallback(() => {
    if (saving) return
    setOpen(false)
    setFailure(null)
  }, [saving])

  useEffect(() => {
    if (!open) return
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape' && !saving) { event.preventDefault(); cancel() }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey) }
  }, [open, saving, cancel])

  if (messageId === undefined) return null

  const empty = blocks.every(part => part.trim() === '')
  const multi = replies.length > 1

  return (
    <>
      <button type="button" className={css.actionBtn} aria-label={t('reply.edit')}
        data-active={open || undefined} onClick={openEditor}>
        <IconEditOutlineRegular />
      </button>
      {open && (
        <div className={css.backdrop} onClick={cancel}>
          <div className={css.panel} role="dialog" aria-modal="true" aria-label={t('reply.edit')}
            onClick={(event) => { event.stopPropagation() }}>
            <div className={css.head}>
              <span className={css.title}>
                {multi ? t('reply.edit.multi', { count: replies.length }) : t('reply.edit')}
              </span>
              <button type="button" className={css.close} aria-label={t('reply.close')}
                disabled={saving} onClick={cancel}>
                <IconCloseOutlineRegular />
              </button>
            </div>
            {loading
              ? <p className={css.loading}>{t('reply.loading')}</p>
              : (
                <div className={css.body}>
                  {multi && (
                    <div className={css.picker} role="listbox" aria-label={t('reply.pick')}>
                      {replies.map((reply, index) => (
                        <button key={reply.step} type="button" role="option"
                          aria-selected={index === picked}
                          className={css.pickeritem}
                          data-active={index === picked || undefined}
                          disabled={saving}
                          onClick={() => { pick(index) }}>
                          <span className={css.pickerindex}>{t('reply.segment', { index: index + 1 })}</span>
                          <span className={css.pickerpreview}>{reply.preview}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {blocks.map((part, index) => (
                    <textarea
                      key={`${picked}:${index}`}
                      ref={index === 0 ? firstRef : undefined}
                      className={css.area}
                      rows={Math.min(16, Math.max(3, part.split('\n').length))}
                      value={part}
                      disabled={saving}
                      aria-label={blocks.length > 1 ? t('reply.block', { index: index + 1 }) : t('reply.edit')}
                      onChange={(event) => {
                        const next = [...blocks]
                        next[index] = event.target.value
                        setBlocks(next)
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !saving && !empty) {
                          event.preventDefault()
                          confirm()
                        }
                      }}
                    />
                  ))}
                  <div className={css.hint}>{t('reply.hint')}</div>
                </div>
              )}
            {failure !== null && <div className={css.failure} role="alert">{t('edit.failed', { reason: failure })}</div>}
            <div className={css.footer}>
              <div className={css.actions}>
                <button type="button" className={css.cancel} disabled={saving} onClick={cancel}>
                  {t('edit.cancel')}
                </button>
                <button type="button" className={css.confirm}
                  disabled={saving || empty || loading || picked < 0} onClick={confirm}>
                  {saving ? t('reply.creating') : t('reply.confirm')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
