import { computed, ref, watch } from 'vue'
import { useCatalogo } from './useCatalogo.js'
import { limpiarTexto, normalizar } from '../utils/formato.js'
import { MAX_LINEAS_PEDIDO } from '../utils/whatsapp.js'

export const CLAVE_STORAGE_PEDIDO = 'pedido:v1'
export const VERSION_PEDIDO = 1
export const MIN_CANTIDAD = 1
export const MAX_CANTIDAD = 20

export function crearClaveLinea(codigo, tono = '') {
  return `${normalizar(codigo)}::${normalizar(tono)}`
}

function limitarCantidad(valor) {
  const num = Number(valor)
  if (!Number.isFinite(num)) return MIN_CANTIDAD
  return Math.min(MAX_CANTIDAD, Math.max(MIN_CANTIDAD, Math.round(num)))
}

function leerPedidoGuardado() {
  if (typeof localStorage === 'undefined') return []
  try {
    const bruto = localStorage.getItem(CLAVE_STORAGE_PEDIDO)
    if (!bruto) return []
    const datos = JSON.parse(bruto)
    if (!datos || typeof datos !== 'object' || datos.version !== VERSION_PEDIDO || !Array.isArray(datos.lineas)) {
      return []
    }
    const vistas = new Set()
    const validas = []
    for (const item of datos.lineas) {
      if (!item || typeof item !== 'object') continue
      const codigo = limpiarTexto(item.codigo)
      if (!codigo) continue
      const tono = limpiarTexto(item.tono)
      const cantidadNum = Number(item.cantidad)
      if (!Number.isFinite(cantidadNum) || cantidadNum < MIN_CANTIDAD) continue
      const clave = crearClaveLinea(codigo, tono)
      if (vistas.has(clave)) continue
      vistas.add(clave)
      validas.push({
        clave,
        codigo,
        tono,
        cantidad: limitarCantidad(cantidadNum),
      })
    }
    return validas
  } catch {
    return []
  }
}

function guardarPedido(lista) {
  if (typeof localStorage === 'undefined') return
  try {
    const serializable = lista.map(({ codigo, tono, cantidad }) => ({
      codigo,
      tono,
      cantidad,
    }))
    localStorage.setItem(
      CLAVE_STORAGE_PEDIDO,
      JSON.stringify({
        version: VERSION_PEDIDO,
        lineas: serializable,
      }),
    )
  } catch {
    // Modo privado o almacenamiento lleno
  }
}

const lineas = ref([])
const avisoEliminados = ref('')
const panelAbierto = ref(false)

let iniciado = false
let sincronizadorConectado = false

function inicializar() {
  if (iniciado) return
  iniciado = true
  lineas.value = leerPedidoGuardado()
}

function agregar(codigo, tono = '', cantidad = 1) {
  inicializar()
  const codigoLimpio = limpiarTexto(codigo)
  if (!codigoLimpio) return null

  const tonoLimpio = limpiarTexto(
    tono !== null && typeof tono === 'object' ? tono.tono : tono,
  )
  const incremento = limitarCantidad(cantidad)
  const clave = crearClaveLinea(codigoLimpio, tonoLimpio)

  const indice = lineas.value.findIndex((item) => item.clave === clave)
  if (indice !== -1) {
    const actual = lineas.value[indice]
    const nuevaCantidad = Math.min(MAX_CANTIDAD, actual.cantidad + incremento)
    const copia = [...lineas.value]
    copia[indice] = { ...actual, cantidad: nuevaCantidad }
    lineas.value = copia
  } else {
    lineas.value = [
      ...lineas.value,
      {
        clave,
        codigo: codigoLimpio,
        tono: tonoLimpio,
        cantidad: incremento,
      },
    ]
  }

  guardarPedido(lineas.value)
  return clave
}

function cambiarCantidad(clave, nuevaCantidad) {
  inicializar()
  const indice = lineas.value.findIndex((item) => item.clave === clave)
  if (indice === -1) return

  const num = Number(nuevaCantidad)
  if (!Number.isFinite(num)) return
  if (num <= 0) {
    quitar(clave)
    return
  }

  const cantidadFinal = limitarCantidad(num)
  const copia = [...lineas.value]
  copia[indice] = { ...copia[indice], cantidad: cantidadFinal }
  lineas.value = copia
  guardarPedido(lineas.value)
}

function quitar(clave) {
  inicializar()
  const filtradas = lineas.value.filter((item) => item.clave !== clave)
  if (filtradas.length === lineas.value.length) return
  lineas.value = filtradas
  guardarPedido(lineas.value)
}

