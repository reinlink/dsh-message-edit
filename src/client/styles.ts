/** 自注入样式：弹窗 / 编辑器 / 动作按钮。类名统一 dme- 前缀，apply 时注入一次。 */
export const css = {
  actionBtn: 'dme-actionbtn',
  backdrop: 'dme-backdrop', panel: 'dme-panel', head: 'dme-head', title: 'dme-title',
  close: 'dme-close', body: 'dme-body', stack: 'dme-stack', area: 'dme-area',
  hint: 'dme-hint', failure: 'dme-failure', actions: 'dme-actions',
  cancel: 'dme-cancel', confirm: 'dme-confirm', footer: 'dme-footer',
  imgstrip: 'dme-imgstrip', imgchip: 'dme-imgchip', imgthumb: 'dme-imgthumb', imgremove: 'dme-imgremove',
  filestack: 'dme-filestack', filechip: 'dme-filechip', fileicon: 'dme-fileicon',
  filename: 'dme-filename', filemeta: 'dme-filemeta', fileremove: 'dme-fileremove',
  addrow: 'dme-addrow', picker: 'dme-picker', pickeritem: 'dme-pickeritem',
  pickerindex: 'dme-pickerindex', pickerpreview: 'dme-pickerpreview', loading: 'dme-loading',
} as const

const CSS_TEXT = `
/* 动作按钮：逐条复刻宿主 MessageIconActions 的 _1KfHza_action（与上游 xEqCeW_action 同源），
   28px 方盒 + label-tertiary 图标色 + hover 底框（interactive-bg-hover），与原生复制/拇指按钮一致。 */
.dme-actionbtn{width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:none;justify-content:center;align-items:center;padding:6px;display:inline-flex;flex:none;}
.dme-actionbtn svg{width:calc(15px + var(--dsh-content-font-delta,0px));height:calc(15px + var(--dsh-content-font-delta,0px));}
@media (hover:hover){.dme-actionbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);}}
.dme-actionbtn[data-unavailable]{cursor:default;opacity:.4;}
@media (hover:hover){.dme-actionbtn[data-unavailable]:hover{color:var(--dsw-alias-label-tertiary);background:0 0;}}
.dme-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:1000;}
.dme-panel{background:#1c1f26;color:#e8e8ea;border:1px solid #333a46;border-radius:10px;width:min(720px,92vw);max-height:86vh;display:flex;flex-direction:column;padding:14px 16px;gap:10px;box-shadow:0 12px 40px rgba(0,0,0,.5);}
.dme-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.dme-title{font-size:14px;font-weight:600;}
.dme-close{background:none;border:none;color:#9aa3b2;cursor:pointer;display:inline-flex;}
.dme-body{overflow:auto;display:flex;flex-direction:column;gap:8px;}
.dme-stack{display:flex;flex-direction:column;gap:8px;}
.dme-area{width:100%;box-sizing:border-box;background:#14171d;color:#e8e8ea;border:1px solid #333a46;border-radius:8px;padding:8px 10px;font:inherit;resize:vertical;}
.dme-hint{font-size:12px;color:#8b93a3;}
.dme-failure{font-size:12px;color:#ff8f8f;}
.dme-actions{display:flex;gap:8px;justify-content:flex-end;}
.dme-cancel,.dme-confirm{border-radius:8px;padding:6px 14px;font-size:13px;cursor:pointer;border:1px solid #333a46;background:#242933;color:#e8e8ea;}
.dme-confirm{background:#2f6feb;border-color:#2f6feb;color:#fff;}
.dme-cancel:disabled,.dme-confirm:disabled{opacity:.5;cursor:default;}
.dme-imgstrip,.dme-filestack{display:flex;flex-wrap:wrap;gap:8px;}
.dme-imgchip{position:relative;}
.dme-imgthumb{width:56px;height:56px;object-fit:cover;border-radius:6px;background:#242933;display:block;}
.dme-imgremove{position:absolute;top:-6px;right:-6px;border:none;border-radius:50%;background:#3a4150;color:#fff;width:18px;height:18px;cursor:pointer;font-size:10px;line-height:1;}
.dme-filechip{display:inline-flex;align-items:center;gap:6px;background:#242933;border-radius:6px;padding:4px 8px;font-size:12px;}
.dme-filename{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dme-filemeta{color:#8b93a3;}
.dme-addrow{display:flex;gap:8px;}
.dme-picker{display:flex;flex-direction:column;gap:4px;max-height:180px;overflow:auto;}
.dme-pickeritem{display:flex;gap:8px;text-align:left;background:#242933;border:1px solid #333a46;border-radius:6px;padding:6px 8px;color:#e8e8ea;cursor:pointer;}
.dme-pickeritem[data-active='true']{border-color:#2f6feb;}
.dme-pickerindex{color:#8b93a3;flex:none;}
.dme-pickerpreview{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.dme-loading{font-size:12px;color:#8b93a3;}
`

let injected: HTMLStyleElement | undefined

/** 幂等注入样式表；返回 disposer。 */
export function injectStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  if (!injected) {
    const el = document.createElement('style')
    el.id = 'dsh-message-edit-styles'
    el.textContent = CSS_TEXT
    document.head.appendChild(el)
    injected = el
  }
  return () => { injected?.remove(); injected = undefined }
}
