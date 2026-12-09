// Simula la Function y Cloudinary: no toca servicios reales.
const esp = (ms) => new Promise((r) => setTimeout(r, ms))
const $ = (id) => document.querySelector(`[data-testid=${id}]`)
const $$ = (id) => [...document.querySelectorAll(`[data-testid=${id}]`)]
const escribir = async (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); await esp(400) }
const llamadas = []
const fetchOriginal = window.fetch
window.fetch = async (url, op = {}) => {
  if (String(url).includes('/api/firma-subida')) {
    const clave = new Headers(op.headers).get('X-Clave-Subida')
    llamadas.push({ clave, body: op.body })
    if (clave !== 'buena') return new Response('{"error":"Clave incorrecta."}', { status: 401 })
    return new Response(JSON.stringify({ cloudName: 'demo', apiKey: '123', timestamp: 1, signature: 'abc', params: { public_id: 'catalogo/' + JSON.parse(op.body).codigo, overwrite: 'true' } }), { status: 200 })
  }
  return fetchOriginal(url, op)
}
const subidas = []
const XHR = window.XMLHttpRequest
window.XMLHttpRequest = function () {
  const x = { upload: {}, status: 0, responseText: '', headers: {} }
  x.open = (m, u) => { x.url = u }
  x.setRequestHeader = () => {}
  x.send = (fd) => {
    subidas.push({ url: x.url, campos: [...fd.entries()].map(([k, v]) => [k, v instanceof Blob ? `blob ${v.type} ${v.size}` : v]) })
    let p = 0
    const t = setInterval(() => { p += 50; x.upload.onprogress?.({ lengthComputable: true, loaded: p, total: 100 }); if (p >= 100) { clearInterval(t); x.status = 200; x.readyState = 4; x.responseText = JSON.stringify({ public_id: 'catalogo/LAB-001', version: 1712345678, secure_url: 'https://res.cloudinary.com/demo/image/upload/v1712345678/catalogo/LAB-001.jpg' }); x.onload?.(); x.onreadystatechange?.() } }, 150)
  }
  x.abort = () => {}
  return x
}
const r = { pasos: {} }
localStorage.removeItem('subir:clave'); 
r.pasos.inicio = { paso: !!$('paso-clave'), robots: document.querySelector('meta[name=robots]')?.content }
const elegirFoto = async () => {
  const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const g = c.getContext('2d'); g.fillStyle = '#8C6999'; g.fillRect(0, 0, 3000, 2000)
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'))
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'foto.png', { type: 'image/png' }))
  const inp = $('input-galeria'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); await esp(1200)
}
const elegirProducto = async (q) => { await escribir($('input-buscar-producto'), q); $$('item-producto-subir')[0].click(); await esp(400) }
// 1) Clave equivocada: avanza, y al subir la Function responde 401
await escribir($('input-clave'), 'mala'); $('boton-continuar-clave').click(); await esp(500)
await elegirProducto('lab-001'); await elegirFoto(); $('boton-subir-foto').click(); await esp(800)
r.pasos.claveMala = { vuelveAPedirClave: !!$('paso-clave'), error: $('error-clave')?.textContent.trim(), claveGuardada: localStorage.getItem('subir:clave') }
// 2) Clave buena
await escribir($('input-clave'), 'buena'); $('boton-continuar-clave').click(); await esp(500)
r.pasos.claveBuena = { buscar: !!$('paso-elegir-producto') || !!$('paso-subir-foto'), claveGuardada: localStorage.getItem('subir:clave') }
if ($('boton-cambiar-producto')) { $('boton-cambiar-producto').click(); await esp(300) }
await escribir($('input-buscar-producto'), 'bas'); r.pasos.buscarBas = $$('item-producto-subir').map((e) => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 70))
await elegirProducto('lab-001')
r.pasos.destinos = { principal: !!$('destino-principal'), tonos: $$('destino-tono').map((e) => e.textContent.replace(/\s+/g, ' ').trim()), sugerencias: $$('sugerencia-codigo-tono').map((e) => e.textContent.replace(/\s+/g, ' ').trim()) }
r.pasos.inputs = { camara: $('input-camara')?.getAttribute('capture'), accept: $('input-galeria')?.accept }
await elegirFoto()
r.pasos.vistaPrevia = !!$('vista-previa-foto')
$('boton-subir-foto').click(); await esp(200)
r.pasos.progresoVisible = !!$('barra-progreso')
await esp(1300)
const sub = subidas[subidas.length - 1]
r.subida = sub && { url: sub.url, campos: sub.campos }
r.pasos.resultado = { visible: !!$('paso-resultado'), img: $('imagen-resultado')?.getAttribute('src'), texto: $('paso-resultado')?.innerText.replace(/\n+/g, ' | ') }
r.llamadas = llamadas.map((l) => ({ clave: l.clave, body: l.body }))
return r
