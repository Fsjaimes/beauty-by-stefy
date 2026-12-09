// Mide la carga automática en Chrome headless vía CDP. Uso: node medir.mjs <url> <ancho> <alto>
import { spawn } from 'node:child_process'
const [url, ancho, alto] = [process.argv[2], +process.argv[3], +process.argv[4]]
const puerto = 9333 + Math.floor(Math.random()*200)
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=/tmp/catalogo-cdp-perfil-${puerto}`, '--no-first-run', `--window-size=${ancho},${alto}`, 'about:blank'], { stdio: 'ignore' })
const esperar = ms => new Promise(r => setTimeout(r, ms))
let objetivos
for (let i = 0; i < 150; i++) { try { objetivos = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json(); if (objetivos.find(t=>t.type==='page')) break } catch {} await esperar(200) }
const ws = new WebSocket(objetivos.find(t=>t.type==='page').webSocketDebuggerUrl)
await new Promise(r => ws.onopen = r)
let id = 0; const pend = new Map()
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } }
const cmd = (method, params={}) => new Promise(r => { const i=++id; pend.set(i, r); ws.send(JSON.stringify({ id:i, method, params })) })
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value
await cmd('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: ancho < 768 })
await cmd('Page.navigate', { url }); await esperar(3000)
const res = await ev(`(async()=>{ const n=()=>document.querySelectorAll('[data-testid=producto-card]').length; const esp=ms=>new Promise(r=>setTimeout(r,ms));
  for(let i=0;i<60 && n()<1200;i++){ window.scrollTo({top:9999999,behavior:'instant'}); await esp(400); }
  const fin={tarjetas:n(), centinelaVisible: getComputedStyle(document.querySelector('[data-testid=centinela-paginacion]')).display!=='none', boton: !!document.querySelector('[data-testid=boton-ver-mas]')};
  window.scrollTo({top:0,behavior:'instant'}); await esp(300);
  document.querySelectorAll('[data-testid=barra-categorias] button')[1].click(); await esp(800);
  const cat={url: location.search, tarjetas:n(), total: document.querySelector('[data-testid=contador-productos]').textContent.trim()};
  const seq=[n()]; for(let i=0;i<4;i++){ window.scrollTo({top:9999999,behavior:'instant'}); await esp(1000); seq.push(n()); }
  return {fin, cat, seqCategoria: seq} })()`)
console.log(JSON.stringify(res))
ws.close(); chrome.kill()
