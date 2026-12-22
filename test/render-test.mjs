import { renderToStaticMarkup } from 'react-dom/server'
import { ReplyEditAction } from '../src/client/ReplyEditAction.tsx'
import { UserEditAction } from '../src/client/UserEditAction.tsx'
const props = {
  messageId: 'm1', sessionId: 's1',
  readReply: async () => ({ turn: 0, replies: [] }),
  rewriteReply: async () => {},
  t: (k) => k,
}
try {
  const html = renderToStaticMarkup(ReplyEditAction(props))
  console.log('DIRECT len=' + html.length)
} catch (e) { console.log('DIRECT throw :: ' + String(e && e.message).slice(0, 200)) }
const el = { $$typeof: Symbol.for('react.element'), type: ReplyEditAction, key: null, ref: null, props }
try {
  const html = renderToStaticMarkup(el)
  console.log('RENDER_OK len=' + html.length + ' :: ' + html.slice(0, 260))
} catch (e) {
  console.log('RENDER_THROW :: ' + String((e && e.stack) || e).slice(0, 700))
}
const userProps = {
  messageId: 'm1', sessionId: 's1',
  rewriteFrom: async () => {},
  findUserMessage: () => undefined,
  t: (k) => k,
}
const userEl = { $$typeof: Symbol.for('react.element'), type: UserEditAction, key: null, ref: null, props: userProps }
try {
  const html2 = renderToStaticMarkup(userEl)
  console.log('USER_RENDER_OK len=' + html2.length + ' :: ' + html2.slice(0, 300))
} catch (e) {
  console.log('USER_RENDER_THROW :: ' + String((e && e.stack) || e).slice(0, 700))
}
