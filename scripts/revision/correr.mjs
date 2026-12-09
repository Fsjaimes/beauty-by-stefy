// Abre una URL en Chrome headless (CDP, sin dependencias), evalúa una expresión async y,
// opcionalmente, guarda una captura.
// Uso: node scripts/revision/correr.mjs <url> <ancho> <alto> <archivo-expresion.js> [captura.png]
// El archivo de expresión contiene el cuerpo de una función async que devuelve un valor JSON.
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const [url, ancho, alto, archivoExpr, captura] = [
  process.argv[2], +process.argv[3], +process.argv[4], process.argv[5], process.argv[6],
]
const cuerpo = readFileSync(archivoExpr, 'utf8')
const puerto = 9333 + Math.floor(Math.random() * 400)
const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=/tmp/catalogo-cdp-perfil-${puerto}`,
    '--no-first-run', `--window-size=${ancho},${alto}`, 'about:blank'],
  { stdio: 'ignore' },
)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
let objetivos
for (let i = 0; i < 150; i++) {
  try {
    objetivos = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()
    if (objetivos.find((t) => t.type === 'page')) break
  } catch {}
  await esperar(200)
}
const ws = new WebSocket(objetivos.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pend = new Map()
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) }
}
const cmd = (method, params = {}) =>
  new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })

await cmd('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 768 })
await cmd('Page.enable')
await cmd('Page.navigate', { url })
await esperar(3000)
const r = await cmd('Runtime.evaluate', {
  expression: `(async () => { try { ${cuerpo} } catch (e) { return { errorScript: String(e && e.stack || e) } } })()`, awaitPromise: true, returnByValue: true,
})
console.log(JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails ?? r, null, 1))
if (captura) {
  const img = await cmd('Page.captureScreenshot', { format: 'png' })
  writeFileSync(captura, Buffer.from(img.result.data, 'base64'))
}
ws.close()
chrome.kill()
