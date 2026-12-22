/**
 * 内联编辑器（移植自 dsh-chat-edit 的 ChatEditView.UserMessageEditor，样式改为自注入 dme- 类）：
 * 自适应 textarea + 托管附件条——原图/原文件可移除、新选或拖入的文件作为草稿追加，
 * 确认时把存活集合交给 rewriteFrom 编排。失败保持编辑器打开并给出原因；成功随会话切换卸载。
 */
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { FileTypeIcon, IconCloseOutlineRegular, fileSizeText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { FileAttachmentRef, ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { DraftFile, EditActionsInjected } from './actions.ts'
import type { MessageEditKey } from './locales.ts'
import { css } from './styles.ts'

interface UserImage { type: 'image'; image: { attachment: ImageAttachmentRef } }
interface UserFile { type: 'file'; file: FileAttachmentRef }
type PresentedAttachment = UserImage | UserFile

function contentParts(content: readonly unknown[]): { text: string; attachments: PresentedAttachment[]; rest: unknown[] } {
  const texts: string[] = []
  const attachments: PresentedAttachment[] = []
  const rest: unknown[] = []
  for (const block of content) {
    const b = block as { type?: string; text?: string; attachment?: unknown }
    if (b.type === 'text' && typeof b.text === 'string') texts.push(b.text)
    else if (b.type === 'image' && b.attachment !== undefined) attachments.push({ type: 'image', image: { attachment: (b as UserImage).attachment } })
    else if (b.type === 'file' && b.attachment !== undefined) attachments.push({ type: 'file', file: (b as UserFile).attachment })
    else rest.push(block)
  }
  return { text: texts.join(''), attachments, rest }
}

interface EditorDraft {
  readonly key: string
  readonly kind: 'image' | 'file'
  readonly file: File
  readonly previewUrl?: string
}

function KeptImageThumb({ image, loadImage }: { image: ImageAttachmentRef; loadImage?: (image: ImageAttachmentRef) => Promise<string> }): ReactNode {
  const [url, setUrl] = useState<string | undefined>(undefined)
  const requested = useRef(false)
  useEffect(() => {
    if (requested.current) return
    requested.current = true
    if (typeof loadImage !== 'function') return
    void loadImage(image).then(setUrl, () => { setUrl(undefined) })
  }, [image, loadImage])
  return url === undefined
    ? <div className={css.imgthumb} aria-hidden />
    : <img className={css.imgthumb} src={url} alt="" />
}

export interface EditableMessage { readonly seq: number; readonly content: readonly unknown[] }

export function UserMessageEditor({
  sessionId, node, loadImage, rewriteFrom, onCancel, t,
}: {
  sessionId: string
  node: EditableMessage
  loadImage?: (image: ImageAttachmentRef) => Promise<string>
  rewriteFrom: EditActionsInjected['rewriteFrom']
  onCancel: () => void
  t: (key: MessageEditKey, params?: Record<string, unknown>) => string
}): ReactNode {
  const parts = useMemo(() => contentParts(node.content), [node.content])
  const [draft, setDraft] = useState(parts.text)
  const [images, setImages] = useState<readonly ImageAttachmentRef[]>(
    () => parts.attachments.flatMap((a) => a.type === 'image' && 'attachment' in a.image ? [a.image.attachment] : []),
  )
  const [files, setFiles] = useState<readonly FileAttachmentRef[]>(
    () => parts.attachments.filter((a): a is Extract<PresentedAttachment, { type: 'file' }> => a.type === 'file')
      .map(a => a.file),
  )
  const [drafts, setDrafts] = useState<readonly EditorDraft[]>([])
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const editorRef = useRef<HTMLTextAreaElement | null>(null)
  const draftsRef = useRef<readonly EditorDraft[]>([])
  draftsRef.current = drafts
  useEffect(() => () => {
    for (const draft of draftsRef.current) if (draft.previewUrl !== undefined) URL.revokeObjectURL(draft.previewUrl)
  }, [])
  useEffect(() => {
    const el = editorRef.current
    if (el === null) return
    el.focus()
    const end = el.value.length
    el.setSelectionRange(end, end)
  }, [])

  const addFiles = (incoming: readonly File[]): void => {
    if (incoming.length === 0) return
    const stamp = String(Date.now())
    setDrafts(current => [...current, ...incoming.map((file, index) => ({
      key: `${stamp}-${String(index)}-${file.name}`,
      kind: file.type.startsWith('image/') ? 'image' as const : 'file' as const,
      file,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }))])
  }
  const onPickFiles = (event: ChangeEvent<HTMLInputElement>): void => {
    const picked = [...event.target.files ?? []]
    event.target.value = ''
    addFiles(picked)
  }
  const onDrop = (event: DragEvent<HTMLElement>): void => {
    const dropped = [...event.dataTransfer.files]
    if (dropped.length === 0) return
    event.preventDefault()
    addFiles(dropped)
  }
  const onDragOver = (event: DragEvent<HTMLElement>): void => {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  }
  const removeDraft = (key: string): void => {
    setDrafts(current => current.filter((item) => {
      if (item.key !== key) return true
      if (item.previewUrl !== undefined) URL.revokeObjectURL(item.previewUrl)
      return false
    }))
  }

  const rows = Math.min(12, Math.max(2, draft.split('\n').length))
  const empty = draft.trim() === '' && images.length === 0 && files.length === 0 && drafts.length === 0
  const confirm = (): void => {
    if (pending || empty) return
    setPending(true)
    setFailure(null)
    const draftImageFiles: DraftFile[] = drafts.filter(item => item.kind === 'image').map(item => ({ file: item.file }))
    const draftOtherFiles: DraftFile[] = drafts.filter(item => item.kind === 'file').map(item => ({ file: item.file }))
    rewriteFrom(sessionId, node.seq, draft, images, files, draftImageFiles, draftOtherFiles)
      .then(() => { /* 成功后视图切到分叉子会话，本子树随之卸载 */ })
      .catch((error: unknown) => {
        setPending(false)
        setFailure(error instanceof Error ? error.message : String(error))
      })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Escape' && !pending) { event.preventDefault(); onCancel(); return }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); confirm() }
  }
  const draftImageList = drafts.filter(d => d.kind === 'image')
  const draftFileList = drafts.filter(d => d.kind === 'file')
  return (
    <div className={css.stack} onDrop={onDrop} onDragOver={onDragOver}>
      {(images.length > 0 || draftImageList.length > 0) && (
        <div className={css.imgstrip}>
          {images.map(image => (
            <div key={String(image.attachmentId)} className={css.imgchip}>
              <KeptImageThumb image={image} loadImage={loadImage} />
              <button type="button" className={css.imgremove} aria-label={t('edit.image.remove')} disabled={pending}
                onClick={() => { setImages(current => current.filter(item => item !== image)) }}>
                <IconCloseOutlineRegular />
              </button>
            </div>
          ))}
          {draftImageList.map(draft => (
            <div key={draft.key} className={css.imgchip}>
              {draft.previewUrl === undefined
                ? <div className={css.imgthumb} aria-hidden />
                : <img className={css.imgthumb} src={draft.previewUrl} alt="" />}
              <button type="button" className={css.imgremove} aria-label={t('edit.image.remove')} disabled={pending}
                onClick={() => { removeDraft(draft.key) }}>
                <IconCloseOutlineRegular />
              </button>
            </div>
          ))}
        </div>
      )}
      {(files.length > 0 || draftFileList.length > 0) && (
        <div className={css.filestack}>
          {files.map(file => (
            <span key={String(file.attachmentId)} className={css.filechip}>
              <FileTypeIcon path={file.name} className={css.fileicon} />
              <span className={css.filename} title={file.name}>{file.name}</span>
              <span className={css.filemeta}>{fileSizeText(file.bytes)}</span>
              <button type="button" className={css.fileremove} aria-label={t('edit.file.remove')} disabled={pending}
                onClick={() => { setFiles(current => current.filter(item => item !== file)) }}>
                <IconCloseOutlineRegular />
              </button>
            </span>
          ))}
          {draftFileList.map(draft => (
            <span key={draft.key} className={css.filechip}>
              <FileTypeIcon path={draft.file.name} className={css.fileicon} />
              <span className={css.filename} title={draft.file.name}>{draft.file.name}</span>
              <span className={css.filemeta}>{fileSizeText(draft.file.size)}</span>
              <button type="button" className={css.fileremove} aria-label={t('edit.file.remove')} disabled={pending}
                onClick={() => { removeDraft(draft.key) }}>
                <IconCloseOutlineRegular />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className={css.addrow}>
        <label className={css.cancel}>
          <input type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={onPickFiles} />
          {t('edit.image.add')}
        </label>
        <label className={css.cancel}>
          <input type="file" multiple style={{ display: 'none' }} onChange={onPickFiles} />
          {t('edit.file.add')}
        </label>
      </div>
      <textarea
        ref={editorRef}
        className={css.area}
        rows={rows}
        value={draft}
        disabled={pending}
        aria-label={t('edit.action')}
        onChange={(event) => { setDraft(event.target.value) }}
        onKeyDown={onKeyDown}
      />
      <div className={css.hint}>{t('edit.hint')}</div>
      {failure !== null && <div className={css.failure} role="alert">{t('edit.failed', { reason: failure })}</div>}
      <div className={css.actions}>
        <button type="button" className={css.cancel} disabled={pending} onClick={onCancel}>{t('edit.cancel')}</button>
        <button type="button" className={css.confirm} disabled={pending || empty} onClick={confirm}>
          {pending ? t('edit.save') : t('edit.save')}
        </button>
      </div>
    </div>
  )
}
