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
  'agregar',
])

const dialogRef = ref(null)
const botonCerrarRef = ref(null)
const selectorTonosRef = ref(null)
const errorTono = ref('')
const avisoPie = ref('')

let elementoOrigen = null
let codigoAbiertoPrevio = null
let temporizadorAviso = null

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

const tieneTonosDisponibles = computed(
  () =>
    Array.isArray(props.producto?.tonos) &&
    props.producto.tonos.some((t) => t.disponible),
)

const todosTonosAgotados = computed(
  () =>
    Array.isArray(props.producto?.tonos) &&
    props.producto.tonos.length > 0 &&
    !tieneTonosDisponibles.value,
)

function limpiarAvisoPie() {
  if (temporizadorAviso !== null) {
    clearTimeout(temporizadorAviso)
    temporizadorAviso = null
  }
  avisoPie.value = ''
}

function mostrarAvisoPie(mensaje) {
  limpiarAvisoPie()
  avisoPie.value = mensaje
  temporizadorAviso = setTimeout(() => {
    avisoPie.value = ''
    temporizadorAviso = null
  }, 2500)
}

const urlProducto = computed(() => {
  if (!props.producto) return ''
  const origen =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : ''
  return `${origen}/p/${encodeURIComponent(props.producto.codigo)}`
})

async function copiarAlPortapapeles(texto) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto)
    mostrarAvisoPie('Enlace copiado')
    return
  }
  if (typeof document !== 'undefined') {
    const area = document.createElement('textarea')
    area.value = texto
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    document.body.removeChild(area)
    mostrarAvisoPie('Enlace copiado')
  }
}

async function compartirProducto() {
  if (!props.producto) return
  const enlace = urlProducto.value
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: props.producto.nombre,
        url: enlace,
      })
      return
    } catch (err) {
      if (err?.name === 'AbortError') return
    }
  }
  try {
    await copiarAlPortapapeles(enlace)
  } catch {
    // Portapapeles denegado por permisos del navegador
  }
}

