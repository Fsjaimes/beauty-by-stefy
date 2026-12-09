const esp = (ms) => new Promise((r) => setTimeout(r, ms))
const ir = async (q) => { history.replaceState(null, '', q); window.dispatchEvent(new PopStateEvent('popstate')); await esp(700) }
const dlg = () => document.querySelector('[role=dialog][aria-labelledby=titulo-detalle-producto]')
const waLinks = (raiz = document) => [...raiz.querySelectorAll('a[href*="wa.me"]')]
const dec = (a) => a && { texto: a.textContent.replace(/\s+/g, ' ').trim(), target: a.target, rel: a.rel, msg: decodeURIComponent(a.href.split('text=')[1] || '') }
const r = {}
await ir('/')
r.flotante = waLinks().map(dec)
await ir('/?producto=LAB-001&tono=rojo-pasion')
r.detalleConTono = waLinks(dlg()).map(dec)
r.flotanteConDetalleAbierto = waLinks().filter((a) => !dlg().contains(a)).filter((a) => a.offsetParent !== null).length
await ir('/?producto=LAB-001')
r.detalleSinTono = dec(waLinks(dlg())[0])?.msg
await ir('/?producto=RUB-001')
r.sinPrecio = dec(waLinks(dlg())[0])?.msg
await ir('/?producto=TON-001')
r.sinTonos = dec(waLinks(dlg())[0])?.msg
// Compartir: forzar ruta de portapapeles
let copiado = null
try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }) } catch {}
navigator.clipboard.writeText = async (t) => { copiado = t }
const btnComp = [...dlg().querySelectorAll('button')].find((b) => /Compartir/.test(b.textContent))
btnComp?.click(); await esp(400)
r.compartir = { copiado, aviso: (dlg().innerText.match(/Enlace copiado/) || [null])[0] }
// Espacio inferior: el último contenido del detalle no queda bajo el botón fijo
const boton = waLinks(dlg())[0]
const rb = boton.getBoundingClientRect()
const panel = dlg()
panel.scrollTop = 99999; await esp(200)
const textos = [...panel.querySelectorAll('p,span,button,a,h2,h3')].filter((e) => e !== boton && !boton.contains(e) && e.offsetParent && e.textContent.trim())
const ultimo = textos.reduce((m, e) => (e.getBoundingClientRect().bottom > m.getBoundingClientRect().bottom && !e.contains(boton) ? e : m), textos[0])
r.espacio = { botonTop: Math.round(boton.getBoundingClientRect().top), ultimoTexto: ultimo.textContent.trim().slice(0, 40), ultimoBottom: Math.round(ultimo.getBoundingClientRect().bottom), alto: innerHeight, posicionBoton: getComputedStyle(boton.closest('[class*=fixed],[class*=sticky]') || boton).position }
return r
