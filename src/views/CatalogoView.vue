<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BotonWhatsApp from '../components/BotonWhatsApp.vue'
import FiltrosPanel from '../components/FiltrosPanel.vue'
import PedidoPanel from '../components/PedidoPanel.vue'
import ProductoCard from '../components/ProductoCard.vue'
import ProductoDetalle from '../components/ProductoDetalle.vue'
import ProductoEsqueleto from '../components/ProductoEsqueleto.vue'
import SinResultados from '../components/SinResultados.vue'
import { useCatalogo } from '../composables/useCatalogo.js'
import { useFiltros } from '../composables/useFiltros.js'
import { usePedido } from '../composables/usePedido.js'
import { aSlug, formatearPrecio, limpiarTexto, normalizar } from '../utils/formato.js'
import { enlaceWhatsAppGeneral } from '../utils/whatsapp.js'

const TAMANO_TANDA = 24
const MARGEN_OBSERVER_PX = 250
const MAX_TANDAS_AUTOMATICAS = 3

const route = useRoute()
const router = useRouter()

const { productos, categorias, marcas: todasLasMarcas, rangoPrecios, config, estado, error, recargar } =
  useCatalogo()

const {
  lineasDetalladas,
  totalUnidades,
  totalAproximado,
  tienePrecioPorConsultar,
  excedeMaximoLineas,
  avisoEliminados,
  panelAbierto: panelPedidoAbierto,
  agregar: agregarAlPedido,
  cambiarCantidad: cambiarCantidadPedido,
  quitar: quitarDelPedido,
  vaciar: vaciarPedido,
  estaEnPedido,
  descartarAviso: descartarAvisoPedido,
} = usePedido()

const {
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
} = useFiltros(productos, { estado })

const limiteVisible = ref(TAMANO_TANDA)
const mostrarEncabezadoFijo = ref(false)
const portadaRef = ref(null)
const barraFijaRef = ref(null)
const inicioGrillaRef = ref(null)
const centinelaRef = ref(null)
const botonPedidoRef = ref(null)
const anuncioPedido = ref('')

const categoriaActiva = computed(() => categoria.value ?? '')
const subcategoriaActiva = computed(() => subcategoria.value ?? '')

const categoriaSeleccionada = computed(
  () => categorias.value.find((c) => c.valor === categoria.value) ?? null,
)
const subcategoriaSeleccionada = computed(
  () =>
    categoriaSeleccionada.value?.subcategorias.find(
      (s) => s.valor === subcategoria.value,
    ) ?? null,
)

const productosEnCategoria = computed(() => {
  if (!categoria.value) return productos.value
  return productos.value.filter((p) => {
    if (p.categoriaNorm !== categoria.value) return false
    if (subcategoria.value && p.subcategoriaNorm !== subcategoria.value) return false
    return true
  })
})