function vaciar() {
  inicializar()
  lineas.value = []
  avisoEliminados.value = ''
  guardarPedido(lineas.value)
}

function descartarAviso() {
  avisoEliminados.value = ''
}

function sincronizarConCatalogo(listaActivos) {
  if (!Array.isArray(listaActivos)) return 0

  const activosPorCodigo = new Map()
  for (const prod of listaActivos) {
    if (!prod?.codigo) continue
    activosPorCodigo.set(normalizar(prod.codigo), prod)
  }

  const restantes = []
  let eliminados = 0

  for (const linea of lineas.value) {
    const prod = activosPorCodigo.get(normalizar(linea.codigo))
    if (!prod) {
      eliminados += 1
    } else {
      restantes.push(
        prod.codigo !== linea.codigo ? { ...linea, codigo: prod.codigo } : linea,
      )
    }
  }

  if (eliminados > 0) {
    lineas.value = restantes
    guardarPedido(lineas.value)
    avisoEliminados.value =
      eliminados === 1
        ? 'Quitamos 1 producto que ya no está en el catálogo'
        : `Quitamos ${eliminados} productos que ya no están en el catálogo`
  }

  return eliminados
}

const totalUnidades = computed(() =>
  lineas.value.reduce((acc, item) => acc + item.cantidad, 0),
)

const totalLineas = computed(() => lineas.value.length)

const excedeMaximoLineas = computed(() => lineas.value.length > MAX_LINEAS_PEDIDO)

const codigosEnPedido = computed(() => {
  const conjunto = new Set()
  for (const item of lineas.value) {
    conjunto.add(normalizar(item.codigo))
  }
  return conjunto
})

function estaEnPedido(codigo) {
  if (!codigo) return false
  return codigosEnPedido.value.has(normalizar(codigo))
}

export function usePedido(catalogoFuente = null) {
  inicializar()

  const fuente = catalogoFuente ?? useCatalogo()
  const productosActivos = fuente.productos
  const estadoCatalogo = fuente.estado

  if (catalogoFuente || !sincronizadorConectado) {
    if (!catalogoFuente) {
      sincronizadorConectado = true
    }
    watch(
      [estadoCatalogo, productosActivos],
      ([est, lista]) => {
        if (est === 'listo') {
          sincronizarConCatalogo(lista)
        }
      },
      { immediate: true },
    )
  }

  const lineasDetalladas = computed(() => {
    const mapa = new Map()
    for (const prod of productosActivos.value ?? []) {
      if (prod?.codigo) {
        mapa.set(normalizar(prod.codigo), prod)
      }
    }

    return lineas.value.map((linea) => {
      const prod = mapa.get(normalizar(linea.codigo)) ?? null
      const tonoNorm = normalizar(linea.tono)
      let tonoObj = null
      let tonoAgotado = false

      if (prod && tonoNorm) {
        const tonosProd = Array.isArray(prod.tonos) ? prod.tonos : []
        tonoObj = tonosProd.find((t) => normalizar(t.tono) === tonoNorm) ?? null
        tonoAgotado = !tonoObj || !tonoObj.disponible
      }

      const precioUnitario =
        prod && typeof prod.precio === 'number' && Number.isFinite(prod.precio)
          ? prod.precio
          : null
      const subtotal = precioUnitario !== null ? precioUnitario * linea.cantidad : null
      const codigoImagen = tonoObj?.codigoImagen || prod?.codigo || linea.codigo

      return {
        clave: linea.clave,
        codigo: prod?.codigo ?? linea.codigo,
        nombre: prod?.nombre ?? linea.codigo,
        marca: prod?.marca ?? '',
        tono: tonoObj?.tono ?? linea.tono,
        colorHex: tonoObj?.colorHex ?? null,
        tonoAgotado,
        cantidad: linea.cantidad,
        precio: precioUnitario,
        subtotal,
        codigoImagen,
      }
    })
  })

  const totalAproximado = computed(() => {
    let suma = 0
    for (const item of lineasDetalladas.value) {
      if (typeof item.subtotal === 'number' && Number.isFinite(item.subtotal)) {
        suma += item.subtotal
      }
    }
    return suma
  })

  const tienePrecioPorConsultar = computed(() =>
    lineasDetalladas.value.some((item) => item.precio === null),
  )

  return {
    lineas,
    lineasDetalladas,
    totalUnidades,
    totalLineas,
    totalAproximado,
    tienePrecioPorConsultar,
    excedeMaximoLineas,
    codigosEnPedido,
    avisoEliminados,
    panelAbierto,
    agregar,
    cambiarCantidad,
    quitar,
    vaciar,
    estaEnPedido,
    descartarAviso,
    sincronizarConCatalogo,
  }
}
