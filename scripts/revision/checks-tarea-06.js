const esp = (ms) => new Promise((r) => setTimeout(r, ms))
const ir = async (q) => { history.replaceState(null, '', q); window.dispatchEvent(new PopStateEvent('popstate')); await esp(700) }
const dlg = () => document.querySelector('[role=dialog][aria-labelledby=titulo-detalle-producto]')
const tarjeta = (c) => document.querySelector(`[data-testid=producto-card][data-codigo="${c}"]`)
const r = {}
// Abrir desde la tarjeta
await ir('/')
const largoInicial = history.length
tarjeta('LAB-001').click(); await esp(600)
r.abrir = { url: location.search, dialogo: !!dlg(), foco: document.activeElement?.getAttribute('aria-label'), scrollBloqueado: document.body.style.overflow }
const radios = [...dlg().querySelectorAll('[role=radio]')]
r.tonos = radios.map((b) => ({ t: b.textContent.replace(/\s+/g, ' ').trim(), off: b.getAttribute('aria-disabled') }))
r.titulo = dlg().querySelector('[role=radiogroup]') && document.getElementById(dlg().querySelector('[role=radiogroup]').getAttribute('aria-labelledby'))?.textContent.trim()
const img = () => dlg().querySelector('img')?.getAttribute('src')
r.imgAntes = img()
radios.find((b) => /Vino/.test(b.textContent)).click(); await esp(300)
r.vinoNoSeleccionable = { url: location.search, checked: radios.find((b) => /Vino/.test(b.textContent)).getAttribute('aria-checked') }
radios.find((b) => /Nude/.test(b.textContent)).click(); await esp(400)
r.nude = { url: location.search, img: img() }
// Tab no sale del modal
let fuera = false
for (let i = 0; i < 15; i++) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); await esp(20); if (!dlg().contains(document.activeElement)) fuera = true }
r.tabAtrapado = !fuera
// Cerrar con botón atrás
history.back(); await esp(700)
r.trasAtras = { url: location.search, dialogo: !!dlg(), foco: document.activeElement?.dataset?.codigo, scroll: document.body.style.overflow, historial: history.length - largoInicial }
// Abrir y cerrar con la X, luego ver a dónde lleva atrás
tarjeta('BAS-001').click(); await esp(500)
dlg().querySelector('[aria-label="Cerrar detalle"]').click(); await esp(500)
r.trasCerrarX = { url: location.search, historialExtra: history.length - largoInicial }
history.back(); await esp(700)
r.atrasTrasCerrarX = { url: location.search, dialogo: !!dlg() }
// Enlace con tono y casos inválidos
await ir('/?producto=BAS-001&tono=220-beige-natural'); r.enlaceTono = { url: location.search, marcado: [...dlg().querySelectorAll('[role=radio][aria-checked=true]')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()) }
await ir('/?producto=BAS-002'); r.inactivo = { url: location.search, dialogo: !!dlg() }
await ir('/?producto=NOEXISTE'); r.noExiste = { url: location.search, dialogo: !!dlg() }
await ir('/?producto=TON-001'); r.ton = { textoDetalle: dlg().innerText.replace(/\n+/g, ' | ').slice(0, 300), radios: dlg().querySelectorAll('[role=radio]').length }
await ir('/?producto=LAB-002'); r.lab002 = { titulo: document.getElementById(dlg().querySelector('[role=radiogroup]')?.getAttribute('aria-labelledby'))?.textContent.trim() }
// Enlace de categoría dentro del detalle
const enlaceCat = [...dlg().querySelectorAll('a,button')].find((a) => /Labiales/.test(a.textContent)); enlaceCat?.click(); await esp(700)
r.enlaceSubcategoria = { url: location.search, dialogo: !!dlg() }
await ir('/?producto=LAB-001&tono=nude-rosado')
return r
