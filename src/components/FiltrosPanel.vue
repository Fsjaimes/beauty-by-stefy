<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import FiltrosControles from './FiltrosControles.vue'

const props = defineProps({
  busqueda: {
    type: String,
    default: '',
  },
  marcas: {
    type: Array,
    default: () => [],
  },
  marcasDisponibles: {
    type: Array,
    default: () => [],
  },
  precioMin: {
    type: Number,
    default: null,
  },
  precioMax: {
    type: Number,
    default: null,
  },
  rangoPrecios: {
    type: Object,
    default: () => ({ min: null, max: null }),
  },
  orden: {
    type: String,
    default: 'destacados',
  },
  totalResultados: {
    type: Number,
    default: 0,
  },
  filtrosActivos: {
    type: Number,
    default: 0,
  },
  tieneSubcategorias: {
    type: Boolean,
    default: false,
  },
  encabezadoFijo: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'update:marcas',
  'update:precioMin',
  'update:precioMax',
  'update:orden',
  'limpiar',
])

const panelAbierto = ref(false)
const botonFiltrosRef = ref(null)
const dialogRef = ref(null)
const botonCerrarRef = ref(null)

const filtrosPanelCount = computed(() => {
  let total = props.marcas.length
  if (props.precioMin !== null || props.precioMax !== null) total += 1
  if (props.orden !== 'destacados') total += 1
  return total
})

const etiquetaBotonFiltros = computed(() => {
  if (filtrosPanelCount.value === 0) return 'Filtros'
  return filtrosPanelCount.value === 1
    ? 'Filtros, 1 activo'
    : `Filtros, ${filtrosPanelCount.value} activos`
})

const hayAlgoQueLimpiar = computed(
  () =>
    props.filtrosActivos > 0 ||
    filtrosPanelCount.value > 0 ||
    Boolean(props.busqueda.trim()),
)

const textoVerProductos = computed(() =>
  props.totalResultados === 1
    ? 'Ver 1 producto'
    : `Ver ${props.totalResultados} productos`,
)

const SELECTOR_ENFOCABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function obtenerEnfocables() {
  if (!dialogRef.value) return []
  return Array.from(dialogRef.value.querySelectorAll(SELECTOR_ENFOCABLES)).filter(
    (el) => el.offsetParent !== null,
  )
}

async function abrirPanel() {
  panelAbierto.value = true
  await nextTick()
  const objetivo = botonCerrarRef.value ?? obtenerEnfocables()[0]
  objetivo?.focus()
}

async function cerrarPanel() {
  if (!panelAbierto.value) return
  panelAbierto.value = false
  await nextTick()
  botonFiltrosRef.value?.focus()
}

function manejarTecladoPanel(evento) {
  if (!panelAbierto.value) return
  if (evento.key === 'Escape') {
    evento.preventDefault()
    void cerrarPanel()
    return
  }
  if (evento.key !== 'Tab') return

  const enfocables = obtenerEnfocables()
  if (enfocables.length === 0) return

  const primero = enfocables[0]
  const ultimo = enfocables[enfocables.length - 1]
  const activo = document.activeElement

  if (evento.shiftKey) {
    if (activo === primero || !dialogRef.value?.contains(activo)) {
      evento.preventDefault()
      ultimo.focus()
    }
  } else if (activo === ultimo || !dialogRef.value?.contains(activo)) {
    evento.preventDefault()
    primero.focus()
  }
}

