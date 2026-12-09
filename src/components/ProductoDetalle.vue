<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import SelectorTonos from './SelectorTonos.vue'
import { imgSrcset, imgUrl } from '../utils/cloudinary.js'
import { formatearPrecio } from '../utils/formato.js'

const props = defineProps({
  producto: {
    type: Object,
    default: null,
  },
  tonoSeleccionado: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits([
  'cerrar',
  'update:tonoSeleccionado',
  'filtrar-categoria',
])

const dialogRef = ref(null)
const botonCerrarRef = ref(null)

let elementoOrigen = null
let codigoAbiertoPrevio = null

const codigoImagenActiva = computed(() => {
  if (!props.producto) return ''
  return props.tonoSeleccionado?.codigoImagen || props.producto.codigo
})

const srcImagen = computed(() =>
  codigoImagenActiva.value ? imgUrl(codigoImagenActiva.value, 800) : '/placeholder.svg',
)

const srcsetImagen = computed(() =>
  codigoImagenActiva.value
    ? imgSrcset(codigoImagenActiva.value, [400, 800, 1200])
    : '/placeholder.svg',
)

const altImagen = computed(() => {
  if (!props.producto) return ''
  if (props.tonoSeleccionado?.codigoImagen) {
    return `${props.producto.nombre} — ${props.tonoSeleccionado.tono}`
  }
  return props.producto.nombre
})

const precioFormateado = computed(() =>
  props.producto ? formatearPrecio(props.producto.precio) : '',
)

const tienePrecio = computed(() =>
  Boolean(props.producto && typeof props.producto.precio === 'number'),
)

const SELECTOR_ENFOCABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function obtenerEnfocables() {
  if (!dialogRef.value) return []
  return Array.from(dialogRef.value.querySelectorAll(SELECTOR_ENFOCABLES)).filter((el) => {
    const tabindex = el.getAttribute('tabindex')
    if (tabindex === '-1') return false
    if (el.getAttribute('aria-disabled') === 'true') return false
    return el.offsetParent !== null
  })
}

function restaurarFoco(codigo) {
  if (typeof document === 'undefined') return
  if (codigo) {
    const tarjeta = Array.from(
      document.querySelectorAll('[data-testid="producto-card"]'),
    ).find((el) => el.getAttribute('data-codigo') === codigo)
    if (tarjeta && typeof tarjeta.focus === 'function') {
      tarjeta.focus()
      return
    }
  }
  if (elementoOrigen && document.contains(elementoOrigen) && typeof elementoOrigen.focus === 'function') {
    elementoOrigen.focus()
  }
}

function manejarTeclado(evento) {
  if (!props.producto) return
  if (evento.key === 'Escape') {
    evento.preventDefault()
    emit('cerrar')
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

watch(
  () => props.producto,
  async (nuevoProducto, anteriorProducto) => {
    if (typeof document === 'undefined') return

    if (nuevoProducto && !anteriorProducto) {
      elementoOrigen = document.activeElement
      codigoAbiertoPrevio = nuevoProducto.codigo
      document.body.style.overflow = 'hidden'
      await nextTick()
      botonCerrarRef.value?.focus()
    } else if (nuevoProducto && anteriorProducto) {
      codigoAbiertoPrevio = nuevoProducto.codigo
    } else if (!nuevoProducto && anteriorProducto) {
      document.body.style.overflow = ''
      const codigoARestaurar = codigoAbiertoPrevio ?? anteriorProducto.codigo
      codigoAbiertoPrevio = null
      await nextTick()
      restaurarFoco(codigoARestaurar)
      elementoOrigen = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="producto"
      data-testid="detalle-fondo"
      class="fixed inset-0 z-50 flex items-stretch justify-center bg-ciruela/50 md:items-center md:p-6"
      @click.self="emit('cerrar')"
      @keydown="manejarTeclado"
    >
      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-detalle-producto"
        data-testid="producto-detalle"
        class="relative flex h-dvh w-full flex-col overflow-y-auto bg-superficie text-ciruela shadow-xl md:grid md:h-auto md:max-h-[90dvh] md:max-w-3xl md:grid-cols-2 md:overflow-hidden md:rounded-tarjeta"
      >
        <button
          ref="botonCerrarRef"
          type="button"
          aria-label="Cerrar detalle"
          data-testid="boton-cerrar-detalle"
          class="absolute top-3 right-3 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-chip border border-malva/40 bg-superficie/95 text-2xl leading-none font-bold text-ciruela shadow-xs transition-colors hover:bg-lila/60"
          @click="emit('cerrar')"
        >
          ×
        </button>

        <!-- Imagen grande sobre superficie blanca -->
        <div class="relative shrink-0 bg-superficie md:flex md:items-center md:justify-center md:border-r md:border-malva/25">
          <div class="relative aspect-square w-full overflow-hidden bg-superficie">
            <img
              :src="srcImagen"
              :srcset="srcsetImagen"
              sizes="(max-width: 767px) 100vw, 384px"
              width="800"
              height="800"
              :alt="altImagen"
              :data-codigo-imagen="codigoImagenActiva"
              data-testid="imagen-detalle"
              class="h-full w-full object-cover"
            />
            <span
              v-if="producto.destacado"
              class="absolute top-3 left-3 rounded-chip bg-ciruela px-3 py-1 text-xs font-semibold text-superficie shadow-xs"
            >
              Destacado
            </span>
          </div>
        </div>

        <!-- Información del producto -->
        <div class="flex flex-1 flex-col md:overflow-y-auto">
          <div class="p-5 pb-6 sm:p-6 md:pb-4 md:pr-14">
            <nav
              v-if="producto.categoria"
              aria-label="Categoría del producto"
              data-testid="migas-detalle"
              class="mb-2 flex flex-wrap items-center gap-1.5 pr-10 text-xs font-medium text-malva md:pr-0"
            >
              <button
                type="button"
                class="cursor-pointer underline decoration-malva/60 underline-offset-2 hover:text-ciruela"
                @click="
                  emit('filtrar-categoria', {
                    categoria: producto.categoriaNorm,
                    subcategoria: null,
                  })
                "
              >
                {{ producto.categoria }}
              </button>
              <template v-if="producto.subcategoria">
                <span aria-hidden="true">›</span>
                <button
                  type="button"
                  class="cursor-pointer underline decoration-malva/60 underline-offset-2 hover:text-ciruela"
                  @click="
                    emit('filtrar-categoria', {
                      categoria: producto.categoriaNorm,
                      subcategoria: producto.subcategoriaNorm,
                    })
                  "
                >
                  {{ producto.subcategoria }}
                </button>
              </template>
            </nav>

            <p
              v-if="producto.marca"
              class="text-sm font-medium text-malva"
            >
              {{ producto.marca }}
            </p>

            <h2
              id="titulo-detalle-producto"
              class="mt-0.5 font-titulo text-2xl font-bold leading-tight text-ciruela"
            >
              {{ producto.nombre }}
            </h2>

            <p
              v-if="producto.presentacion"
              data-testid="presentacion-detalle"
              class="mt-2 inline-flex w-fit rounded-chip bg-lila/50 px-2.5 py-0.5 text-xs font-semibold text-ciruela"
            >
              {{ producto.presentacion }}
            </p>

            <p
              data-testid="precio-detalle"
              class="mt-3 text-ciruela"
              :class="tienePrecio ? 'text-2xl font-bold' : 'text-lg font-semibold'"
            >
              {{ precioFormateado }}
            </p>

            <p
              v-if="producto.descripcion"
              data-testid="descripcion-detalle"
              class="mt-4 text-sm leading-relaxed text-ciruela"
            >
              {{ producto.descripcion }}
            </p>

            <SelectorTonos
              :tonos="producto.tonos"
              :model-value="tonoSeleccionado"
              @update:model-value="emit('update:tonoSeleccionado', $event)"
            />
          </div>

          <!-- Pie fijo en móvil (alcanzable con el pulgar) y flujo normal en escritorio -->
          <div
            v-if="$slots.accion"
            data-testid="pie-accion-detalle"
            class="sticky bottom-0 z-10 mt-auto border-t border-malva/25 bg-superficie/95 px-5 py-3 backdrop-blur-sm md:static md:border-t-0 md:bg-transparent md:px-6 md:pt-2 md:pb-6 md:backdrop-blur-none"
          >
            <slot name="accion" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
