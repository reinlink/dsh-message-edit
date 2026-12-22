#!/usr/bin/env node
/** 构建后处理：把 esbuild CJS 产物包进宿主 __ModuleLoader__.load 工厂（与 codinput/chat-edit 同形状）。幂等。 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const target = join(here, '..', 'lib', 'client.js')
const body = readFileSync(target, 'utf8')
if (body.startsWith('window.__ModuleLoader__.load(')) {
  console.log('already wrapped')
} else {
  const wrapped = 'window.__ModuleLoader__.load({ id: "dsh-message-edit", factory: (require) => {\n' +
    'var module = { exports: {} };\n' +
    'var exports = module.exports;\n' +
    'Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });\n' +
    '"use strict";' + body + '\nreturn module.exports; } })\n'
  writeFileSync(target, wrapped)
  console.log('wrapped', wrapped.length, 'chars')
}