watch(panelAbierto, (abierto) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = abierto ? 'hidden' : ''
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <div>
    <!-- Fila fija al bajar: botón de filtros (móvil) + subcategorías -->
    <div
      data-testid="barra-filtros-subcategorias"
      class="sticky top-[54px] z-20 -mx-4 mb-2 bg-lila px-4 pt-0.5 pb-1.5 transition-shadow"
      :class="[
        encabezadoFijo ? 'shadow-suave' : '',
        tieneSubcategorias ? '' : 'lg:hidden',
      ]"
    >
      <div class="sin-barra-scroll flex items-center gap-1.5 overflow-x-auto">
        <button
          ref="botonFiltrosRef"
          type="button"
          :aria-label="etiquetaBotonFiltros"
          :aria-expanded="panelAbierto"
          aria-controls="panel-filtros-movil"
          data-testid="boton-filtros-movil"
          class="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-chip border-0 text-[13px] whitespace-nowrap transition-colors lg:hidden"
          :class="
            filtrosPanelCount > 0
              ? 'min-w-11 bg-ciruela px-3 font-extrabold text-superficie hover:bg-ciruela-oscuro'
              : 'bg-superficie px-3.5 font-bold text-ciruela hover:bg-lila-oscuro/40'
          "
          @click="abrirPanel"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          <span v-if="filtrosPanelCount > 0" data-testid="contador-filtros-movil">
            {{ filtrosPanelCount }}
          </span>
          <span v-else>Filtros</span>
        </button>

        <slot name="subcategorias" />
      </div>
    </div>

    <!-- Layout escritorio: barra lateral fija + contenido principal -->
    <div class="lg:flex lg:items-start lg:gap-6">
      <aside
        aria-label="Filtros del catálogo"
        data-testid="panel-filtros-escritorio"
        class="hidden lg:sticky lg:top-28 lg:block lg:max-h-[calc(100dvh-8rem)] lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:rounded-tarjeta lg:bg-superficie lg:p-5 lg:shadow-suave"
      >
        <div class="mb-4 flex items-center justify-between gap-2">
          <h2 class="font-titulo text-[21px] font-semibold text-ciruela">
            Filtros
          </h2>
          <button
            v-if="hayAlgoQueLimpiar"
            type="button"
            data-testid="boton-limpiar-escritorio"
            class="inline-flex min-h-11 cursor-pointer items-center px-2 text-xs font-bold text-ciruela underline underline-offset-2 hover:text-ciruela-oscuro"
            @click="emit('limpiar')"
          >
            Limpiar todo
          </button>
        </div>

        <FiltrosControles
          prefijo-id="escritorio"
          :marcas-seleccionadas="marcas"
          :marcas-disponibles="marcasDisponibles"
          :precio-min="precioMin"
          :precio-max="precioMax"
          :rango-precios="rangoPrecios"
          :orden="orden"
          @update:marcas-seleccionadas="emit('update:marcas', $event)"
          @update:precio-min="emit('update:precioMin', $event)"
          @update:precio-max="emit('update:precioMax', $event)"
          @update:orden="emit('update:orden', $event)"
        />
      </aside>

      <div class="min-w-0 flex-1">
        <slot />
      </div>
    </div>

    <!-- Panel inferior móvil (bottom sheet con trampa de foco y cierre con Esc) -->
    <Teleport to="body">
      <div
        v-if="panelAbierto"
        class="fixed inset-0 z-40 flex items-end bg-ciruela/50 lg:hidden"
        @click.self="cerrarPanel"
        @keydown="manejarTecladoPanel"
      >
        <div
          id="panel-filtros-movil"
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-filtros-movil"
          data-testid="panel-filtros-movil"
          class="flex max-h-[85dvh] w-full flex-col rounded-t-[28px] bg-superficie text-ciruela shadow-suave"
        >
          <div class="flex items-center justify-between border-b border-dashed border-lila px-5 py-3.5">
            <h2
              id="titulo-filtros-movil"
              class="font-titulo text-[21px] font-semibold text-ciruela"
            >
              Filtros
            </h2>
            <button
              ref="botonCerrarRef"
              type="button"
              aria-label="Cerrar filtros"
              data-testid="boton-cerrar-filtros"
              class="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-chip bg-lila text-ciruela transition-colors hover:bg-lila-oscuro"
              @click="cerrarPanel"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.6"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div class="flex-1 overflow-y-auto px-5 py-4">
            <FiltrosControles
              prefijo-id="movil"
              :marcas-seleccionadas="marcas"
              :marcas-disponibles="marcasDisponibles"
              :precio-min="precioMin"
              :precio-max="precioMax"
              :rango-precios="rangoPrecios"
              :orden="orden"
              @update:marcas-seleccionadas="emit('update:marcas', $event)"
              @update:precio-min="emit('update:precioMin', $event)"
              @update:precio-max="emit('update:precioMax', $event)"
              @update:orden="emit('update:orden', $event)"
            />
          </div>

          <div class="flex items-center gap-3 border-t border-lila bg-superficie px-5 py-3.5">
            <button
              v-if="hayAlgoQueLimpiar"
              type="button"
              data-testid="boton-limpiar-movil"
              class="inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-chip border-[1.5px] border-ciruela bg-superficie px-4 py-2 text-sm font-extrabold text-ciruela transition-colors hover:bg-lila/40"
              @click="emit('limpiar')"
            >
              Limpiar todo
            </button>
            <button
              type="button"
              data-testid="boton-ver-resultados-movil"
              class="inline-flex min-h-12 flex-2 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-5 py-2 text-sm font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro"
              @click="cerrarPanel"
            >
              {{ textoVerProductos }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
