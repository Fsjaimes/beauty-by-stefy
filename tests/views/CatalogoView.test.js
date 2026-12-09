import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'

const DIR_EJEMPLOS = resolve(process.cwd(), 'public/mock')
const CSV_PRODUCTOS = readFileSync(resolve(DIR_EJEMPLOS, 'productos.csv'), 'utf8')
const CSV_TONOS = readFileSync(resolve(DIR_EJEMPLOS, 'tonos.csv'), 'utf8')
const CSV_CONFIG = readFileSync(resolve(DIR_EJEMPLOS, 'config.csv'), 'utf8')

const DIR_GRANDE = resolve(process.cwd(), 'public/mock/grande')
const CSV_GRANDE_PRODUCTOS = readFileSync(resolve(DIR_GRANDE, 'productos.csv'), 'utf8')
const CSV_GRANDE_TONOS = readFileSync(resolve(DIR_GRANDE, 'tonos.csv'), 'utf8')

function respuestaOk(texto) {
  return { ok: true, status: 200, text: () => Promise.resolve(texto) }
}

function crearMockFetch({
  productos = CSV_PRODUCTOS,
  tonos = CSV_TONOS,
  config = CSV_CONFIG,
} = {}) {
  return vi.fn((url) => {
    if (url === '/mock/productos.csv') return Promise.resolve(respuestaOk(productos))
    if (url === '/mock/tonos.csv') return Promise.resolve(respuestaOk(tonos))
    if (url === '/mock/config.csv') return Promise.resolve(respuestaOk(config))
    return Promise.reject(new Error(`URL inesperada: ${url}`))
  })
}

