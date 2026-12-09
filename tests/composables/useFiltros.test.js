import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { effectScope, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFiltros } from '../../src/composables/useFiltros.js'

const DIR_EJEMPLOS = resolve(process.cwd(), 'docs/datos-ejemplo')
const CSV_PRODUCTOS = readFileSync(resolve(DIR_EJEMPLOS, 'productos.csv'), 'utf8')
const CSV_TONOS = readFileSync(resolve(DIR_EJEMPLOS, 'tonos.csv'), 'utf8')
const CSV_CONFIG = readFileSync(resolve(DIR_EJEMPLOS, 'config.csv'), 'utf8')

async function cargarProductosEjemplo() {
  vi.resetModules()
  localStorage.clear()
  vi.stubEnv('VITE_CSV_PRODUCTOS', '/mock/productos.csv')
  vi.stubEnv('VITE_CSV_TONOS', '/mock/tonos.csv')
  vi.stubEnv('VITE_CSV_CONFIG', '/mock/config.csv')
  vi.stubGlobal(
    'fetch',
    vi.fn((url) => {
      const mapa = {
        '/mock/productos.csv': CSV_PRODUCTOS,
        '/mock/tonos.csv': CSV_TONOS,
        '/mock/config.csv': CSV_CONFIG,
      }
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(mapa[url]) })
    }),
  )
  const { useCatalogo } = await import('../../src/composables/useCatalogo.js')
  const cat = useCatalogo()
  await cat.recargar()
  return cat.productos.value
}