const marcasDisponibles = computed(() => {
  const mapa = new Map()
  for (const p of productosEnCategoria.value) {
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

const etiquetaMarcaPorValor = computed(() => {
  const mapa = new Map()
  for (const m of todasLasMarcas.value) {
    mapa.set(m.valor, m.etiqueta)
  }
  return mapa
})

const rangoPreciosCategoria = computed(() => {
  let min = Infinity
  let max = -Infinity
  for (const p of productosEnCategoria.value) {
    if (typeof p.precio === 'number' && Number.isFinite(p.precio)) {
      if (p.precio < min) min = p.precio
      if (p.precio > max) max = p.precio
    }
  }
  if (min === Infinity) return rangoPrecios.value
  return { min, max }
})

const chipsActivos = computed(() => {
  const lista = []
  const textoBusqueda = limpiarTexto(busqueda.value)
  if (textoBusqueda) {
    lista.push({
      id: 'busqueda',
      etiqueta: `«${textoBusqueda}»`,
      quitar: () => limpiarBusqueda(),
    })
  }
  if (categoriaSeleccionada.value) {
    lista.push({
      id: 'categoria',
      etiqueta: categoriaSeleccionada.value.etiqueta,
      quitar: () => seleccionarCategoria(''),
    })
  }
  if (subcategoriaSeleccionada.value) {
    lista.push({
      id: 'subcategoria',
      etiqueta: subcategoriaSeleccionada.value.etiqueta,
      quitar: () => seleccionarSubcategoria(''),
    })
  }
  for (const m of marcas.value) {
    lista.push({
      id: `marca-${m}`,
      etiqueta: etiquetaMarcaPorValor.value.get(m) ?? m,
      quitar: () => {
        marcas.value = marcas.value.filter((item) => item !== m)
      },
    })
  }
  if (precioMin.value !== null || precioMax.value !== null) {
    let etiquetaPrecio = ''
    if (precioMin.value !== null && precioMax.value !== null) {
      etiquetaPrecio = `${formatearPrecio(precioMin.value)} – ${formatearPrecio(precioMax.value)}`
    } else if (precioMin.value !== null) {
      etiquetaPrecio = `Desde ${formatearPrecio(precioMin.value)}`
    } else {
      etiquetaPrecio = `Hasta ${formatearPrecio(precioMax.value)}`
    }
    lista.push({
      id: 'precio',
      etiqueta: etiquetaPrecio,
      quitar: () => {
        precioMin.value = null
        precioMax.value = null
      },
    })
  }
  return lista
})

const productosVisibles = computed(() =>
  resultados.value.slice(0, limiteVisible.value),
)

const totalFiltrados = computed(() => resultados.value.length)
const hayMas = computed(() => limiteVisible.value < totalFiltrados.value)
const textoContador = computed(() =>
  totalFiltrados.value === 1 ? '1 producto' : `${totalFiltrados.value} productos`,
)

const tieneLineasConPrecioPedido = computed(() =>
  lineasDetalladas.value.some((item) => typeof item.precio === 'number' && Number.isFinite(item.precio)),
)

const textoUnidadesPedido = computed(() =>
  totalUnidades.value === 1 ? '1 producto' : `${totalUnidades.value} productos`,
)

const hrefWhatsAppGeneral = computed(() =>
  enlaceWhatsAppGeneral({
    numero: config.value.whatsapp,
    nombreVendedora: config.value.nombreVendedora,
  }),
)

function subirAlInicioDeGrilla() {
  if (typeof window === 'undefined' || !inicioGrillaRef.value) return
  const alturaBarra = barraFijaRef.value?.offsetHeight ?? 0
  const posicion =
    inicioGrillaRef.value.getBoundingClientRect().top + window.scrollY - alturaBarra - 12
  const destino = Math.max(0, posicion)
  window.scrollTo({ top: destino, behavior: 'auto' })
}

function seleccionarCategoria(valor) {
  subirAlInicioDeGrilla()
  categoria.value = valor || null
  subcategoria.value = null
  limiteVisible.value = TAMANO_TANDA
}

function seleccionarSubcategoria(valor) {
  subirAlInicioDeGrilla()
  if (valor && valor !== subcategoria.value) {
    subcategoria.value = valor
  } else {
    subcategoria.value = null
  }
  limiteVisible.value = TAMANO_TANDA
}

function limpiarTodosFiltros() {
  limpiar()
  limiteVisible.value = TAMANO_TANDA
}

function cargarMas() {
  if (!hayMas.value) return
  limiteVisible.value += TAMANO_TANDA
}

function centinelaSigueVisible() {
  if (typeof window === 'undefined' || !centinelaRef.value) return false
  const rect = centinelaRef.value.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0 && rect.top === 0 && rect.bottom === 0) {
    return false
  }
  const altoViewport = window.innerHeight || document.documentElement.clientHeight || 0
  return rect.top <= altoViewport + MARGEN_OBSERVER_PX && rect.bottom >= 0
}

let cargandoAuto = false
let tandasAutoConsecutivas = 0
let versionFiltro = 0
let rafScrollId = null

function reobservarCentinela() {
  if (!observadorPaginacion || !centinelaRef.value) return
  observadorPaginacion.unobserve(centinelaRef.value)
  if (estado.value === 'listo' && hayMas.value) {
    observadorPaginacion.observe(centinelaRef.value)
  }
}

async function cargarAutomatico() {
  if (cargandoAuto || !hayMas.value || tandasAutoConsecutivas >= MAX_TANDAS_AUTOMATICAS) {
    return
  }
  cargandoAuto = true
  const versionInicial = versionFiltro
  let salioDelMargen = false
  try {
    while (
      tandasAutoConsecutivas < MAX_TANDAS_AUTOMATICAS &&
      hayMas.value &&
      versionInicial === versionFiltro
    ) {
      cargarMas()
      tandasAutoConsecutivas += 1
      await nextTick()
      if (versionInicial !== versionFiltro || !hayMas.value) {
        break
      }
      if (!centinelaSigueVisible()) {
        salioDelMargen = true
        break
      }
    }
  } finally {
    if (salioDelMargen) {
      tandasAutoConsecutivas = 0
    }
    cargandoAuto = false
    reobservarCentinela()
  }
}

async function cargarMasManual() {
  tandasAutoConsecutivas = 0
  cargarMas()
  await nextTick()
  reobservarCentinela()
}

function manejarScroll() {
  tandasAutoConsecutivas = 0
  if (rafScrollId !== null || typeof window === 'undefined') return
  const programar =
    typeof window.requestAnimationFrame === 'function'
      ? window.requestAnimationFrame
      : (cb) => setTimeout(cb, 0)
  rafScrollId = programar(() => {
    rafScrollId = null
    if (estado.value === 'listo' && hayMas.value && !cargandoAuto && centinelaSigueVisible()) {
      void cargarAutomatico()
    }
  })
}

const codigoProductoQuery = computed(() =>
  limpiarTexto(typeof route.query.producto === 'string' ? route.query.producto : ''),
)

const tonoQuery = computed(() =>
  limpiarTexto(typeof route.query.tono === 'string' ? route.query.tono : ''),
)

const productoAbierto = computed(() => {
  if (estado.value !== 'listo' || !codigoProductoQuery.value) return null
  const clave = normalizar(codigoProductoQuery.value)
  return productos.value.find((p) => normalizar(p.codigo) === clave) ?? null
})

const tonoSeleccionado = computed(() => {
  if (!productoAbierto.value || !tonoQuery.value) return null
  const slugBuscado = aSlug(tonoQuery.value)
  if (!slugBuscado) return null
  return (
    productoAbierto.value.tonos.find(
      (t) => t.disponible && aSlug(t.tono) === slugBuscado,
    ) ?? null
  )
})

function manejarAbrirProducto(codigo) {
  const nuevaQuery = { ...route.query, producto: codigo }
  delete nuevaQuery.tono
  router.push({ query: nuevaQuery })
}

function manejarAgregarRapido(codigo) {
  const prod = productos.value.find((p) => p.codigo === codigo)
  agregarAlPedido(codigo, '')
  anuncioPedido.value = ''
  nextTick(() => {
    anuncioPedido.value = prod
      ? `${prod.nombre} agregado a tu pedido`
      : 'Producto agregado a tu pedido'
  })
}

function manejarAgregarDesdeDetalle({ codigo, tono }) {
  agregarAlPedido(codigo, tono)
}

function manejarCambiarCantidad({ clave, cantidad }) {
  cambiarCantidadPedido(clave, cantidad)
}

function manejarCerrarDetalle() {
  const nuevaQuery = { ...route.query }
  delete nuevaQuery.producto
  delete nuevaQuery.tono
  router.replace({ query: nuevaQuery })
}

function manejarSeleccionarTono(tonoObj) {
  const nuevaQuery = { ...route.query }
  if (tonoObj && tonoObj.disponible) {
    nuevaQuery.tono = aSlug(tonoObj.tono)
  } else {
    delete nuevaQuery.tono
  }
  router.replace({ query: nuevaQuery })
}

async function manejarFiltrarDesdeDetalle({ categoria: nuevaCat, subcategoria: nuevaSub }) {
  const nuevaQuery = { ...route.query }
  delete nuevaQuery.producto
  delete nuevaQuery.tono
  await router.replace({ query: nuevaQuery })
  categoria.value = nuevaCat || null
  subcategoria.value = nuevaSub || null
  limiteVisible.value = TAMANO_TANDA
  subirAlInicioDeGrilla()
}

watch(
  [estado, productos, codigoProductoQuery, tonoQuery],
  () => {
    if (estado.value !== 'listo') return

    const tieneProducto = route.query.producto !== undefined
    const tieneTono = route.query.tono !== undefined
    if (!tieneProducto && !tieneTono) return

    if (tieneProducto && !productoAbierto.value) {
      const nuevaQuery = { ...route.query }
      delete nuevaQuery.producto
      delete nuevaQuery.tono
      router.replace({ query: nuevaQuery })
      return
    }

    if (tieneTono && !tonoSeleccionado.value) {
      const nuevaQuery = { ...route.query }
      delete nuevaQuery.tono
      router.replace({ query: nuevaQuery })
    }
  },
  { immediate: true },
)

watch(
  [categoria, subcategoria, marcas, precioMin, precioMax, orden, busqueda],
  async () => {
    versionFiltro += 1
    tandasAutoConsecutivas = 0
    limiteVisible.value = TAMANO_TANDA
    await nextTick()
    reobservarCentinela()
  },
  { deep: true },
)

watch([estado, hayMas], async () => {
  await nextTick()
  reobservarCentinela()
})

let observadorPortada = null
let observadorPaginacion = null

function conectarObservadorPaginacion(elemento) {
  if (observadorPaginacion) {
    observadorPaginacion.disconnect()
    observadorPaginacion = null
  }
  if (!elemento || typeof IntersectionObserver === 'undefined') return
  observadorPaginacion = new IntersectionObserver(
    (entradas) => {
      if (entradas.some((entrada) => !entrada.isIntersecting)) {
        tandasAutoConsecutivas = 0
      }
      if (
        estado.value === 'listo' &&
        entradas.some((entrada) => entrada.isIntersecting) &&
        hayMas.value
      ) {
        void cargarAutomatico()
      }
    },
    { rootMargin: `${MARGEN_OBSERVER_PX}px` },
  )
  if (estado.value === 'listo' && hayMas.value) {
    observadorPaginacion.observe(elemento)
  }
}

onMounted(() => {
  if (typeof IntersectionObserver !== 'undefined' && portadaRef.value) {
    observadorPortada = new IntersectionObserver(
      (entradas) => {
        const entrada = entradas[0]
        if (entrada) {
          mostrarEncabezadoFijo.value = !entrada.isIntersecting
        }
      },
      { threshold: 0 },
    )
    observadorPortada.observe(portadaRef.value)
  }
  if (centinelaRef.value) {
    conectarObservadorPaginacion(centinelaRef.value)
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', manejarScroll, { passive: true })
  }
})

onBeforeUnmount(() => {
  versionFiltro += 1
  observadorPortada?.disconnect()
  observadorPaginacion?.disconnect()
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', manejarScroll)
    if (rafScrollId !== null && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafScrollId)
      rafScrollId = null
    }
  }
})
</script>

