import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizar } from '../../src/utils/formato.js'

const DIR_EJEMPLOS = resolve(process.cwd(), 'docs/datos-ejemplo')
const CSV_PRODUCTOS = readFileSync(resolve(DIR_EJEMPLOS, 'productos.csv'), 'utf8')
const CSV_TONOS = readFileSync(resolve(DIR_EJEMPLOS, 'tonos.csv'), 'utf8')
const CSV_CONFIG = readFileSync(resolve(DIR_EJEMPLOS, 'config.csv'), 'utf8')

function crearRespuestaOk(texto) {
  return {
    ok: true,
    status: 200,
    text: () => Promise.resolve(texto),
  }
}

function mockFetchExitoso({
  productos = CSV_PRODUCTOS,
  tonos = CSV_TONOS,
  config = CSV_CONFIG,
} = {}) {
  return vi.fn((url) => {
    if (url === '/mock/productos.csv') return Promise.resolve(crearRespuestaOk(productos))
    if (url === '/mock/tonos.csv') return Promise.resolve(crearRespuestaOk(tonos))
    if (url === '/mock/config.csv') return Promise.resolve(crearRespuestaOk(config))
    return Promise.reject(new Error(`URL inesperada: ${url}`))
  })
}

async function importarUseCatalogo() {
  const modulo = await import('../../src/composables/useCatalogo.js')
  return modulo.useCatalogo
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  vi.stubEnv('VITE_CSV_PRODUCTOS', '/mock/productos.csv')
  vi.stubEnv('VITE_CSV_TONOS', '/mock/tonos.csv')
  vi.stubEnv('VITE_CSV_CONFIG', '/mock/config.csv')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useCatalogo', () => {
  it('carga los CSV de ejemplo: 9 activos de 10, categorías en orden de hoja, marcas por cantidad, presentación y tonos', async () => {
    localStorage.setItem('catalogo:v1', JSON.stringify({ productos: [], config: {} }))
    const fetchMock = mockFetchExitoso()
    vi.stubGlobal('fetch', fetchMock)

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.desdeCache.value).toBe(false)
    expect(catalogo.error.value).toBeNull()

    // Borra catalogo:v1 y guarda en catalogo:v2
    expect(localStorage.getItem('catalogo:v1')).toBeNull()
    const cacheGuardada = JSON.parse(localStorage.getItem('catalogo:v2'))
    expect(cacheGuardada.productos).toHaveLength(10)
    expect(cacheGuardada.config.whatsapp).toBe('573001234567')

    // 9 productos activos (BAS-002 excluido), 10 en total
    expect(catalogo.productos.value).toHaveLength(9)
    expect(catalogo.todos.value).toHaveLength(10)
    expect(catalogo.productos.value.find((p) => p.codigo === 'BAS-002')).toBeUndefined()
    expect(catalogo.todos.value.find((p) => p.codigo === 'BAS-002')?.activo).toBe(false)

    // Forma nueva de Producto (sin tipo, tipoNorm ni linea)
    const lab001 = catalogo.productos.value.find((p) => p.codigo === 'LAB-001')
    expect('tipo' in lab001).toBe(false)
    expect('tipoNorm' in lab001).toBe(false)
    expect('linea' in lab001).toBe(false)
    expect(lab001.presentacion).toBe('3.5 g')
    expect(lab001.tonos).toHaveLength(3)
    expect(lab001.tonos[0]).toEqual({
      tono: 'Rojo pasión',
      colorHex: '#B3122E',
      codigoImagen: 'LAB-001-01',
      disponible: true,
    })

    // LAB-003 queda en Labios / Labiales y Vogue pese a minúsculas y espacios
    const lab003 = catalogo.productos.value.find((p) => p.codigo === 'LAB-003')
    expect(lab003.categoria).toBe('Labios')
    expect(lab003.categoriaNorm).toBe('labios')
    expect(lab003.subcategoria).toBe('Labiales')
    expect(lab003.subcategoriaNorm).toBe('labiales')
    expect(lab003.marca).toBe('Vogue')
    expect(lab003.presentacion).toBe('8 ml')
    expect(lab003.precio).toBe(22000)
    expect(lab003.tonos[0].colorHex).toBe('#B5313A')

    // TON-001: presentación normalizada, descripción vacía y busqueda con subcategoría
    const ton001 = catalogo.productos.value.find((p) => p.codigo === 'TON-001')
    expect(ton001.presentacion).toBe('260 ml')
    expect(ton001.descripcion).toBe('')
    expect(ton001.precio).toBe(22000)
    const encontradosTonico = catalogo.productos.value.filter((p) =>
      p.busqueda.includes(normalizar('tónico')),
    )
    expect(encontradosTonico.map((p) => p.codigo)).toContain('TON-001')

    // POL-001 con decimales y marca canónica Ésika; RUB-001 sin precio; huérfano XXX-999 ignorado
    expect(catalogo.productos.value.find((p) => p.codigo === 'POL-001')?.precio).toBe(29900)
    expect(catalogo.productos.value.find((p) => p.codigo === 'PES-001')?.marca).toBe('Ésika')
    expect(catalogo.productos.value.find((p) => p.codigo === 'RUB-001')?.precio).toBeNull()
    expect(catalogo.todos.value.find((p) => p.codigo === 'XXX-999')).toBeUndefined()

    // Categorías en orden de primera aparición en la hoja y con sus cantidades exactas
    expect(catalogo.categorias.value).toEqual([
      {
        valor: 'labios',
        etiqueta: 'Labios',
        cantidad: 3,
        subcategorias: [{ valor: 'labiales', etiqueta: 'Labiales', cantidad: 3 }],
      },
      {
        valor: 'rostro',
        etiqueta: 'Rostro',
        cantidad: 3,
        subcategorias: [
          { valor: 'base', etiqueta: 'Base', cantidad: 1 },
          {
            valor: 'polvos compactos y sueltos',
            etiqueta: 'Polvos compactos y sueltos',
            cantidad: 1,
          },
          { valor: 'rubor', etiqueta: 'Rubor', cantidad: 1 },
        ],
      },
      {
        valor: 'ojos',
        etiqueta: 'Ojos',
        cantidad: 2,
        subcategorias: [
          { valor: 'pestanina', etiqueta: 'Pestañina', cantidad: 1 },
          { valor: 'sombras y pigmentos', etiqueta: 'Sombras y pigmentos', cantidad: 1 },
        ],
      },
      {
        valor: 'skincare',
        etiqueta: 'Skincare',
        cantidad: 1,
        subcategorias: [{ valor: 'tonicos', etiqueta: 'Tónicos', cantidad: 1 }],
      },
    ])

    // Marcas ordenadas por cantidad desc y luego A–Z
    expect(catalogo.marcas.value).toEqual([
      { valor: 'samy', etiqueta: 'Samy', cantidad: 3 },
      { valor: 'esika', etiqueta: 'Ésika', cantidad: 2 },
      { valor: 'vogue', etiqueta: 'Vogue', cantidad: 2 },
      { valor: 'dream on', etiqueta: 'Dream On', cantidad: 1 },
      { valor: 'maybelline', etiqueta: 'Maybelline', cantidad: 1 },
    ])

    // Rango de precios solo sobre activos e ignorando null
    expect(catalogo.rangoPrecios.value).toEqual({ min: 18500, max: 48900 })
  })

  it('envía productos sin categoría a «Otros» al final, omite productos sin marca en marcas y resuelve subcategoría en dos categorías con warn', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const csvProd = [
      'codigo,nombre,marca,categoria,subcategoria,presentacion,precio,descripcion,activo,destacado',
      'SIN-001,Esponja multiusos,,,,1 unidad,12000,,SI,NO',
      'SKI-001,Agua de rosas,Dream On,Skincare,Tónicos,200Ml,25000,,SI,NO',
      'SKI-002,Mascarilla hidratante,Dream On,Skincare,Mascarillas,100 gr,18000,,SI,NO',
      'CAP-001,Mascarilla capilar,Vogue,Capilar,Mascarillas,250 Ml,32000,,SI,NO',
      'INA-001,Solo inactiva,Samy,Accesorios,Bolsos,,40000,,NO,NO',
    ].join('\n')

    vi.stubGlobal('fetch', mockFetchExitoso({ productos: csvProd, tonos: 'codigo_producto,tono,color_hex,codigo_imagen,disponible\n' }))

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    // Advertencia por subcategoría "Mascarillas" en dos categorías (se asigna a Skincare)
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(catalogo.productos.value.find((p) => p.codigo === 'CAP-001')?.categoria).toBe('Skincare')

    // Categorías: Skincare primero, Accesorios no aparece (0 activos), Otros al final pese a ir en fila 1
    expect(catalogo.categorias.value).toEqual([
      {
        valor: 'skincare',
        etiqueta: 'Skincare',
        cantidad: 3,
        subcategorias: [
          { valor: 'tonicos', etiqueta: 'Tónicos', cantidad: 1 },
          { valor: 'mascarillas', etiqueta: 'Mascarillas', cantidad: 2 },
        ],
      },
      {
        valor: 'otros',
        etiqueta: 'Otros',
        cantidad: 1,
        subcategorias: [],
      },
    ])

    // Productos sin marca (SIN-001) no generan opción en marcas
    expect(catalogo.marcas.value).toEqual([
      { valor: 'dream on', etiqueta: 'Dream On', cantidad: 2 },
      { valor: 'vogue', etiqueta: 'Vogue', cantidad: 1 },
    ])

    // Búsqueda incluye subcategoría aunque el nombre ("Agua de rosas") no diga "tónico"
    expect(
      catalogo.productos.value.find((p) => p.codigo === 'SKI-001')?.busqueda,
    ).toContain('tonico')
  })

  it('comparte estado singleton y una segunda llamada a useCatalogo() no repite peticiones', async () => {
    const fetchMock = mockFetchExitoso()
    vi.stubGlobal('fetch', fetchMock)

    const useCatalogo = await importarUseCatalogo()
    const primera = useCatalogo()
    await primera.recargar()

    const segunda = useCatalogo()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(segunda.productos.value).toHaveLength(9)
    expect(segunda.todos).toBe(primera.todos)
  })

  it('descarta filas sin código, advierte en códigos duplicados, tolera encabezados con tilde y conserva tonos en inactivos', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const csvProd = [
      'Código,Nombre,Marca,Categoría,Subcategoría,Presentación,Precio,Descripción,Activo,Destacado',
      ',Producto sin codigo,Vogue,Labios,Labiales,,10000,Ignorar,SI,NO',
      'DUP-001,Primero gana,Vogue,Labios,Labiales,4g,15000,Original,SI,NO',
      'DUP-001,Segundo ignorado,Vogue,Labios,Labiales,4g,99000,Duplicado,SI,NO',
      'INA-001,Producto inactivo,Samy,Rostro,Base,30ML,30000,Oculto,NO,NO',
    ].join('\n')
    const csvTon = [
      'codigo_producto,tono,color_hex,codigo_imagen,disponible',
      'INA-001,Beige,#D7AE88,,SI',
    ].join('\n')

    vi.stubGlobal('fetch', mockFetchExitoso({ productos: csvProd, tonos: csvTon }))

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(catalogo.todos.value).toHaveLength(2)
    expect(catalogo.productos.value).toHaveLength(1)
    expect(catalogo.productos.value[0].nombre).toBe('Primero gana')
    expect(catalogo.productos.value[0].presentacion).toBe('4 g')
    expect(catalogo.todos.value.find((p) => p.codigo === 'INA-001')?.tonos).toHaveLength(1)
  })

  it('sigue funcionando sin botón de WhatsApp si falla la hoja config', async () => {
    const fetchMock = vi.fn((url) => {
      if (url === '/mock/productos.csv') return Promise.resolve(crearRespuestaOk(CSV_PRODUCTOS))
      if (url === '/mock/tonos.csv') return Promise.resolve(crearRespuestaOk(CSV_TONOS))
      if (url === '/mock/config.csv') return Promise.reject(new Error('Fallo config'))
      return Promise.reject(new Error('URL inesperada'))
    })
    vi.stubGlobal('fetch', fetchMock)

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.productos.value).toHaveLength(9)
    expect(catalogo.config.value.whatsapp).toBe('')
    expect(catalogo.config.value.nombreCatalogo).toBe('Beauty by Stefy')
  })

  it('con caché catalogo:v2 + fallo de red mantiene datos de caché en estado listo y expone error discreto', async () => {
    localStorage.setItem(
      'catalogo:v2',
      JSON.stringify({
        guardadoEn: Date.now() - 60_000,
        productos: [
          {
            codigo: 'CAC-001',
            nombre: 'Labial en caché',
            marca: 'Vogue',
            marcaNorm: 'vogue',
            categoria: 'Labios',
            categoriaNorm: 'labios',
            subcategoria: 'Labiales',
            subcategoriaNorm: 'labiales',
            presentacion: '3.5 g',
            descripcion: '',
            precio: 20000,
            activo: true,
            destacado: false,
            busqueda: 'labial en cache vogue labiales',
            tonos: [],
          },
        ],
        config: {
          whatsapp: '573001234567',
          nombreVendedora: 'Stefy',
          nombreCatalogo: 'Beauty by Stefy',
        },
      }),
    )

    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('Sin conexión'))))

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()

    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.desdeCache.value).toBe(true)
    expect(catalogo.productos.value[0].codigo).toBe('CAC-001')

    await catalogo.recargar()

    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.desdeCache.value).toBe(true)
    expect(catalogo.productos.value[0].codigo).toBe('CAC-001')
    expect(catalogo.error.value).toBeTruthy()
  })

  it('con caché catalogo:v2 + descarga exitosa reemplaza los datos y pasa desdeCache a false', async () => {
    localStorage.setItem(
      'catalogo:v2',
      JSON.stringify({
        guardadoEn: Date.now() - 60_000,
        productos: [
          {
            codigo: 'VIEJO-1',
            nombre: 'Viejo',
            marca: 'Vogue',
            marcaNorm: 'vogue',
            categoria: 'Labios',
            categoriaNorm: 'labios',
            subcategoria: 'Labiales',
            subcategoriaNorm: 'labiales',
            presentacion: '',
            descripcion: '',
            precio: 10000,
            activo: true,
            destacado: false,
            busqueda: 'viejo vogue labiales',
            tonos: [],
          },
        ],
        config: { whatsapp: '', nombreVendedora: '', nombreCatalogo: 'Beauty by Stefy' },
      }),
    )

    vi.stubGlobal('fetch', mockFetchExitoso())

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    expect(catalogo.desdeCache.value).toBe(true)

    await catalogo.recargar()

    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.desdeCache.value).toBe(false)
    expect(catalogo.productos.value).toHaveLength(9)
    expect(catalogo.error.value).toBeNull()
  })

  it('sin caché + fallo de red termina en estado error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('Red caída'))))

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    expect(catalogo.estado.value).toBe('error')
    expect(catalogo.error.value).toBeTruthy()
    expect(catalogo.productos.value).toHaveLength(0)
  })

  it('tolera errores de localStorage (modo privado) sin romperse', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.stubGlobal('fetch', mockFetchExitoso())

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    await catalogo.recargar()

    expect(catalogo.estado.value).toBe('listo')
    expect(catalogo.productos.value).toHaveLength(9)
  })

  it('aborta la petición al superar el timeout de 10 s', async () => {
    vi.useFakeTimers()
    const fetchColgado = vi.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new DOMException('AbortError', 'AbortError')))
        }),
    )
    vi.stubGlobal('fetch', fetchColgado)

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()
    const promesa = catalogo.recargar()

    await vi.advanceTimersByTimeAsync(10_000)
    await promesa

    expect(catalogo.estado.value).toBe('error')
    expect(catalogo.error.value).toBeTruthy()
  })

  it('procesa 1.200 productos sintéticos con 43 subcategorías en menos de 150 ms', async () => {
    const categoriasBase = [
      'Skincare',
      'Primer y fijadores',
      'Rostro',
      'Labios',
      'Ojos',
      'Brochas',
      'Corporal',
      'Capilar',
    ]
    const marcasBase = ['Vogue', 'Samy', 'Ésika', 'Maybelline', 'Dream On', 'Atenea', 'Ruby Rose', 'Montoc']
    const presentaciones = ['30 ml', '260 Ml', '3.5 G', '100Ml', '50 gr', '']

    const filas = [
      'codigo,nombre,marca,categoria,subcategoria,presentacion,precio,descripcion,activo,destacado',
    ]
    const filasTonos = ['codigo_producto,tono,color_hex,codigo_imagen,disponible']

    for (let i = 0; i < 1200; i++) {
      const subIdx = i % 43
      const cat = categoriasBase[subIdx % categoriasBase.length]
      const sub = `Subcategoría ${subIdx + 1}`
      const marca = marcasBase[i % marcasBase.length]
      const pres = presentaciones[i % presentaciones.length]
      const precio = i % 15 === 0 ? '' : `${(10 + (i % 80)) * 1000},00`
      const codigo = `PRD-${String(i + 1).padStart(4, '0')}`
      filas.push(
        `${codigo},Producto sintético ${i + 1},${marca},${cat},${sub},${pres},"${precio}",Descripción breve,SI,${i % 20 === 0 ? 'SI' : 'NO'}`,
      )
      if (i % 4 === 0) {
        filasTonos.push(`${codigo},Tono A,#B3122E,,SI`)
      }
    }

    const csvSintetico = filas.join('\n')
    const csvTonosSintetico = filasTonos.join('\n')
    vi.stubGlobal(
      'fetch',
      mockFetchExitoso({ productos: csvSintetico, tonos: csvTonosSintetico }),
    )

    const useCatalogo = await importarUseCatalogo()
    const catalogo = useCatalogo()

    // Calentar una vez para evitar el pico inicial de JIT/parseo en frío
    // cuando Vitest ejecuta todos los archivos de prueba en paralelo.
    await catalogo.recargar()
    void catalogo.categorias.value.length
    void catalogo.marcas.value.length
    void catalogo.rangoPrecios.value

    // Medir 5 corridas y tomar la mediana para absorber picos puntuales de GC o CPU
    // manteniendo estricto el presupuesto de 150 ms.
    const mediciones = []
    let totalCategorias = 0
    let totalSubcategorias = 0
    let totalMarcas = 0
    let rango = { min: null, max: null }

    for (let corrida = 0; corrida < 5; corrida++) {
      const inicio = performance.now()
      await catalogo.recargar()
      totalCategorias = catalogo.categorias.value.length
      totalSubcategorias = catalogo.categorias.value.reduce(
        (acc, c) => acc + c.subcategorias.length,
        0,
      )
      totalMarcas = catalogo.marcas.value.length
      rango = catalogo.rangoPrecios.value
      mediciones.push(performance.now() - inicio)
    }

    const ordenadas = [...mediciones].sort((a, b) => a - b)
    const medianaMs = ordenadas[Math.floor(ordenadas.length / 2)]

    console.info(
      `[benchmark 1200 productos / 43 subcategorías] mediana ${medianaMs.toFixed(2)} ms (corridas: ${mediciones.map((m) => m.toFixed(1)).join(', ')} ms)`,
    )

    expect(catalogo.productos.value).toHaveLength(1200)
    expect(totalCategorias).toBe(8)
    expect(totalSubcategorias).toBe(43)
    expect(totalMarcas).toBe(marcasBase.length)
    expect(rango.min).toBe(10000)
    expect(medianaMs).toBeLessThan(150)
  })
})