function manejarAgregarPedido() {
  if (!props.producto || todosTonosAgotados.value) return

  if (tieneTonosDisponibles.value && !props.tonoSeleccionado) {
    errorTono.value = 'Elige un tono para agregar este producto a tu pedido.'
    selectorTonosRef.value?.enfocar()
    return
  }

  errorTono.value = ''
  emit('agregar', {
    codigo: props.producto.codigo,
    tono: props.tonoSeleccionado?.tono ?? '',
  })

  mostrarAvisoPie('Agregado a tu pedido')
}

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
      errorTono.value = ''
      limpiarAvisoPie()
      elementoOrigen = document.activeElement
      codigoAbiertoPrevio = nuevoProducto.codigo
      document.body.style.overflow = 'hidden'
      await nextTick()
      botonCerrarRef.value?.focus()
    } else if (nuevoProducto && anteriorProducto) {
      if (nuevoProducto.codigo !== anteriorProducto.codigo) {
        errorTono.value = ''
        limpiarAvisoPie()
      }
      codigoAbiertoPrevio = nuevoProducto.codigo
    } else if (!nuevoProducto && anteriorProducto) {
      errorTono.value = ''
      limpiarAvisoPie()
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

watch(
  () => props.tonoSeleccionado,
  (nuevoTono) => {
    if (nuevoTono) {
      errorTono.value = ''
    }
  },
)

onBeforeUnmount(() => {
  limpiarAvisoPie()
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
        class="relative flex h-dvh w-full flex-col overflow-y-auto bg-superficie text-ciruela shadow-suave md:grid md:h-auto md:max-h-[90dvh] md:max-w-3xl md:grid-cols-2 md:grid-rows-[minmax(0,1fr)] md:overflow-hidden md:rounded-[28px]"
      >
        <button
          ref="botonCerrarRef"
          type="button"
          aria-label="Cerrar detalle"
          data-testid="boton-cerrar-detalle"
          class="absolute top-3 right-3 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-chip border-0 bg-lila text-ciruela transition-colors hover:bg-lila-oscuro"
          @click="emit('cerrar')"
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

        <!-- Imagen grande sobre superficie blanca (fija a la izquierda en escritorio) -->
        <div class="relative shrink-0 bg-superficie md:flex md:min-h-0 md:items-center md:justify-center md:border-r-[1.5px] md:border-dashed md:border-lila">
          <div class="relative flex aspect-square max-h-[250px] w-full items-center justify-center overflow-hidden bg-superficie md:max-h-full">
            <img
              :src="srcImagen"
              :srcset="srcsetImagen"
              sizes="(max-width: 767px) 100vw, 384px"
              width="800"
              height="800"
              fetchpriority="high"
              :alt="altImagen"
              :data-codigo-imagen="codigoImagenActiva"
              data-testid="imagen-detalle"
              class="h-full w-full object-contain"
            />
            <span
              v-if="producto.destacado"
              class="absolute top-3 left-3 rounded-chip bg-ciruela px-3 py-1 text-xs font-extrabold text-superficie shadow-suave"
            >
              Destacado
            </span>
          </div>
        </div>

        <!-- Información del producto -->
        <div
          data-testid="columna-info-detalle"
          class="flex flex-1 flex-col border-t-[1.5px] border-dashed border-lila md:min-h-0 md:overflow-y-auto md:border-t-0"
        >
          <div class="p-5 pb-8 sm:p-6 md:pb-4 md:pr-14">
            <nav
              v-if="producto.categoria"
              aria-label="Categoría del producto"
              data-testid="migas-detalle"
              class="mb-1 flex flex-wrap items-center gap-1.5 pr-10 text-xs font-extrabold tracking-[0.06em] text-malva uppercase md:pr-0"
            >
              <button
                type="button"
                class="-my-2 inline-flex min-h-11 min-w-11 cursor-pointer items-center underline decoration-malva/60 underline-offset-2 hover:text-ciruela"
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
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  class="-my-2 inline-flex min-h-11 min-w-11 cursor-pointer items-center underline decoration-malva/60 underline-offset-2 hover:text-ciruela"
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
              class="text-xs font-extrabold tracking-[0.08em] text-malva uppercase"
            >
              {{ producto.marca }}
            </p>

            <h2
              id="titulo-detalle-producto"
              class="mt-1 font-titulo text-[21px] leading-tight font-semibold text-ciruela sm:text-[26px]"
            >
              {{ producto.nombre }}
            </h2>

            <p
              v-if="producto.presentacion"
              data-testid="presentacion-detalle"
              class="mt-2 inline-flex w-fit rounded-chip bg-lila px-3 py-0.5 text-xs font-extrabold text-ciruela"
            >
              {{ producto.presentacion }}
            </p>

            <p
              data-testid="precio-detalle"
              class="mt-2.5 text-ciruela"
              :class="tienePrecio ? 'text-[20px] font-extrabold sm:text-[22px]' : 'text-lg font-bold'"
            >
              {{ precioFormateado }}
            </p>

            <p
              v-if="producto.descripcion"
              data-testid="descripcion-detalle"
              class="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ciruela sm:text-base"
            >
              {{ producto.descripcion }}
            </p>

            <SelectorTonos
              ref="selectorTonosRef"
              :tonos="producto.tonos"
              :model-value="tonoSeleccionado"
              :error-mensaje="errorTono"
              @update:model-value="emit('update:tonoSeleccionado', $event)"
            />
          </div>

          <!-- Pie fijo al fondo en móvil y en escritorio (siempre visible sin hacer scroll) -->
          <div
            data-testid="pie-accion-detalle"
            class="sticky bottom-0 z-10 mt-auto flex flex-col gap-2 border-t border-lila bg-superficie/95 px-5 py-3 backdrop-blur-sm md:bg-superficie md:px-6 md:pt-3 md:pb-5 md:backdrop-blur-none"
          >
            <div role="status" aria-live="polite" class="min-h-0">
              <p
                v-if="avisoPie"
                data-testid="aviso-agregado-detalle"
                class="flex items-center justify-center gap-2 rounded-chip bg-superficie px-4 py-2 text-sm font-extrabold text-ciruela shadow-suave"
              >
                <span
                  aria-hidden="true"
                  class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-chip bg-ciruela text-superficie"
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
                <span>{{ avisoPie }}</span>
              </p>
            </div>

            <div class="flex items-center gap-2.5">
              <button
                type="button"
                :disabled="todosTonosAgotados"
                data-testid="boton-agregar-pedido"
                class="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-5 py-3 text-base font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro disabled:cursor-not-allowed disabled:bg-agotado-fondo disabled:text-agotado disabled:shadow-none"
                @click="manejarAgregarPedido"
              >
                {{ todosTonosAgotados ? 'Tonos agotados' : 'Agregar a mi pedido' }}
              </button>

              <button
                type="button"
                data-testid="boton-compartir"
                aria-label="Compartir producto"
                title="Compartir producto"
                class="inline-flex h-[52px] w-[52px] shrink-0 cursor-pointer items-center justify-center rounded-chip border-[1.5px] border-ciruela bg-superficie text-ciruela transition-colors hover:bg-lila/40"
                @click="compartirProducto"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
              </button>
            </div>

            <slot name="accion" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