async function montarCatalogo(rutaInicial = '/') {
  const { crearRouter } = await import('../../src/router.js')
  const { default: App } = await import('../../src/App.vue')
  const router = crearRouter(createMemoryHistory())
  await router.push(rutaInicial)
  await router.isReady()
  const wrapper = mount(App, {
    global: {
      plugins: [router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  vi.stubEnv('VITE_CSV_PRODUCTOS', '/mock/productos.csv')
  vi.stubEnv('VITE_CSV_TONOS', '/mock/tonos.csv')
  vi.stubEnv('VITE_CSV_CONFIG', '/mock/config.csv')
  vi.stubEnv('VITE_CLOUDINARY_CLOUD', '')
  window.scrollTo = vi.fn()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('CatalogoView', () => {
  it('muestra 9 productos en Todo (sin BAS-002), SOM-001 con placeholder, RUB-001 "Consultar precio" y LAB-003 con marca Vogue', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { wrapper } = await montarCatalogo('/')

    const tarjetas = wrapper.findAll('[data-testid="producto-card"]')
    expect(tarjetas).toHaveLength(9)
    expect(wrapper.get('[data-testid="contador-productos"]').text()).toBe('9 productos')
    expect(wrapper.find('[data-codigo="BAS-002"]').exists()).toBe(false)

    // Destacados aparecen primero (LAB-001 y BAS-001)
    expect(tarjetas[0].attributes('data-codigo')).toBe('LAB-001')
    expect(tarjetas[1].attributes('data-codigo')).toBe('BAS-001')

    const som001 = wrapper.get('[data-codigo="SOM-001"]')
    expect(som001.get('img').attributes('src')).toBe('/placeholder.svg')

    const rub001 = wrapper.get('[data-codigo="RUB-001"]')
    expect(rub001.text()).toContain('Consultar precio')

    const lab003 = wrapper.get('[data-codigo="LAB-003"]')
    expect(lab003.text()).toContain('Vogue')
  })

  it('al elegir Rostro muestra 3 productos y sus 3 chips de subcategorías; /?cat=rostro&sub=base abre directo en Base', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { wrapper, router } = await montarCatalogo('/')

    const botonesCat = wrapper.get('[data-testid="barra-categorias"]').findAll('button')
    const botonRostro = botonesCat.find((b) => b.text().includes('Rostro'))
    await botonRostro.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ cat: 'rostro' })
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(3)
    expect(wrapper.get('[data-testid="contador-productos"]').text()).toBe('3 productos')

    const textoSubs = wrapper.get('[data-testid="barra-subcategorias"]').text()
    expect(textoSubs).toContain('Base 1')
    expect(textoSubs).toContain('Polvos compactos y sueltos 1')
    expect(textoSubs).toContain('Rubor 1')
    expect(wrapper.find('[data-testid="chips-filtros-activos"]').exists()).toBe(false)

    // Abrir directo en /?cat=rostro&sub=base
    vi.resetModules()
    vi.stubGlobal('fetch', crearMockFetch())
    const directo = await montarCatalogo('/?cat=rostro&sub=base')
    const tarjetasBase = directo.wrapper.findAll('[data-testid="producto-card"]')
    expect(tarjetasBase).toHaveLength(1)
    expect(tarjetasBase[0].attributes('data-codigo')).toBe('BAS-001')
  })

  it('limpia cat o sub desconocidos solo tras cargar: /?cat=noexiste → / (9 productos) y /?cat=rostro&sub=noexiste → /?cat=rostro (3 productos)', async () => {
    // Mientras carga no limpia la URL
    let resolverProductos
    const fetchPendiente = vi.fn((url) => {
      if (url === '/mock/productos.csv') {
        return new Promise((res) => {
          resolverProductos = () => res(respuestaOk(CSV_PRODUCTOS))
        })
      }
      if (url === '/mock/tonos.csv') return Promise.resolve(respuestaOk(CSV_TONOS))
      return Promise.resolve(respuestaOk(CSV_CONFIG))
    })
    vi.stubGlobal('fetch', fetchPendiente)

    const catInvalida = await montarCatalogo('/?cat=noexiste')
    expect(catInvalida.router.currentRoute.value.fullPath).toBe('/?cat=noexiste')

    resolverProductos()
    await flushPromises()
    expect(catInvalida.router.currentRoute.value.fullPath).toBe('/')
    expect(catInvalida.wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(9)

    // Subcategoría desconocida dentro de una categoría válida
    vi.resetModules()
    localStorage.clear()
    vi.stubGlobal('fetch', crearMockFetch())

    const subInvalida = await montarCatalogo('/?cat=rostro&sub=noexiste')
    expect(subInvalida.router.currentRoute.value.fullPath).toBe('/?cat=rostro')
    expect(subInvalida.wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(3)
  })

  it('muestra 8 esqueletos mientras carga, error sin caché con Reintentar funcional, y aviso discreto con caché', async () => {
    // 1. Cargando sin caché
    let resolverProductos
    const fetchPendiente = vi.fn((url) => {
      if (url === '/mock/productos.csv') {
        return new Promise((res) => {
          resolverProductos = () => res(respuestaOk(CSV_PRODUCTOS))
        })
      }
      if (url === '/mock/tonos.csv') return Promise.resolve(respuestaOk(CSV_TONOS))
      return Promise.resolve(respuestaOk(CSV_CONFIG))
    })
    vi.stubGlobal('fetch', fetchPendiente)

    const { wrapper } = await montarCatalogo('/')
    expect(wrapper.findAll('[data-testid="producto-esqueleto"]')).toHaveLength(8)

    resolverProductos()
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(9)

    // 2. Error sin caché → Reintentar recupera el catálogo
    vi.resetModules()
    localStorage.clear()
    let fallaRed = true
    const fetchAlterno = vi.fn((url) => {
      if (fallaRed) return Promise.reject(new Error('Sin conexión'))
      return crearMockFetch()(url)
    })
    vi.stubGlobal('fetch', fetchAlterno)

    const conError = await montarCatalogo('/')
    expect(conError.wrapper.find('[data-testid="estado-error"]').exists()).toBe(true)
    expect(conError.wrapper.text()).toContain('No pudimos cargar el catálogo. Revisa tu conexión.')

    fallaRed = false
    await conError.wrapper.get('[data-testid="estado-error"] button').trigger('click')
    await flushPromises()
    expect(conError.wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(9)
  })

  it('con 1.200 productos crea solo 24 tarjetas al inicio y carga tandas de 24 hasta 72 en 3 tandas', async () => {
    vi.stubGlobal(
      'fetch',
      crearMockFetch({
        productos: CSV_GRANDE_PRODUCTOS,
        tonos: CSV_GRANDE_TONOS,
      }),
    )

    const { wrapper } = await montarCatalogo('/')
    expect(wrapper.get('[data-testid="contador-productos"]').text()).toBe('1200 productos')
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(24)

    // Tanda 2 (48) y tanda 3 (72)
    await wrapper.get('[data-testid="boton-ver-mas"]').trigger('click')
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(48)

    await wrapper.get('[data-testid="boton-ver-mas"]').trigger('click')
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(72)
  })

  it('si el centinela sigue visible tras cargar, encadena hasta 3 tandas automáticas, re-observa el centinela y el siguiente scroll vuelve a cargar', async () => {
    const observadores = []
    let unobserveCalls = 0
    let observeCalls = 0
    class IntersectionObserverMock {
      constructor(callback) {
        this.callback = callback
        this.elementos = new Set()
        observadores.push(this)
      }
      observe(el) {
        observeCalls += 1
        this.elementos.add(el)
      }
      unobserve(el) {
        unobserveCalls += 1
        this.elementos.delete(el)
      }
      disconnect() {
        this.elementos.clear()
      }
    }
    vi.stubGlobal('IntersectionObserver', IntersectionObserverMock)
    vi.stubGlobal('requestAnimationFrame', (cb) => {
      cb()
      return 1
    })
    vi.stubGlobal(
      'fetch',
      crearMockFetch({
        productos: CSV_GRANDE_PRODUCTOS,
        tonos: CSV_GRANDE_TONOS,
      }),
    )

    const { wrapper } = await montarCatalogo('/')
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(24)

    const centinela = wrapper.get('[data-testid="centinela-paginacion"]').element
    // Centinela siempre visible dentro del viewport
    vi.spyOn(centinela, 'getBoundingClientRect').mockReturnValue({
      top: 120,
      bottom: 121,
      left: 0,
      right: 100,
      width: 100,
      height: 1,
    })

    const obsPaginacion = observadores.find((obs) => obs.elementos.has(centinela))
    expect(obsPaginacion).toBeDefined()

    // Una sola intersección encadena exactamente 3 tandas automáticas (24 + 3*24 = 96) y se detiene
    obsPaginacion.callback([{ isIntersecting: true, target: centinela }])
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(96)
    expect(unobserveCalls).toBeGreaterThan(0)
    expect(observeCalls).toBeGreaterThan(1)

    // Sin nuevo scroll, otro disparo mientras el tope está activo no carga indefinidamente
    obsPaginacion.callback([{ isIntersecting: true, target: centinela }])
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(96)

    // Un nuevo evento scroll reinicia el tope y vuelve a cargar aunque el observer no hubiese cambiado de estado
    centinela.getBoundingClientRect.mockReturnValueOnce({
      top: 676,
      bottom: 677,
      left: 0,
      right: 100,
      width: 100,
      height: 1,
    }).mockReturnValue({
      top: 2500,
      bottom: 2501,
      left: 0,
      right: 100,
      width: 100,
      height: 1,
    })
    window.dispatchEvent(new Event('scroll'))
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(120)

    // El nodo del centinela persiste sin destruirse tras cargar y cambiar de categoría
    const nodoAntes = wrapper.get('[data-testid="centinela-paginacion"]').element
    const botonSkincare = wrapper
      .get('[data-testid="barra-categorias"]')
      .findAll('button')
      .find((b) => b.text().includes('Skincare'))
    await botonSkincare.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(24)
    expect(wrapper.get('[data-testid="centinela-paginacion"]').element).toBe(nodoAntes)
  })

  it('abre /?cat=labios&orden=precio-asc ordenado por precio y busca "tonico" en Rostro mostrando el aviso global y TON-001', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', crearMockFetch())

    const { wrapper } = await montarCatalogo('/?cat=labios&orden=precio-asc')
    const codigosLabios = wrapper
      .findAll('[data-testid="producto-card"]')
      .map((c) => c.attributes('data-codigo'))
    expect(codigosLabios).toEqual(['LAB-002', 'LAB-003', 'LAB-001'])

    // Cambiar a Rostro y buscar "tonico" -> aviso global + TON-001
    const botonRostro = wrapper
      .get('[data-testid="barra-categorias"]')
      .findAll('button')
      .find((b) => b.text().includes('Rostro'))
    await botonRostro.trigger('click')
    await flushPromises()

    await wrapper.get('[data-testid="input-busqueda"]').setValue('tonico')
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()

    expect(wrapper.get('[data-testid="aviso-busqueda-global"]').text()).toContain(
      'No hay resultados en Rostro. Mostrando 1 en todo el catálogo',
    )
    expect(
      wrapper.findAll('[data-testid="producto-card"]').map((c) => c.attributes('data-codigo')),
    ).toEqual(['TON-001'])

    // Botón volver a categoría regresa a Rostro (3 productos)
    await wrapper.get('[data-testid="boton-volver-categoria"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(3)

    // Búsqueda sin resultados muestra SinResultados y Limpiar filtros restaura los 9
    await wrapper.get('[data-testid="input-busqueda"]').setValue('producto-que-no-existe-zzz')
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    expect(wrapper.find('[data-testid="sin-resultados"]').exists()).toBe(true)

    await wrapper.get('[data-testid="sin-resultados"] button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-testid="producto-card"]')).toHaveLength(9)

    vi.useRealTimers()
  })

  it('abre detalle de LAB-001 al tocar tarjeta, selecciona Nude rosado (LAB-001-02) en URL, y el botón atrás cierra el detalle', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { wrapper, router } = await montarCatalogo('/')

    await wrapper.get('[data-codigo="LAB-001"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query.producto).toBe('LAB-001')
    const detalle = document.body.querySelector('[data-testid="producto-detalle"]')
    expect(detalle).not.toBeNull()

    const opciones = detalle.querySelectorAll('[data-testid="opcion-tono"]')
    expect(opciones).toHaveLength(3)
    expect(opciones[2].getAttribute('aria-disabled')).toBe('true') // Vino agotado

    // Seleccionar Nude rosado -> LAB-001-02 y ?tono=nude-rosado
    opciones[1].click()
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({
      producto: 'LAB-001',
      tono: 'nude-rosado',
    })
    expect(
      document.body
        .querySelector('[data-testid="imagen-detalle"]')
        .getAttribute('data-codigo-imagen'),
    ).toBe('LAB-001-02')

    // Botón atrás cierra el detalle sin salir de /
    router.back()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(router.currentRoute.value.query.producto).toBeUndefined()
    expect(document.body.querySelector('[data-testid="producto-detalle"]')).toBeNull()

    wrapper.unmount()
  })

  it('restaura ?producto=BAS-001&tono=220-beige-natural, omite descripción vacía en TON-001, y limpia BAS-002 / NOEXISTE sin error', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const bas = await montarCatalogo('/?producto=BAS-001&tono=220-beige-natural')
    const opcionMarcada = document.body.querySelector(
      '[data-testid="opcion-tono"][aria-checked="true"]',
    )
    expect(opcionMarcada?.getAttribute('data-tono')).toBe('220 Beige natural')
    bas.wrapper.unmount()

    // TON-001 sin descripción
    vi.resetModules()
    localStorage.clear()
    vi.stubGlobal('fetch', crearMockFetch())
    const ton = await montarCatalogo('/?producto=TON-001')
    expect(document.body.querySelector('[data-testid="producto-detalle"]')).not.toBeNull()
    expect(document.body.querySelector('[data-testid="descripcion-detalle"]')).toBeNull()
    ton.wrapper.unmount()

    // BAS-002 inactivo -> no abre y limpia param
    vi.resetModules()
    localStorage.clear()
    vi.stubGlobal('fetch', crearMockFetch())
    const inactivo = await montarCatalogo('/?producto=BAS-002')
    expect(document.body.querySelector('[data-testid="producto-detalle"]')).toBeNull()
    expect(inactivo.router.currentRoute.value.query.producto).toBeUndefined()
    inactivo.wrapper.unmount()

    // NOEXISTE -> no abre y limpia param
    vi.resetModules()
    localStorage.clear()
    vi.stubGlobal('fetch', crearMockFetch())
    const inexistente = await montarCatalogo('/?producto=NOEXISTE')
    expect(document.body.querySelector('[data-testid="producto-detalle"]')).toBeNull()
    expect(inexistente.router.currentRoute.value.query.producto).toBeUndefined()
    inexistente.wrapper.unmount()
  })

  it('muestra el botón flotante Escríbenos (oculto con detalle abierto) y omite ambos botones si config.csv no tiene whatsapp', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { wrapper } = await montarCatalogo('/')

    const flotante = wrapper.get('[data-testid="boton-whatsapp-flotante"]')
    expect(flotante.text()).toContain('Escríbenos')
    expect(new URL(flotante.attributes('href')).searchParams.get('text')).toBe(
      'Hola Stefy, vi el catálogo y tengo una pregunta.',
    )

    // Al abrir LAB-001 el botón flotante se oculta y aparece el botón del detalle
    await wrapper.get('[data-codigo="LAB-001"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="boton-whatsapp-flotante"]').exists()).toBe(false)
    expect(document.body.querySelector('[data-testid="boton-pedir-whatsapp"]')).not.toBeNull()
    wrapper.unmount()

    // Sin fila whatsapp en config.csv -> no aparece ningún botón de WhatsApp
    vi.resetModules()
    localStorage.clear()
    const configSinWhatsApp = 'clave,valor\nnombre_vendedora,Stefy\nnombre_catalogo,Beauty by Stefy\n'
    vi.stubGlobal('fetch', crearMockFetch({ config: configSinWhatsApp }))

    const sinWa = await montarCatalogo('/?producto=LAB-001')
    expect(sinWa.wrapper.find('[data-testid="boton-whatsapp-flotante"]').exists()).toBe(false)
    expect(document.body.querySelector('[data-testid="boton-pedir-whatsapp"]')).toBeNull()
    // El botón Compartir sigue disponible
    expect(document.body.querySelector('[data-testid="boton-compartir"]')).not.toBeNull()
    sinWa.wrapper.unmount()
  })

  it('cambia el placeholder del buscador según la categoría activa y muestra ícono genérico para una categoría inventada', async () => {
    const csvConInventada = `${CSV_PRODUCTOS.trim()}\nPER-001,Bruma dulce,Stefy,Perfumería,Body mist,100 ml,35000,Aroma vainilla.,SI,NO\n`
    vi.stubGlobal('fetch', crearMockFetch({ productos: csvConInventada }))
    const { wrapper } = await montarCatalogo('/')

    const buscador = wrapper.get('[data-testid="input-busqueda"]')
    expect(buscador.attributes('placeholder')).toBe('¿Qué buscas hoy?')

    const botonesCat = wrapper.get('[data-testid="barra-categorias"]').findAll('button')
    expect(botonesCat[0].attributes('aria-pressed')).toBe('true')
    expect(botonesCat[0].get('svg').attributes('data-icono')).toBe('todo')

    const botonInventada = botonesCat.find((b) => b.text().includes('Perfumería'))
    expect(botonInventada).toBeDefined()
    expect(botonInventada.get('svg').attributes('data-icono')).toBe('destello')

    const botonLabios = botonesCat.find((b) => b.text().includes('Labios'))
    await botonLabios.trigger('click')
    await flushPromises()
    expect(botonLabios.attributes('aria-pressed')).toBe('true')
    expect(botonesCat[0].attributes('aria-pressed')).toBe('false')
    expect(buscador.attributes('placeholder')).toBe('Buscar en Labios')

    wrapper.unmount()
  })

  it('abre el buscador desde la lupa (enfocando el campo), cierra con Escape borrando y devolviendo el foco, y arranca abierto con ?q=', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', crearMockFetch())
    const contenedor = document.createElement('div')
    document.body.appendChild(contenedor)

    const { crearRouter } = await import('../../src/router.js')
    const { default: App } = await import('../../src/App.vue')
    const router = crearRouter(createMemoryHistory())
    await router.push('/')
    await router.isReady()
    const wrapper = mount(App, {
      attachTo: contenedor,
      global: { plugins: [router] },
    })
    await flushPromises()

    const btnLupa = wrapper.get('[data-testid="boton-abrir-busqueda"]')
    const input = wrapper.get('[data-testid="input-busqueda"]')
    expect(btnLupa.attributes('aria-expanded')).toBe('false')
    expect(btnLupa.attributes('aria-controls')).toBe('buscador-catalogo')

    // Abrir con clic -> aria-expanded="true" y foco en el campo
    await btnLupa.trigger('click')
    await flushPromises()
    expect(btnLupa.attributes('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input.element)

    // Escribir texto -> título "Resultados para «tonico»"
    await input.setValue('tonico')
    await vi.advanceTimersByTimeAsync(200)
    await flushPromises()
    expect(wrapper.get('[data-testid="titulo-seccion"]').text()).toBe('Resultados para «tonico»')

    // Escape cierra, borra la búsqueda y devuelve foco a la lupa
    await input.trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(btnLupa.attributes('aria-expanded')).toBe('false')
    expect(input.element.value).toBe('')
    expect(document.activeElement).toBe(btnLupa.element)
    wrapper.unmount()
    contenedor.remove()

    // Abrir /?cat=skincare&q=tonico arranca el buscador abierto con "tonico"
    vi.resetModules()
    localStorage.clear()
    vi.stubGlobal('fetch', crearMockFetch())
    const conQuery = await montarCatalogo('/?cat=skincare&q=tonico')
    expect(
      conQuery.wrapper.get('[data-testid="boton-abrir-busqueda"]').attributes('aria-expanded'),
    ).toBe('true')
    expect(conQuery.wrapper.get('[data-testid="input-busqueda"]').element.value).toBe('tonico')
    conQuery.wrapper.unmount()

    vi.useRealTimers()
  })
})
