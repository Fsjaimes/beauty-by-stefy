const esp = (ms) => new Promise((r) => setTimeout(r, ms))
const codigos = () => [...document.querySelectorAll('[data-testid=producto-card]')].map((e) => e.dataset.codigo)
const ir = async (q) => { history.replaceState(null, '', q); window.dispatchEvent(new PopStateEvent('popstate')); await esp(700) }
const buscador = () => document.querySelector('input[type=search]') || document.querySelector('input[placeholder*="usca"]')
const escribir = async (t) => { const i = buscador(); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); await esp(600) }
const r = {}
await escribir('labial mate'); r.labialMate = codigos()
await escribir('VOGUE'); r.vogue = codigos()
await escribir(''); 
await ir('/?cat=labios&marca=samy'); r.samyLabios = codigos()
await ir('/?cat=labios&orden=precio-asc'); r.labiosPrecioAsc = codigos()
await ir('/?cat=rostro'); await escribir('tonico'); r.tonicoEnRostro = { codigos: codigos(), aviso: (document.body.innerText.match(/No hay resultados en[^\n]*/) || [null])[0] }
await escribir('')
await ir('/?cat=primer+y+fijadores'); r.formatoViejo = location.search
await ir('/?cat=Labios&sub=Labiales'); r.mayusculas = location.search
await ir('/?q=zzzz'); r.sinResultados = { texto: (document.body.innerText.match(/Sin resultados|No encontramos[^\n]*/) || [null])[0], tarjetas: codigos().length }
const btn = [...document.querySelectorAll('button')].find((b) => /Limpiar filtros/i.test(b.textContent)); btn?.click(); await esp(600)
r.trasLimpiar = { url: location.search, tarjetas: codigos().length }
await ir('/?cat=rostro&marca=samy,esika&min=20000&orden=precio-desc'); r.combinado = { url: location.search, codigos: codigos() }
r.buscadorTipo = buscador()?.outerHTML.slice(0, 160)
return r
