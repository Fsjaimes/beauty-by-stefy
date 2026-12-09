import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const productosMock = [
  {
    codigo: 'LAB-001',
    nombre: 'Labial mate',
    marca: 'Samy',
    precio: 15000,
    activo: true,
    tonos: [
      { tono: 'Rojo pasión', colorHex: '#B3122E', codigoImagen: 'LAB-001-01', disponible: true },
      { tono: 'Nude rosado', colorHex: '#C98B84', codigoImagen: 'LAB-001-02', disponible: true },
      { tono: 'Vino', colorHex: '#5E1224', codigoImagen: '', disponible: false },
    ],
  },
  {
    codigo: 'LOJ-001',
    nombre: 'Sacapuntas doble',
    marca: 'Montoc',
    precio: null,
    activo: true,
    tonos: [],
  },
  {
    codigo: 'TON-001',
    nombre: 'Tónico de rosas',
    marca: 'Dream On',
    precio: 22000,
    activo: true,
    tonos: [],
  },
]

async function importarUsePedido() {
  const mod = await import('../../src/composables/usePedido.js')
  return mod
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('usePedido', () => {
  it('agrega productos, suma cantidad al repetir clave y separa el mismo producto con dos tonos', async () => {
    const { usePedido } = await importarUsePedido()
    const productos = ref(productosMock)
    const estado = ref('listo')
    const pedido = usePedido({ productos, estado })

    const claveRojo = pedido.agregar('LAB-001', 'Rojo pasión')
    const claveRojoRepetida = pedido.agregar('LAB-001', 'rojo pasion')
    const claveNude = pedido.agregar('LAB-001', 'Nude rosado')
    const claveSacapuntas = pedido.agregar('LOJ-001')

    expect(claveRojoRepetida).toBe(claveRojo)
    expect(claveNude).not.toBe(claveRojo)
    expect(pedido.lineas.value).toHaveLength(3)
    expect(pedido.totalUnidades.value).toBe(4)
    expect(pedido.estaEnPedido('LAB-001')).toBe(true)
    expect(pedido.estaEnPedido('TON-001')).toBe(false)

    const detalladas = pedido.lineasDetalladas.value
    expect(detalladas.find((l) => l.clave === claveRojo)).toMatchObject({
      codigo: 'LAB-001',
      tono: 'Rojo pasión',
      cantidad: 2,
      precio: 15000,
      subtotal: 30000,
      codigoImagen: 'LAB-001-01',
      tonoAgotado: false,
    })
    expect(detalladas.find((l) => l.clave === claveSacapuntas)).toMatchObject({
      codigo: 'LOJ-001',
      tono: '',
      cantidad: 1,
      precio: null,
      subtotal: null,
    })
    expect(pedido.totalAproximado.value).toBe(45000)
    expect(pedido.tienePrecioPorConsultar.value).toBe(true)
  })

  it('respeta los límites de cantidad 1–20 y quita la línea cuando pasa a 0', async () => {
    const { usePedido } = await importarUsePedido()
    const pedido = usePedido({ productos: ref(productosMock), estado: ref('listo') })

    const clave = pedido.agregar('TON-001', '', 19)
    expect(pedido.lineas.value[0].cantidad).toBe(19)

    pedido.agregar('TON-001', '', 5)
    expect(pedido.lineas.value[0].cantidad).toBe(20)

    pedido.cambiarCantidad(clave, 99)
    expect(pedido.lineas.value[0].cantidad).toBe(20)

    pedido.cambiarCantidad(clave, 3)
    expect(pedido.lineas.value[0].cantidad).toBe(3)

    pedido.cambiarCantidad(clave, 0)
    expect(pedido.lineas.value).toHaveLength(0)
    expect(pedido.totalUnidades.value).toBe(0)
  })

  it('persiste en localStorage (pedido:v1) y sobrevive al recargar el módulo', async () => {
    const mod1 = await importarUsePedido()
    const p1 = mod1.usePedido({ productos: ref(productosMock), estado: ref('listo') })
    p1.agregar('LAB-001', 'Rojo pasión', 2)
    p1.agregar('TON-001')

    const guardado = JSON.parse(localStorage.getItem('pedido:v1'))
    expect(guardado).toEqual({
      version: 1,
      lineas: [
        { codigo: 'LAB-001', tono: 'Rojo pasión', cantidad: 2 },
        { codigo: 'TON-001', tono: '', cantidad: 1 },
      ],
    })

    // Simular recarga de página (nuevo módulo leyendo el mismo localStorage)
    vi.resetModules()
    const mod2 = await importarUsePedido()
    const p2 = mod2.usePedido({ productos: ref(productosMock), estado: ref('listo') })
    expect(p2.lineas.value).toHaveLength(2)
    expect(p2.totalUnidades.value).toBe(3)
  })

  it('inicia vacío sin errores ante datos corruptos o de otra versión en localStorage', async () => {
    localStorage.setItem('pedido:v1', '{json roto')
    let mod = await importarUsePedido()
    let p = mod.usePedido({ productos: ref(productosMock), estado: ref('listo') })
    expect(p.lineas.value).toEqual([])

    vi.resetModules()
    localStorage.setItem('pedido:v1', JSON.stringify({ version: 2, lineas: [{ codigo: 'TON-001', tono: '', cantidad: 1 }] }))
    mod = await importarUsePedido()
    p = mod.usePedido({ productos: ref(productosMock), estado: ref('listo') })
    expect(p.lineas.value).toEqual([])
  })

  it('quita productos que ya no están en el catálogo con aviso una sola vez y marca tonos agotados sin borrarlos', async () => {
    localStorage.setItem(
      'pedido:v1',
      JSON.stringify({
        version: 1,
        lineas: [
          { codigo: 'DESAPARECIDO-999', tono: '', cantidad: 1 },
          { codigo: 'LAB-001', tono: 'Vino', cantidad: 2 },
          { codigo: 'TON-001', tono: '', cantidad: 1 },
        ],
      }),
    )

    const { usePedido } = await importarUsePedido()
    const productos = ref([])
    const estado = ref('cargando')
    const pedido = usePedido({ productos, estado })

    // Mientras carga no elimina nada
    expect(pedido.lineas.value).toHaveLength(3)
    expect(pedido.avisoEliminados.value).toBe('')

    // Al cargar catálogo, quita DESAPARECIDO-999 y conserva LAB-001 Vino marcado agotado
    productos.value = productosMock
    estado.value = 'listo'
    await Promise.resolve()

    expect(pedido.lineas.value).toHaveLength(2)
    expect(pedido.avisoEliminados.value).toBe('Quitamos 1 producto que ya no está en el catálogo')

    const lineaVino = pedido.lineasDetalladas.value.find((l) => l.codigo === 'LAB-001')
    expect(lineaVino).toBeDefined()
    expect(lineaVino.tonoAgotado).toBe(true)

    pedido.descartarAviso()
    expect(pedido.avisoEliminados.value).toBe('')

    // Una nueva sincronización sin cambios no vuelve a disparar el aviso
    pedido.sincronizarConCatalogo(productosMock)
    expect(pedido.avisoEliminados.value).toBe('')
  })

  it('comparte estado como módulo entre llamadas y permite vaciar', async () => {
    const { usePedido } = await importarUsePedido()
    const fuente = { productos: ref(productosMock), estado: ref('listo') }
    const a = usePedido(fuente)
    const b = usePedido(fuente)

    a.agregar('TON-001')
    expect(b.totalUnidades.value).toBe(1)

    b.vaciar()
    expect(a.totalUnidades.value).toBe(0)
  })
})