<template>
  <div class="min-h-dvh bg-lila text-ciruela">
    <!-- Portada con saludo (opción A · banda crema con borde inferior curvo) -->
    <section
      ref="portadaRef"
      class="rounded-b-[40px] bg-crema shadow-suave"
    >
      <div class="mx-auto flex max-w-7xl flex-col items-center px-5 pt-6 pb-5 text-center sm:flex-row sm:justify-center sm:gap-6 sm:py-7 sm:text-left">
        <div
          class="flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-chip border-4 border-superficie bg-crema shadow-suave sm:h-28 sm:w-28"
        >
          <img
            src="/logo.png"
            :alt="`Logo de ${config.nombreCatalogo}`"
            width="112"
            height="112"
            class="h-full w-full object-contain"
          />
        </div>
        <div class="mt-2.5 sm:mt-0">
          <h1 class="font-titulo text-[28px] leading-[1.08] font-semibold tracking-tight text-ciruela sm:text-[40px]">
            {{ config.nombreCatalogo }}
          </h1>
          <p class="mt-1.5 max-w-md text-[15px] leading-snug text-ciruela sm:text-base">
            Explora nuestro catálogo, elige tus tonos favoritos y pide directo por WhatsApp.
          </p>
        </div>
      </div>
    </section>

    <!-- Encabezado fijo compacto (al hacer scroll) + barra de categorías -->
    <header
      ref="barraFijaRef"
      class="sticky top-0 z-20 bg-lila/95 backdrop-blur-sm"
    >
      <div class="mx-auto max-w-7xl px-4">
        <div
          v-show="mostrarEncabezadoFijo"
          data-testid="encabezado-fijo"
          class="flex items-center justify-between border-b border-ciruela/15 py-2"
        >
          <span class="font-titulo text-xl font-semibold tracking-tight text-ciruela">
            {{ config.nombreCatalogo }}
          </span>
          <span
            v-if="estado === 'listo'"
            class="rounded-chip bg-superficie px-3 py-1 text-xs font-extrabold text-ciruela"
          >
            {{ textoContador }}
          </span>
        </div>

        <!-- Barra de categorías (RF-00 · chips blancos sin borde, activo ciruela) -->
        <nav
          v-if="categorias.length > 0"
          aria-label="Categorías del catálogo"
          data-testid="barra-categorias"
          class="sin-barra-scroll flex gap-2 overflow-x-auto py-3"
        >
          <button
            type="button"
            :aria-pressed="categoriaActiva === ''"
            class="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-chip border-0 px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors sm:text-[15px]"
            :class="
              categoriaActiva === ''
                ? 'bg-ciruela text-superficie shadow-suave'
                : 'bg-superficie text-ciruela hover:bg-lila-oscuro/40'
            "
            @click="seleccionarCategoria('')"
          >
            Todo
          </button>

          <button
            v-for="cat in categorias"
            :key="cat.valor"
            type="button"
            :aria-pressed="categoriaActiva === cat.valor"
            class="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-chip border-0 px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors sm:text-[15px]"
            :class="
              categoriaActiva === cat.valor
                ? 'bg-ciruela text-superficie shadow-suave'
                : 'bg-superficie text-ciruela hover:bg-lila-oscuro/40'
            "
            @click="seleccionarCategoria(cat.valor)"
          >
            <span>{{ cat.etiqueta }}</span>
          </button>
        </nav>

        <!-- Chips de subcategorías cuando hay una categoría seleccionada -->
        <nav
          v-if="categoriaSeleccionada && categoriaSeleccionada.subcategorias.length > 0"
          aria-label="Subcategorías"
          data-testid="barra-subcategorias"
          class="sin-barra-scroll flex gap-2 overflow-x-auto pb-3"
        >
          <button
            type="button"
            :aria-pressed="subcategoriaActiva === ''"
            class="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-chip border-0 px-3.5 py-1.5 text-[13px] font-bold whitespace-nowrap transition-colors"
            :class="
              subcategoriaActiva === ''
                ? 'bg-ciruela text-superficie shadow-suave'
                : 'bg-superficie/90 text-ciruela hover:bg-superficie'
            "
            @click="seleccionarSubcategoria('')"
          >
            Todas ({{ categoriaSeleccionada.cantidad }})
          </button>

          <button
            v-for="sub in categoriaSeleccionada.subcategorias"
            :key="sub.valor"
            type="button"
            :aria-pressed="subcategoriaActiva === sub.valor"
            class="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-chip border-0 px-3.5 py-1.5 text-[13px] font-bold whitespace-nowrap transition-colors"
            :class="
              subcategoriaActiva === sub.valor
                ? 'bg-ciruela text-superficie shadow-suave'
                : 'bg-superficie/90 text-ciruela hover:bg-superficie'
            "
            @click="seleccionarSubcategoria(sub.valor)"
          >
            {{ sub.etiqueta }} ({{ sub.cantidad }})
          </button>
        </nav>
      </div>
    </header>

    <!-- Contenido principal -->
    <main
      class="mx-auto max-w-7xl px-4 pt-2"
      :class="totalUnidades > 0 ? 'pb-32' : 'pb-24'"
    >
      <!-- Aviso discreto cuando se muestra caché tras fallo de red -->
      <div
        v-if="estado === 'listo' && error"
        role="status"
        data-testid="aviso-cache"
        class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-crema px-4 py-2.5 text-sm font-semibold text-ciruela shadow-suave"
      >
        <span>Mostrando la última versión guardada</span>
        <button
          type="button"
          class="inline-flex min-h-11 cursor-pointer items-center rounded-chip border-[1.5px] border-ciruela bg-superficie px-4 py-1.5 text-xs font-extrabold text-ciruela transition-colors hover:bg-ciruela hover:text-superficie"
          @click="recargar"
        >
          Reintentar
        </button>
      </div>

      <!-- Aviso único si algún producto del pedido salió del catálogo -->
      <div
        v-if="avisoEliminados && !panelPedidoAbierto"
        role="status"
        data-testid="aviso-eliminados-catalogo"
        class="mb-4 flex items-center justify-between gap-2 rounded-control bg-crema px-4 py-2.5 text-sm font-semibold text-ciruela shadow-suave"
      >
        <span>{{ avisoEliminados }}</span>
        <button
          type="button"
          aria-label="Cerrar aviso"
          class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-chip bg-superficie text-lg font-bold text-ciruela hover:bg-lila/50"
          @click="descartarAvisoPedido"
        >
          ×
        </button>
      </div>

      <p class="sr-only" role="status" aria-live="polite">
        {{ anuncioPedido }}
      </p>

      <!-- Estado: cargando sin caché -->
      <section v-if="estado === 'cargando'" aria-label="Cargando productos">
        <p class="sr-only" role="status">
          Cargando catálogo…
        </p>
        <div class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          <ProductoEsqueleto v-for="n in 8" :key="n" />
        </div>
      </section>

      <!-- Estado: error sin caché -->
      <section
        v-else-if="estado === 'error'"
        role="alert"
        data-testid="estado-error"
        class="mx-auto my-8 max-w-md rounded-[28px] bg-superficie px-6 py-8 text-center shadow-suave"
      >
        <h2 class="font-titulo text-[21px] font-semibold text-ciruela sm:text-[26px]">
          Ups, algo salió mal
        </h2>
        <p class="mt-2 text-[15px] text-ciruela sm:text-base">
          No pudimos cargar el catálogo. Revisa tu conexión.
        </p>
        <button
          type="button"
          class="mt-5 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-6 py-2.5 text-sm font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro sm:text-[15px]"
          @click="recargar"
        >
          Reintentar
        </button>
      </section>

      <!-- Estado: listo -->
      <FiltrosPanel
        v-else
        v-model:busqueda="busqueda"
        v-model:marcas="marcas"
        v-model:precio-min="precioMin"
        v-model:precio-max="precioMax"
        v-model:orden="orden"
        :marcas-disponibles="marcasDisponibles"
        :rango-precios="rangoPreciosCategoria"
        :total-resultados="totalFiltrados"
        :filtros-activos="filtrosActivos"
        @limpiar="limpiarTodosFiltros"
        @limpiar-busqueda="limpiarBusqueda"
      >
        <section ref="inicioGrillaRef" aria-label="Listado de productos">
          <!-- Chips de filtros activos -->
          <div
            v-if="chipsActivos.length > 0"
            data-testid="chips-filtros-activos"
            class="mb-3 flex flex-wrap items-center gap-2"
          >
            <button
              v-for="chip in chipsActivos"
              :key="chip.id"
              type="button"
              :aria-label="`Quitar filtro ${chip.etiqueta}`"
              class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-chip border-0 bg-superficie px-3.5 py-2 text-xs font-bold text-ciruela shadow-suave transition-colors hover:bg-lila-oscuro/40"
              @click="chip.quitar()"
            >
              <span>{{ chip.etiqueta }}</span>
              <span aria-hidden="true" class="text-sm leading-none">×</span>
            </button>
            <button
              v-if="chipsActivos.length >= 2"
              type="button"
              data-testid="boton-limpiar-chips"
              class="inline-flex min-h-11 cursor-pointer items-center px-2 text-sm font-bold text-ciruela underline underline-offset-2 hover:text-ciruela-oscuro"
              @click="limpiarTodosFiltros"
            >
              Limpiar todo
            </button>
          </div>

          <!-- Aviso cuando la búsqueda no encuentra resultados en la categoría y muestra todo el catálogo -->
          <div
            v-if="busquedaEnTodoCatalogo && categoriaSeleccionada"
            role="status"
            data-testid="aviso-busqueda-global"
            class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-crema px-4 py-3 text-sm font-semibold text-ciruela shadow-suave"
          >
            <span>
              No hay resultados en {{ categoriaSeleccionada.etiqueta }}. Mostrando
              {{ totalFiltrados }} en todo el catálogo.
            </span>
            <button
              type="button"
              data-testid="boton-volver-categoria"
              class="inline-flex min-h-11 cursor-pointer items-center rounded-chip border-[1.5px] border-ciruela bg-superficie px-4 py-2 text-xs font-extrabold text-ciruela transition-colors hover:bg-ciruela hover:text-superficie"
              @click="limpiarBusqueda"
            >
              Volver a {{ categoriaSeleccionada.etiqueta }}
            </button>
          </div>

          <div class="mb-3 flex items-baseline justify-between gap-2">
            <h2 class="font-titulo text-[21px] font-semibold text-ciruela sm:text-[26px]">
              {{
                busquedaEnTodoCatalogo || !categoriaSeleccionada
                  ? 'Todos los productos'
                  : categoriaSeleccionada.etiqueta
              }}
            </h2>
            <p
              data-testid="contador-productos"
              class="shrink-0 rounded-chip bg-superficie px-3 py-1 text-xs font-extrabold text-ciruela sm:text-sm"
            >
              {{ textoContador }}
            </p>
          </div>

          <SinResultados
            v-if="totalFiltrados === 0"
            @limpiar="limpiarTodosFiltros"
          />

          <template v-else>
            <div
              data-testid="grilla-productos"
              class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4"
            >
              <ProductoCard
                v-for="(producto, indice) in productosVisibles"
                :key="producto.codigo"
                :producto="producto"
                :indice="indice"
                :en-pedido="estaEnPedido(producto.codigo)"
                @abrir="manejarAbrirProducto"
                @agregar="manejarAgregarRapido"
              />
            </div>

            <!-- Paginación progresiva + respaldo accesible -->
            <div
              v-if="hayMas"
              class="mt-8 flex flex-col items-center gap-2 [overflow-anchor:none]"
            >
              <button
                type="button"
                data-testid="boton-ver-mas"
                class="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-7 py-2.5 text-sm font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro sm:text-[15px]"
                @click="cargarMasManual"
              >
                Ver más
              </button>
            </div>
          </template>
        </section>
      </FiltrosPanel>

      <!-- Centinela persistente (no se destruye entre tandas ni cambios de categoría; oculto cuando no hay más) -->
      <div
        v-show="estado === 'listo' && hayMas"
        ref="centinelaRef"
        data-testid="centinela-paginacion"
        class="h-1 w-full [overflow-anchor:none]"
        aria-hidden="true"
      />
    </main>

    <!-- Barra inferior fija con total cuando hay productos en Mi pedido (opción C) -->
    <div
      v-if="totalUnidades > 0 && !productoAbierto && !panelPedidoAbierto"
      data-testid="barra-mi-pedido"
      class="fixed inset-x-0 bottom-0 z-30 rounded-t-[24px] bg-superficie shadow-arriba"
      style="padding-bottom: max(0.875rem, env(safe-area-inset-bottom))"
    >
      <div class="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 pt-3 sm:px-6">
        <div class="flex min-w-0 flex-col">
          <span class="text-[13px] font-bold text-ciruela">
            {{ textoUnidadesPedido }}
          </span>
          <span class="truncate text-lg leading-tight font-extrabold text-ciruela">
            {{ tieneLineasConPrecioPedido ? formatearPrecio(totalAproximado) : formatearPrecio(null) }}
            <span
              v-if="tieneLineasConPrecioPedido && tienePrecioPorConsultar"
              class="text-xs font-bold text-malva"
            >
              + por consultar
            </span>
          </span>
        </div>

        <button
          ref="botonPedidoRef"
          type="button"
          aria-controls="panel-mi-pedido"
          :aria-expanded="panelPedidoAbierto"
          data-testid="boton-mi-pedido"
          class="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-5 py-2.5 text-[15px] font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro"
          @click="panelPedidoAbierto = true"
        >
          Ver pedido
        </button>
      </div>
    </div>

    <!-- Botón flotante «Escríbenos» cuando el pedido está vacío -->
    <a
      v-else-if="hrefWhatsAppGeneral && !productoAbierto && !panelPedidoAbierto"
      :href="hrefWhatsAppGeneral"
      target="_blank"
      rel="noopener noreferrer"
      data-testid="boton-whatsapp-flotante"
      class="fixed right-4 bottom-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-chip bg-ciruela px-5 py-2.5 text-[15px] font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        class="h-5 w-5 shrink-0 fill-current"
      >
        <path
          d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.78 14.08c-.24.68-1.42 1.3-1.96 1.38-.51.08-1.15.11-1.86-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.3-5.09-4.5-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.65-.08.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.12.08.72-.16 1.4Z"
        />
      </svg>
      <span>Escríbenos</span>
    </a>

    <!-- Panel «Mi pedido» -->
    <PedidoPanel
      :abierto="panelPedidoAbierto"
      :lineas="lineasDetalladas"
      :total-unidades="totalUnidades"
      :total-aproximado="totalAproximado"
      :tiene-precio-por-consultar="tienePrecioPorConsultar"
      :excede-maximo-lineas="excedeMaximoLineas"
      :aviso-eliminados="avisoEliminados"
      :numero="config.whatsapp"
      :nombre-vendedora="config.nombreVendedora"
      :elemento-retorno="botonPedidoRef"
      @cerrar="panelPedidoAbierto = false"
      @cambiar-cantidad="manejarCambiarCantidad"
      @quitar="quitarDelPedido"
      @vaciar="vaciarPedido"
      @descartar-aviso="descartarAvisoPedido"
    />

    <!-- Detalle del producto y selector de tonos -->
    <ProductoDetalle
      :producto="productoAbierto"
      :tono-seleccionado="tonoSeleccionado"
      @cerrar="manejarCerrarDetalle"
      @update:tono-seleccionado="manejarSeleccionarTono"
      @filtrar-categoria="manejarFiltrarDesdeDetalle"
      @agregar="manejarAgregarDesdeDetalle"
    >
      <template #accion>
        <BotonWhatsApp
          v-if="productoAbierto"
          :producto="productoAbierto"
          :tono-seleccionado="tonoSeleccionado"
          :numero="config.whatsapp"
          :nombre-vendedora="config.nombreVendedora"
          secundario
        />
      </template>
    </ProductoDetalle>
  </div>
</template>
