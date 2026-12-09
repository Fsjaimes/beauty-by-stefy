import { computed, ref } from 'vue'
import Papa from 'papaparse'
import {
  esSi,
  etiquetaCanonica,
  limpiarMultilinea,
  limpiarTexto,
  normalizar,
  normalizarHex,
  normalizarPresentacion,
  parsearPrecio,
} from '../utils/formato.js'

const CLAVE_CACHE = 'catalogo:v2'
const CLAVE_CACHE_ANTERIOR = 'catalogo:v1'
const CATEGORIA_OTROS_VALOR = 'otros'
const CATEGORIA_OTROS_ETIQUETA = 'Otros'
const TIMEOUT_MS = 10_000
const CONFIG_DEFECTO = {
  whatsapp: '',
  nombreVendedora: '',
  nombreCatalogo: 'Beauty by Stefy',
}

const todos = ref([])
const config = ref({ ...CONFIG_DEFECTO })
const estado = ref('cargando')
const desdeCache = ref(false)
const error = ref(null)

let iniciado = false
let promesaEnCurso = null

const productos = computed(() => todos.value.filter((p) => p.activo))

const categorias = computed(() => {
  const mapaCategorias = new Map()
  let entradaOtros = null

  const obtenerEntrada = (valor, etiqueta) => {
    if (valor === CATEGORIA_OTROS_VALOR) {
      if (!entradaOtros) {
        entradaOtros = {
          valor: CATEGORIA_OTROS_VALOR,
          etiqueta: etiqueta || CATEGORIA_OTROS_ETIQUETA,
          cantidad: 0,
          subMap: new Map(),
        }
      }
      return entradaOtros
    }
    let entrada = mapaCategorias.get(valor)
    if (!entrada) {
      entrada = { valor, etiqueta, cantidad: 0, subMap: new Map() }
      mapaCategorias.set(valor, entrada)
    }
    return entrada
  }

  for (const p of productos.value) {
    const catValor = p.categoriaNorm || CATEGORIA_OTROS_VALOR
    const catEtiqueta = p.categoria || CATEGORIA_OTROS_ETIQUETA
    const entrada = obtenerEntrada(catValor, catEtiqueta)
    entrada.cantidad += 1

    if (p.subcategoriaNorm && p.subcategoria) {
      let sub = entrada.subMap.get(p.subcategoriaNorm)
      if (!sub) {
        sub = { valor: p.subcategoriaNorm, etiqueta: p.subcategoria, cantidad: 0 }
        entrada.subMap.set(p.subcategoriaNorm, sub)
      }
      sub.cantidad += 1
    }
  }

  const serializar = ({ valor, etiqueta, cantidad, subMap }) => ({
    valor,
    etiqueta,
    cantidad,
    subcategorias: Array.from(subMap.values()),
  })

  const resultado = Array.from(mapaCategorias.values()).map(serializar)
  if (entradaOtros) {
    resultado.push(serializar(entradaOtros))
  }
  return resultado
})

const marcas = computed(() => {
  const mapa = new Map()
  for (const p of productos.value) {
    if (!p.marcaNorm || !p.marca) continue
    let entrada = mapa.get(p.marcaNorm)
    if (!entrada) {
      entrada = { valor: p.marcaNorm, etiqueta: p.marca, cantidad: 0 }
      mapa.set(p.marcaNorm, entrada)
    }
    entrada.cantidad += 1
  }
  return Array.from(mapa.values()).sort((a, b) => {
    if (b.cantidad !== a.cantidad) return b.cantidad - a.cantidad
    return a.etiqueta.localeCompare(b.etiqueta, 'es', { sensitivity: 'base' })
  })
})

const rangoPrecios = computed(() => {
  let min = Infinity
  let max = -Infinity
  for (const p of productos.value) {
    if (typeof p.precio === 'number' && Number.isFinite(p.precio)) {
      if (p.precio < min) min = p.precio
      if (p.precio > max) max = p.precio
    }
  }
  if (min === Infinity) {
    return { min: null, max: null }
  }
  return { min, max }
})

function parsearCsv(texto) {
  const resultado = Papa.parse(texto, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (encabezado) => normalizar(encabezado),
  })
  return Array.isArray(resultado.data) ? resultado.data : []
}

async function descargarCsv(url) {
  const urlLimpia = limpiarTexto(url)
  if (!urlLimpia) {
    throw new Error('URL de CSV no configurada')
  }
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS)
  try {
    const respuesta = await fetch(urlLimpia, { signal: controlador.signal })
    if (!respuesta.ok) {
      throw new Error(`Error HTTP ${respuesta.status} al cargar ${urlLimpia}`)
    }
    return await respuesta.text()
  } finally {
    clearTimeout(temporizador)
  }
}

