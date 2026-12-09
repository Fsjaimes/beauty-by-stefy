import { computed, getCurrentScope, onScopeDispose, ref, unref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { aSlug, limpiarTexto, normalizar, parsearPrecio } from '../utils/formato.js'

const ORDENES_VALIDOS = new Set(['destacados', 'precio-asc', 'precio-desc', 'nombre'])
const CLAVES_URL = ['q', 'cat', 'sub', 'marca', 'min', 'max', 'orden']
const DEBOUNCE_MS = 200

function leerParamTexto(valor) {
  if (Array.isArray(valor)) return typeof valor[0] === 'string' ? valor[0] : ''
  return typeof valor === 'string' ? valor : ''
}

function normalizarOrden(valor) {
  const texto = limpiarTexto(valor)
  return ORDENES_VALIDOS.has(texto) ? texto : 'destacados'
}

function normalizarLimitePrecio(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  return parsearPrecio(valor)
}

function ordenarProductos(lista, tipoOrden) {
  const copia = [...lista]
  if (tipoOrden === 'precio-asc' || tipoOrden === 'precio-desc') {
    return copia.sort((a, b) => {
      const aNulo = typeof a.precio !== 'number' || !Number.isFinite(a.precio)
      const bNulo = typeof b.precio !== 'number' || !Number.isFinite(b.precio)
      if (aNulo && bNulo) return 0
      if (aNulo) return 1
      if (bNulo) return -1
      return tipoOrden === 'precio-asc' ? a.precio - b.precio : b.precio - a.precio
    })
  }
  if (tipoOrden === 'nombre') {
    return copia.sort((a, b) =>
      a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }),
    )
  }
  return copia.sort((a, b) => Number(b.destacado) - Number(a.destacado))
}

