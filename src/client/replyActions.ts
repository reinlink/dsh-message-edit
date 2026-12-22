/**
 * 改回复的客户端编排：读正文、提交改写、切到新会话。
 *
 * 提交后宿主会**整份复制**源会话的事件到一个新会话（只换目标那条的正文），
 * 这里只负责把视图切过去。
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'

/** 本包自己的会话引用来源。 */
declare module '@deepseek-ai/dsh-api-session-controller/client' {
  interface SessionReferenceSourceMap {
    /** 改回复流程自有的会话引用。 */
    replyEdit: unknown
  }
}

/** 同一轮里的一段正文（对应一条 `assistant/message` 事件）。 */
export interface ReplyOption {
  /** 这段在轮次里的步号；提交改写时用它定位。 */
  readonly step: number
  /** 这段的各个 text 块。 */
  readonly textBlocks: readonly string[]
  /** 这段是否含 tool-call 块。 */
  readonly hasToolCalls: boolean
  /** 预览：各 text 块拼接后的前 120 字。 */
  readonly preview: string
}

/** 宿主 `chatEdit` 命名空间里改回复的两个动词。 */
type ReplyVerbs = {
  readReply(request: { sessionId: string; messageId: string }): Promise<RemoteResult<{
    turn: number
    replies: readonly ReplyOption[]
  }>>
  rewriteReply(request: {
    sessionId: string
    turn: number
    step: number
    textBlocks: readonly string[]
  }): Promise<RemoteResult<{ sessionId: string }>>
}

/** 读到的整轮正文快照。 */
export interface ReplySnapshot {
  readonly turn: number
  readonly replies: readonly ReplyOption[]
}

/** 注入给动作按钮的能力。 */
export interface ReplyActionsInjected {
  /** 读这一轮的全部正文段。 */
  readonly readReply: (sessionId: string, messageId: string) => Promise<ReplySnapshot>
  /** 把某一段改成新正文，开一条新对话。 */
  readonly rewriteReply: (
    sessionId: string,
    turn: number,
    step: number,
    textBlocks: readonly string[],
  ) => Promise<void>
}

/** apply 时取好的服务。 */
export interface ReplyServices {
  readonly ctx: ClientContext
  readonly sessions: ClientContext['sessions']
  readonly uiWorkspace: ClientContext['uiWorkspace']
}

/**
 * 构造改回复动作。
 * @param deps - apply 时的服务引用。
 * @param whenRemoteReady - 本包 Remote 命名空间的挂载结算。
 * @returns 注入面。
 */
export function createReplyActions(
  deps: ReplyServices,
  whenRemoteReady: Promise<void>,
): ReplyActionsInjected {
  const verbs = (): ReplyVerbs | undefined =>
    deps.ctx.get('remote.chatEdit') as ReplyVerbs | undefined

  const readReply = async (sessionId: string, messageId: string): Promise<ReplySnapshot> => {
    await whenRemoteReady
    const remote = verbs()
    if (remote === undefined) {
      throw new Error('the chatEdit remote is unavailable (host service did not mount)')
    }
    const read = await remote.readReply({ sessionId, messageId })
    if (!read.ok) throw new Error(read.error.message)
    return { turn: read.value.turn, replies: read.value.replies }
  }

  const rewriteReply = async (
    sessionId: string,
    turn: number,
    step: number,
    textBlocks: readonly string[],
  ): Promise<void> => {
    await whenRemoteReady
    const remote = verbs()
    if (remote === undefined) {
      throw new Error('the chatEdit remote is unavailable (host service did not mount)')
    }

    const written = await remote.rewriteReply({ sessionId, turn, step, textBlocks })
    if (!written.ok) throw new Error(written.error.message)

    const childId = written.value.sessionId as SessionId
    // 新会话只是进了目录、还没被持有：持一个引用才能寻址，视图切走后释放。
    const reference = deps.sessions.retain(childId, { source: 'replyEdit' })
    try {
      deps.uiWorkspace.openSession(childId)
    } finally {
      reference.release()
    }
  }

  return { readReply, rewriteReply }
}