function procesarConfig(filasConfig) {
  const resultado = { ...CONFIG_DEFECTO }
  for (const fila of filasConfig) {
    const clave = normalizar(fila.clave)
    const valor = limpiarTexto(fila.valor)
    if (!clave) continue
    if (clave === 'whatsapp') resultado.whatsapp = valor
    else if (clave === 'nombre_vendedora') resultado.nombreVendedora = valor
    else if (clave === 'nombre_catalogo' && valor) resultado.nombreCatalogo = valor
  }
  return resultado
}

function procesarCatalogo(filasProductos, filasTonos) {
  const productosPorCodigo = new Map()
  const variantesMarca = new Map()
  const variantesCategoria = new Map()
  const variantesSubcategoria = new Map()
  const categoriaDeSubcategoria = new Map()
  const listaBase = []

  const agregarVariante = (mapa, clave, valor) => {
    if (!clave || !valor) return
    let lista = mapa.get(clave)
    if (!lista) {
      lista = []
      mapa.set(clave, lista)
    }
    lista.push(valor)
  }

  for (const fila of filasProductos) {
    const codigo = limpiarTexto(fila.codigo)
    if (!codigo) continue

    const codigoNorm = normalizar(codigo)
    if (productosPorCodigo.has(codigoNorm)) {
      console.warn(`Código de producto duplicado ignorado: "${codigo}"`)
      continue
    }

    const nombre = limpiarTexto(fila.nombre)
    const marcaCruda = limpiarTexto(fila.marca)
    const marcaNorm = normalizar(marcaCruda)

    const categoriaCruda = limpiarTexto(fila.categoria)
    const sinCategoria = !categoriaCruda
    let categoriaNorm = sinCategoria ? CATEGORIA_OTROS_VALOR : normalizar(categoriaCruda)
    let categoriaReasignada = false

    const subcategoriaCruda = limpiarTexto(fila.subcategoria)
    const subcategoriaNorm = normalizar(subcategoriaCruda)

    if (subcategoriaNorm) {
      const categoriaExistente = categoriaDeSubcategoria.get(subcategoriaNorm)
      if (categoriaExistente === undefined) {
        categoriaDeSubcategoria.set(subcategoriaNorm, categoriaNorm)
      } else if (categoriaExistente !== categoriaNorm) {
        console.warn(
          `Subcategoría "${subcategoriaCruda}" apareció en "${categoriaCruda || CATEGORIA_OTROS_ETIQUETA}" tras registrarse en otra categoría; se asigna a la primera.`,
        )
        categoriaNorm = categoriaExistente
        categoriaReasignada = true
      }
    }

    agregarVariante(variantesMarca, marcaNorm, marcaCruda)
    if (!sinCategoria && !categoriaReasignada) {
      agregarVariante(variantesCategoria, categoriaNorm, categoriaCruda)
    }
    agregarVariante(variantesSubcategoria, subcategoriaNorm, subcategoriaCruda)

    const producto = {
      codigo,
      nombre,
      marca: marcaCruda,
      marcaNorm,
      categoria: sinCategoria ? CATEGORIA_OTROS_ETIQUETA : categoriaCruda,
      categoriaNorm,
      subcategoria: subcategoriaCruda,
      subcategoriaNorm,
      presentacion: normalizarPresentacion(fila.presentacion),
      descripcion: limpiarMultilinea(fila.descripcion),
      precio: parsearPrecio(fila.precio),
      activo: esSi(fila.activo),
      destacado: esSi(fila.destacado),
      busqueda: '',
      tonos: [],
    }

    productosPorCodigo.set(codigoNorm, producto)
    listaBase.push(producto)
  }

  const etiquetaMarcaPorNorm = new Map()
  for (const [clave, variantes] of variantesMarca.entries()) {
    etiquetaMarcaPorNorm.set(clave, etiquetaCanonica(variantes))
  }

  const etiquetaCategoriaPorNorm = new Map()
  for (const [clave, variantes] of variantesCategoria.entries()) {
    etiquetaCategoriaPorNorm.set(clave, etiquetaCanonica(variantes))
  }

  const etiquetaSubcategoriaPorNorm = new Map()
  for (const [clave, variantes] of variantesSubcategoria.entries()) {
    etiquetaSubcategoriaPorNorm.set(clave, etiquetaCanonica(variantes))
  }

  for (const producto of listaBase) {
    if (producto.marcaNorm) {
      producto.marca = etiquetaMarcaPorNorm.get(producto.marcaNorm) ?? producto.marca
    }
    if (producto.categoriaNorm === CATEGORIA_OTROS_VALOR) {
      producto.categoria =
        etiquetaCategoriaPorNorm.get(CATEGORIA_OTROS_VALOR) ?? CATEGORIA_OTROS_ETIQUETA
    } else if (producto.categoriaNorm) {
      producto.categoria =
        etiquetaCategoriaPorNorm.get(producto.categoriaNorm) ?? producto.categoria
    }
    if (producto.subcategoriaNorm) {
      producto.subcategoria =
        etiquetaSubcategoriaPorNorm.get(producto.subcategoriaNorm) ?? producto.subcategoria
    }
    producto.busqueda = normalizar(
      `${producto.nombre} ${producto.marca} ${producto.subcategoria}`,
    )
  }

  for (const fila of filasTonos) {
    const codigoProductoNorm = normalizar(fila.codigo_producto)
    const tono = limpiarTexto(fila.tono)
    if (!codigoProductoNorm || !tono) continue

    const producto = productosPorCodigo.get(codigoProductoNorm)
    if (!producto) continue

    producto.tonos.push({
      tono,
      colorHex: normalizarHex(fila.color_hex),
      codigoImagen: limpiarTexto(fila.codigo_imagen),
      disponible: esSi(fila.disponible),
    })
  }

  return listaBase
}