async function crearEntorno(rutaInicial = '/', listaInicial = null) {
  const productosBase = listaInicial ?? (await cargarProductosEjemplo())
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  })
  await router.push(rutaInicial)
  await router.isReady()

  const productos = ref(productosBase)
  const scope = effectScope()
  const filtros = scope.run(() =>
    useFiltros(productos, { router }),
  )

  return { filtros, router, productos, scope }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useFiltros', () => {
  it('busca por palabras con AND, sin tildes ni mayúsculas, con debounce de 200 ms', async () => {
    const { filtros, scope } = await crearEntorno('/')

    // "labial mate" -> solo LAB-001
    filtros.busqueda.value = 'labial mate'
    // Antes de 200 ms aún no aplica
    expect(filtros.resultados.value).toHaveLength(9)
    await vi.advanceTimersByTimeAsync(200)
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['LAB-001'])

    // "VOGUE" -> LAB-001 y LAB-003
    filtros.busqueda.value = 'VOGUE'
    await vi.advanceTimersByTimeAsync(200)
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['LAB-001', 'LAB-003'])

    // "esika" sin tilde encuentra Ésika (PES-001 y POL-001)
    filtros.busqueda.value = 'esika'
    await vi.advanceTimersByTimeAsync(200)
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['PES-001', 'POL-001'])

    scope.stop()
  })

  it('combina categoría (una a la vez), marcas (OR) y rango de precio (excluyendo null)', async () => {
    const { filtros, scope } = await crearEntorno('/')

    // Marca Samy + categoría Labios -> solo LAB-002
    filtros.categoria.value = 'labios'
    filtros.marcas.value = ['samy']
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['LAB-002'])

    // Marcas Samy OR Vogue en Labios -> LAB-001, LAB-002, LAB-003
    filtros.marcas.value = ['samy', 'vogue']
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['LAB-001', 'LAB-002', 'LAB-003'])

    // Precio min/max excluye RUB-001 (precio null)
    filtros.limpiar()
    filtros.precioMin.value = 10000
    filtros.precioMax.value = 30000
    const codigos = filtros.resultados.value.map((p) => p.codigo)
    expect(codigos).not.toContain('RUB-001')
    expect(codigos).toContain('LAB-001')
    expect(codigos).toContain('POL-001')
    expect(codigos).not.toContain('BAS-001')

    scope.stop()
  })

  it('cuando la búsqueda no tiene resultados en la categoría elegida busca en todo el catálogo y activa busquedaEnTodoCatalogo', async () => {
    const { filtros, scope } = await crearEntorno('/')

    filtros.categoria.value = 'rostro'
    filtros.busqueda.value = 'tonico'
    await vi.advanceTimersByTimeAsync(200)

    expect(filtros.busquedaEnTodoCatalogo.value).toBe(true)
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['TON-001'])

    // Al limpiar búsqueda vuelve a Rostro (3 productos)
    filtros.limpiarBusqueda()
    expect(filtros.busquedaEnTodoCatalogo.value).toBe(false)
    expect(filtros.categoria.value).toBe('rostro')
    expect(filtros.resultados.value).toHaveLength(3)

    scope.stop()
  })

  it('ordena por destacados, precio-asc, precio-desc (null siempre al final) y nombre A–Z', async () => {
    const { filtros, scope } = await crearEntorno('/')

    // Destacados primero (LAB-001 y BAS-001)
    expect(filtros.resultados.value.slice(0, 2).map((p) => p.codigo)).toEqual(['LAB-001', 'BAS-001'])

    // precio-asc: null (RUB-001) al final
    filtros.orden.value = 'precio-asc'
    const asc = filtros.resultados.value
    expect(asc[0].codigo).toBe('LAB-002') // 18500
    expect(asc[asc.length - 1].codigo).toBe('RUB-001')
    expect(asc[asc.length - 1].precio).toBeNull()

    // precio-desc: null (RUB-001) también al final
    filtros.orden.value = 'precio-desc'
    const desc = filtros.resultados.value
    expect(desc[0].codigo).toBe('BAS-001') // 48900
    expect(desc[desc.length - 1].codigo).toBe('RUB-001')
    expect(desc[desc.length - 1].precio).toBeNull()

    // nombre A–Z
    filtros.orden.value = 'nombre'
    const nombres = filtros.resultados.value.map((p) => p.nombre)
    const ordenados = [...nombres].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
    expect(nombres).toEqual(ordenados)

    scope.stop()
  })

  it('lee y escribe la URL con slugs legibles, conserva otros params, acepta formato anterior e ignora valores desconocidos', async () => {
    const { filtros, router, scope } = await crearEntorno(
      '/?cat=rostro&sub=polvos+compactos+y+sueltos&marca=esika&orden=precio-asc&producto=POL-001',
    )
    await vi.runAllTimersAsync()

    expect(filtros.categoria.value).toBe('rostro')
    expect(filtros.subcategoria.value).toBe('polvos compactos y sueltos')
    expect(filtros.marcas.value).toEqual(['esika'])
    expect(filtros.orden.value).toBe('precio-asc')
    expect(filtros.resultados.value.map((p) => p.codigo)).toEqual(['POL-001'])

    // Reescribe con slug legible y conserva producto=POL-001
    expect(router.currentRoute.value.query).toEqual({
      cat: 'rostro',
      sub: 'polvos-compactos-y-sueltos',
      marca: 'esika',
      orden: 'precio-asc',
      producto: 'POL-001',
    })

    // Valores desconocidos se ignoran sin error y se limpian
    scope.stop()
    const envInvalido = await crearEntorno(
      '/?cat=noexiste&marca=marca-falsa&min=abc&orden=raro&producto=LAB-001',
    )
    await vi.runAllTimersAsync()
    expect(envInvalido.filtros.categoria.value).toBeNull()
    expect(envInvalido.filtros.marcas.value).toEqual([])
    expect(envInvalido.filtros.precioMin.value).toBeNull()
    expect(envInvalido.filtros.orden.value).toBe('destacados')
    expect(envInvalido.router.currentRoute.value.query).toEqual({ producto: 'LAB-001' })
    envInvalido.scope.stop()
  })

  it('cuenta filtrosActivos sin contar orden y omite orden por defecto en la URL', async () => {
    const { filtros, router, scope } = await crearEntorno('/')

    expect(filtros.filtrosActivos.value).toBe(0)
    filtros.orden.value = 'precio-asc'
    expect(filtros.filtrosActivos.value).toBe(0)
    await vi.runAllTimersAsync()
    expect(router.currentRoute.value.query.orden).toBe('precio-asc')

    filtros.orden.value = 'destacados'
    await vi.runAllTimersAsync()
    expect(router.currentRoute.value.query.orden).toBeUndefined()

    filtros.categoria.value = 'labios'
    filtros.marcas.value = ['samy', 'vogue']
    filtros.precioMin.value = 15000
    expect(filtros.filtrosActivos.value).toBe(4) // cat + 2 marcas + rango precio

    filtros.limpiar()
    expect(filtros.filtrosActivos.value).toBe(0)
    await vi.runAllTimersAsync()
    expect(router.currentRoute.value.query).toEqual({})

    scope.stop()
  })
})