export function useFiltros(productosFuente, opciones = {}) {
  const router = opciones.router ?? useRouter()
  const routeInyectada = opciones.route ?? (opciones.router ? null : useRoute())
  const obtenerQueryActual = () => (routeInyectada ?? router.currentRoute.value).query
  const estadoFuente = opciones.estado ?? null

  const listaProductos = computed(() => {
    const val = unref(productosFuente)
    return Array.isArray(val) ? val : []
  })

  const datosListos = computed(() => {
    if (estadoFuente) return unref(estadoFuente) === 'listo'
    return listaProductos.value.length > 0
  })

  const mapasCatalogo = computed(() => {
    const catPorSlug = new Map()
    const subPorCatYSlug = new Map()
    const marcaPorSlug = new Map()

    for (const p of listaProductos.value) {
      if (p.categoriaNorm) {
        const slugCat = aSlug(p.categoriaNorm)
        if (slugCat && !catPorSlug.has(slugCat)) {
          catPorSlug.set(slugCat, p.categoriaNorm)
        }
        if (p.subcategoriaNorm) {
          let mapaSub = subPorCatYSlug.get(p.categoriaNorm)
          if (!mapaSub) {
            mapaSub = new Map()
            subPorCatYSlug.set(p.categoriaNorm, mapaSub)
          }
          const slugSub = aSlug(p.subcategoriaNorm)
          if (slugSub && !mapaSub.has(slugSub)) {
            mapaSub.set(slugSub, p.subcategoriaNorm)
          }
        }
      }
      if (p.marcaNorm) {
        const slugMarca = aSlug(p.marcaNorm)
        if (slugMarca && !marcaPorSlug.has(slugMarca)) {
          marcaPorSlug.set(slugMarca, p.marcaNorm)
        }
      }
    }

    return { catPorSlug, subPorCatYSlug, marcaPorSlug }
  })

  const busqueda = ref('')
  const busquedaDebounced = ref('')
  const marcas = ref([])
  const categoria = ref(null)
  const subcategoria = ref(null)
  const precioMin = ref(null)
  const precioMax = ref(null)
  const orden = ref('destacados')

  let temporizadorBusqueda = null
  let sincronizandoDesdeUrl = false
  let ultimaQueryEscrita = null

  function cancelarTemporizadorBusqueda() {
    if (temporizadorBusqueda !== null) {
      clearTimeout(temporizadorBusqueda)
      temporizadorBusqueda = null
    }
  }

  function aplicarDesdeQuery(query) {
    sincronizandoDesdeUrl = true
    cancelarTemporizadorBusqueda()

    const qTexto = leerParamTexto(query.q)
    busqueda.value = qTexto
    busquedaDebounced.value = qTexto

    orden.value = normalizarOrden(leerParamTexto(query.orden))
    precioMin.value = normalizarLimitePrecio(leerParamTexto(query.min))
    precioMax.value = normalizarLimitePrecio(leerParamTexto(query.max))

    const catCruda = leerParamTexto(query.cat)
    const subCruda = leerParamTexto(query.sub)
    const marcaCruda = leerParamTexto(query.marca)

    if (datosListos.value) {
      const { catPorSlug, subPorCatYSlug, marcaPorSlug } = mapasCatalogo.value
      const catResuelta = catCruda ? (catPorSlug.get(aSlug(catCruda)) ?? null) : null
      categoria.value = catResuelta

      if (catResuelta && subCruda) {
        const mapaSub = subPorCatYSlug.get(catResuelta)
        subcategoria.value = mapaSub?.get(aSlug(subCruda)) ?? null
      } else {
        subcategoria.value = null
      }

      if (marcaCruda) {
        const resueltas = []
        const vistas = new Set()
        for (const parte of marcaCruda.split(',')) {
          const resuelta = marcaPorSlug.get(aSlug(parte))
          if (resuelta && !vistas.has(resuelta)) {
            vistas.add(resuelta)
            resueltas.push(resuelta)
          }
        }
        marcas.value = resueltas
      } else {
        marcas.value = []
      }
    } else {
      categoria.value = catCruda ? normalizar(catCruda) : null
      subcategoria.value = catCruda && subCruda ? normalizar(subCruda) : null
      marcas.value = marcaCruda
        ? marcaCruda
            .split(',')
            .map((parte) => normalizar(parte))
            .filter(Boolean)
        : []
    }

    sincronizandoDesdeUrl = false
  }

  function construirQuery() {
    const nuevaQuery = { ...obtenerQueryActual() }
    for (const clave of CLAVES_URL) {
      delete nuevaQuery[clave]
    }

    const qLimpia = limpiarTexto(busquedaDebounced.value)
    if (qLimpia) nuevaQuery.q = qLimpia

    if (categoria.value) {
      const slugCat = aSlug(categoria.value)
      if (slugCat) nuevaQuery.cat = slugCat
      if (subcategoria.value) {
        const slugSub = aSlug(subcategoria.value)
        if (slugSub) nuevaQuery.sub = slugSub
      }
    }

    if (marcas.value.length > 0) {
      const slugsMarcas = [...new Set(marcas.value.map(aSlug).filter(Boolean))]
      if (slugsMarcas.length > 0) {
        nuevaQuery.marca = slugsMarcas.join(',')
      }
    }

    if (typeof precioMin.value === 'number' && Number.isFinite(precioMin.value)) {
      nuevaQuery.min = String(precioMin.value)
    }
    if (typeof precioMax.value === 'number' && Number.isFinite(precioMax.value)) {
      nuevaQuery.max = String(precioMax.value)
    }

    if (orden.value && orden.value !== 'destacados' && ORDENES_VALIDOS.has(orden.value)) {
      nuevaQuery.orden = orden.value
    }

    return nuevaQuery
  }

  function serializarFiltrosQuery(query) {
    return JSON.stringify(
      CLAVES_URL.map((clave) => [clave, leerParamTexto(query[clave])]),
    )
  }

  function sincronizarHaciaUrl() {
    if (sincronizandoDesdeUrl || !datosListos.value) return
    const nuevaQuery = construirQuery()
    const firmaNueva = serializarFiltrosQuery(nuevaQuery)
    const firmaActual = serializarFiltrosQuery(obtenerQueryActual())
    if (firmaNueva === firmaActual) return
    ultimaQueryEscrita = firmaNueva
    router.replace({ query: nuevaQuery })
  }

  // Inicializar desde la URL actual
  aplicarDesdeQuery(obtenerQueryActual())
  if (datosListos.value) {
    sincronizarHaciaUrl()
  }

  // Cuando los datos terminan de cargar, resolver slugs y limpiar params inválidos
  watch(datosListos, (listo) => {
    if (!listo) return
    aplicarDesdeQuery(obtenerQueryActual())
    sincronizarHaciaUrl()
  })

  // Reaccionar a cambios externos en la URL (p. ej. navegación directa o enlace)
  watch(
    obtenerQueryActual,
    (nuevaQuery) => {
      const firma = serializarFiltrosQuery(nuevaQuery)
      if (firma === ultimaQueryEscrita) {
        ultimaQueryEscrita = null
        return
      }
      aplicarDesdeQuery(nuevaQuery)
      if (datosListos.value) {
        sincronizarHaciaUrl()
      }
    },
  )

  // Debounce de 200 ms para búsqueda
  watch(busqueda, (nuevoValor) => {
    if (sincronizandoDesdeUrl) return
    cancelarTemporizadorBusqueda()
    temporizadorBusqueda = setTimeout(() => {
      temporizadorBusqueda = null
      busquedaDebounced.value = nuevoValor
    }, DEBOUNCE_MS)
  })

  // Si cambia la categoría y la subcategoría ya no pertenece a ella, limpiarla
  watch(categoria, (nuevaCat) => {
    if (sincronizandoDesdeUrl) return
    if (!nuevaCat) {
      subcategoria.value = null
      return
    }
    if (subcategoria.value && datosListos.value) {
      const mapaSub = mapasCatalogo.value.subPorCatYSlug.get(nuevaCat)
      if (!mapaSub || !mapaSub.has(aSlug(subcategoria.value))) {
        subcategoria.value = null
      }
    }
  })

  // Escribir cambios de filtros en la URL con router.replace
  watch(
    [busquedaDebounced, marcas, categoria, subcategoria, precioMin, precioMax, orden],
    () => {
      sincronizarHaciaUrl()
    },
    { deep: true },
  )

  if (getCurrentScope()) {
    onScopeDispose(() => {
      cancelarTemporizadorBusqueda()
    })
  }

  const palabrasBusqueda = computed(() =>
    normalizar(busquedaDebounced.value).split(' ').filter(Boolean),
  )

  function cumpleFiltrosSinCategoria(producto) {
    if (palabrasBusqueda.value.length > 0) {
      const textoBusqueda = producto.busqueda ?? ''
      for (const palabra of palabrasBusqueda.value) {
        if (!textoBusqueda.includes(palabra)) return false
      }
    }

    if (marcas.value.length > 0) {
      if (!marcas.value.includes(producto.marcaNorm)) return false
    }

    const tieneMin = typeof precioMin.value === 'number' && Number.isFinite(precioMin.value)
    const tieneMax = typeof precioMax.value === 'number' && Number.isFinite(precioMax.value)
    if (tieneMin || tieneMax) {
      if (typeof producto.precio !== 'number' || !Number.isFinite(producto.precio)) {
        return false
      }
      if (tieneMin && producto.precio < precioMin.value) return false
      if (tieneMax && producto.precio > precioMax.value) return false
    }

    return true
  }

  const resultadosSinCategoria = computed(() =>
    listaProductos.value.filter(cumpleFiltrosSinCategoria),
  )

  const resultadosEnCategoria = computed(() => {
    if (!categoria.value) return resultadosSinCategoria.value
    const slugCatActiva = aSlug(categoria.value)
    const slugSubActiva = subcategoria.value ? aSlug(subcategoria.value) : ''
    return resultadosSinCategoria.value.filter((p) => {
      if (p.categoriaNorm !== categoria.value && aSlug(p.categoriaNorm) !== slugCatActiva) {
        return false
      }
      if (
        slugSubActiva &&
        p.subcategoriaNorm !== subcategoria.value &&
        aSlug(p.subcategoriaNorm) !== slugSubActiva
      ) {
        return false
      }
      return true
    })
  })

  const busquedaEnTodoCatalogo = computed(
    () =>
      palabrasBusqueda.value.length > 0 &&
      categoria.value !== null &&
      resultadosEnCategoria.value.length === 0 &&
      resultadosSinCategoria.value.length > 0,
  )

  const resultados = computed(() => {
    const base = busquedaEnTodoCatalogo.value
      ? resultadosSinCategoria.value
      : resultadosEnCategoria.value
    return ordenarProductos(base, orden.value)
  })

  const filtrosActivos = computed(() => {
    let total = 0
    if (limpiarTexto(busquedaDebounced.value)) total += 1
    if (categoria.value) total += 1
    if (subcategoria.value) total += 1
    total += marcas.value.length
    if (precioMin.value !== null || precioMax.value !== null) total += 1
    return total
  })

  function limpiarBusqueda() {
    cancelarTemporizadorBusqueda()
    busqueda.value = ''
    busquedaDebounced.value = ''
  }

  function limpiar() {
    cancelarTemporizadorBusqueda()
    busqueda.value = ''
    busquedaDebounced.value = ''
    marcas.value = []
    categoria.value = null
    subcategoria.value = null
    precioMin.value = null
    precioMax.value = null
    orden.value = 'destacados'
  }

  return {
    busqueda,
    marcas,
    categoria,
    subcategoria,
    precioMin,
    precioMax,
    orden,
    resultados,
    busquedaEnTodoCatalogo,
    filtrosActivos,
    limpiarBusqueda,
    limpiar,
  }
}