function limpiarCacheAnterior() {
  try {
    localStorage.removeItem(CLAVE_CACHE_ANTERIOR)
  } catch {
    // Modo privado o almacenamiento inaccesible
  }
}

function leerCache() {
  try {
    const bruto = localStorage.getItem(CLAVE_CACHE)
    if (!bruto) return null
    const datos = JSON.parse(bruto)
    if (
      !datos ||
      !Array.isArray(datos.productos) ||
      typeof datos.config !== 'object' ||
      datos.config === null
    ) {
      return null
    }
    return datos
  } catch {
    return null
  }
}

function guardarCache(listaProductos, configuracion) {
  try {
    localStorage.setItem(
      CLAVE_CACHE,
      JSON.stringify({
        guardadoEn: Date.now(),
        productos: listaProductos,
        config: configuracion,
      }),
    )
  } catch {
    // Modo privado o almacenamiento lleno: continuar sin caché
  }
}

async function cargarDesdeRed() {
  const urlProductos = import.meta.env.VITE_CSV_PRODUCTOS
  const urlTonos = import.meta.env.VITE_CSV_TONOS
  const urlConfig = import.meta.env.VITE_CSV_CONFIG

  const [csvProductos, csvTonos, csvConfig] = await Promise.all([
    descargarCsv(urlProductos),
    descargarCsv(urlTonos),
    descargarCsv(urlConfig).catch(() => null),
  ])

  const filasProductos = parsearCsv(csvProductos)
  const filasTonos = parsearCsv(csvTonos)
  const filasConfig = csvConfig !== null ? parsearCsv(csvConfig) : []

  const listaProcesada = procesarCatalogo(filasProductos, filasTonos)
  const configProcesada = procesarConfig(filasConfig)

  todos.value = listaProcesada
  config.value = configProcesada
  desdeCache.value = false
  error.value = null
  estado.value = 'listo'

  guardarCache(listaProcesada, configProcesada)
}

function recargar() {
  if (promesaEnCurso) {
    return promesaEnCurso
  }

  const hayDatosPrevios = estado.value === 'listo'
  if (!hayDatosPrevios) {
    estado.value = 'cargando'
    error.value = null
  }

  promesaEnCurso = cargarDesdeRed()
    .catch(() => {
      if (hayDatosPrevios || desdeCache.value) {
        estado.value = 'listo'
        error.value = 'No pudimos actualizar el catálogo. Mostrando la última versión guardada.'
      } else {
        estado.value = 'error'
        error.value = 'No pudimos cargar el catálogo. Intenta de nuevo en unos momentos.'
      }
    })
    .finally(() => {
      promesaEnCurso = null
    })

  return promesaEnCurso
}

function inicializar() {
  if (iniciado) return
  iniciado = true

  limpiarCacheAnterior()

  const cache = leerCache()
  if (cache) {
    todos.value = cache.productos
    config.value = { ...CONFIG_DEFECTO, ...cache.config }
    desdeCache.value = true
    estado.value = 'listo'
  }

  void recargar()
}

export function useCatalogo() {
  inicializar()

  return {
    productos,
    todos,
    config,
    marcas,
    categorias,
    rangoPrecios,
    estado,
    desdeCache,
    error,
    recargar,
  }
}
