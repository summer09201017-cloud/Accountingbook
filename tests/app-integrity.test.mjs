// 跑法:node --test tests/
// 2026-12-04 加:2026-05-12 有一段程式被用 Big5 編碼、經 PowerShell 字串寫進 app.js,
// 反引號與 ${…} 被吃掉,整個 App 打開就語法錯誤、壞了將近 7 個月沒人發現。這支測試擋同類事故。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'

const root = new URL('../', import.meta.url)
const read = (name) => readFileSync(new URL(name, root))
const text = (name) => new TextDecoder('utf-8', { fatal: true }).decode(read(name))

test('殼層檔案都是正確的 UTF-8(不是 Big5 混進來)', () => {
  for (const f of ['index.html', 'app.js', 'styles.css', 'service-worker.js', 'manifest.webmanifest']) {
    assert.doesNotThrow(() => text(f), `${f} 不是有效的 UTF-8`)
  }
})

test('app.js 與 service-worker.js 語法正確', () => {
  assert.doesNotThrow(() => new Script(text('app.js'), { filename: 'app.js' }))
  assert.doesNotThrow(() => new Script(text('service-worker.js'), { filename: 'service-worker.js' }))
})

test('沒有被吃掉的表情符號或字串變數殘骸', () => {
  const src = text('app.js')
  assert.ok(!/['"`]\?\? /.test(src), '有字串以 "?? " 開頭:表情符號被轉成問號了')
  assert.ok(!/\(\[data-color="\\"\]\)/.test(src), '還有 [data-color="\\"] 這種被吃掉的樣板字串')
})

test('版本號三處一致:app.js、頁尾、更新紀錄第一條', () => {
  const app = text('app.js')
  const html = text('index.html')
  const v = app.match(/const APP_VERSION = "(\d+\.\d+\.\d+)"/)?.[1]
  assert.ok(v, 'app.js 找不到 APP_VERSION')
  const footer = html.match(/<summary>版本 v(\d+\.\d+\.\d+)\(/)?.[1]
  assert.equal(footer, v, '頁尾版本號跟 app.js 不一致')
  const firstLog = html.match(/<li><b>v(\d+\.\d+(?:\.\d+)?)\(/)?.[1]
  assert.equal(firstLog, v, '更新紀錄第一條不是目前版本')
})

test('檔尾的新功能都由 init() 呼叫(不再靠事後覆寫函式)', () => {
  const app = text('app.js')
  const init = app.slice(app.indexOf('function init()'), app.indexOf('function onCreateEntry('))
  for (const fn of ['setupThemePicker', 'setupStorageWarning', 'setupPinLock', 'setupNlpInput', 'setupNoteDatalist', 'checkVersionUpdate']) {
    assert.ok(init.includes(fn + '()'), `init() 沒有呼叫 ${fn}()`)
    assert.ok(app.includes(`function ${fn}(`), `找不到 function ${fn}`)
  }
  assert.ok(app.includes('function showAchievementPopup('), '成就彈窗函式不存在')
  assert.ok(!/^\s*(checkAchievements|applyTheme|onCreateEntry|setupThemePicker)\s*=\s*function/m.test(app), '又出現事後覆寫函式的寫法')
})
