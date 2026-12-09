<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { imgUrl } from '../utils/cloudinary.js'
import { formatearPrecio, limpiarTexto } from '../utils/formato.js'
import { MAX_LINEAS_PEDIDO, enlacePedidoWhatsApp } from '../utils/whatsapp.js'
import { MAX_CANTIDAD } from '../composables/usePedido.js'

const props = defineProps({
  abierto: {
    type: Boolean,
    default: false,
  },
  lineas: {
    type: Array,
    default: () => [],
  },
  totalUnidades: {
    type: Number,
    default: 0,
  },
  totalAproximado: {
    type: Number,
    default: 0,
  },
  tienePrecioPorConsultar: {
    type: Boolean,
    default: false,
  },
  excedeMaximoLineas: {
    type: Boolean,
    default: false,
  },
  avisoEliminados: {
    type: String,
    default: '',
  },
  numero: {
    type: String,
    default: '',
  },
  nombreVendedora: {
    type: String,
    default: '',
  },
  elementoRetorno: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits([
  'cerrar',
  'cambiar-cantidad',
  'quitar',
  'vaciar',
  'descartar-aviso',
])

const dialogRef = ref(null)
const botonCerrarRef = ref(null)
const confirmandoVaciar = ref(false)
const enviadoRecientemente = ref(false)
const anuncioLector = ref('')

let elementoOrigen = null

const vendedoraLimpia = computed(() => limpiarTexto(props.nombreVendedora))

const numeroValido = computed(
  () => String(props.numero ?? '').replace(/\D/g, '').length > 0,
)

const textoEnviar = computed(() =>
  vendedoraLimpia.value
    ? `Enviar pedido a ${vendedoraLimpia.value} por WhatsApp`
    : 'Enviar pedido por WhatsApp',
)

const hrefPedido = computed(() =>
  enlacePedidoWhatsApp({
    numero: props.numero,
    nombreVendedora: vendedoraLimpia.value,
    lineas: props.lineas,
  }),
)

const tieneLineasConPrecio = computed(() =>
  props.lineas.some((item) => typeof item.precio === 'number' && Number.isFinite(item.precio)),
)

const SELECTOR_ENFOCABLES =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function obtenerEnfocables() {
  if (!dialogRef.value) return []
  return Array.from(dialogRef.value.querySelectorAll(SELECTOR_ENFOCABLES)).filter(
    (el) => el.offsetParent !== null,
  )
}

function etiquetaLinea(linea) {
  return linea.tono ? `${linea.nombre}, tono ${linea.tono}` : linea.nombre
}

function anunciar(texto) {
  anuncioLector.value = ''
  nextTick(() => {
    anuncioLector.value = texto
  })
}

function disminuir(linea) {
  const siguiente = linea.cantidad - 1
  emit('cambiar-cantidad', { clave: linea.clave, cantidad: siguiente })
  if (siguiente <= 0) {
    anunciar(`${etiquetaLinea(linea)} quitado de tu pedido`)
  } else {
    anunciar(`Cantidad de ${etiquetaLinea(linea)}: ${siguiente}`)
  }
}

function aumentar(linea) {
  if (linea.cantidad >= MAX_CANTIDAD) return
  const siguiente = linea.cantidad + 1
  emit('cambiar-cantidad', { clave: linea.clave, cantidad: siguiente })
  anunciar(`Cantidad de ${etiquetaLinea(linea)}: ${siguiente}`)
}

function quitarLinea(linea) {
  emit('quitar', linea.clave)
  anunciar(`${etiquetaLinea(linea)} quitado de tu pedido`)
}

function confirmarVaciar() {
  confirmandoVaciar.value = false
  enviadoRecientemente.value = false
  emit('vaciar')
  anunciar('Tu pedido quedó vacío')
}

function marcarEnviado() {
  enviadoRecientemente.value = true
}

function manejarTeclado(evento) {
  if (!props.abierto) return
  if (evento.key === 'Escape') {
    evento.preventDefault()
    if (confirmandoVaciar.value) {
      confirmandoVaciar.value = false
      return
    }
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

function restaurarFoco() {
  if (typeof document === 'undefined') return
  const candidatos = [
    props.elementoRetorno,
    elementoOrigen,
    document.querySelector('[data-testid="boton-mi-pedido"]'),
    document.querySelector('[data-testid="boton-whatsapp-flotante"]'),
    document.querySelector('#buscador-catalogo'),
  ]
  for (const destino of candidatos) {
    if (destino && document.contains(destino) && typeof destino.focus === 'function') {
      destino.focus()
      return
    }
  }
}

watch(
  () => props.abierto,
  async (abierto, previo) => {
    if (typeof document === 'undefined') return

    if (abierto && !previo) {
      elementoOrigen = document.activeElement
      confirmandoVaciar.value = false
      enviadoRecientemente.value = false
      document.body.style.overflow = 'hidden'
      await nextTick()
      botonCerrarRef.value?.focus()
    } else if (!abierto && previo) {
      confirmandoVaciar.value = false
      document.body.style.overflow = ''
      await nextTick()
      await nextTick()
      restaurarFoco()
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
      v-if="abierto"
      data-testid="pedido-fondo"
      class="fixed inset-0 z-50 flex items-end justify-center bg-ciruela/50 md:items-stretch md:justify-end"
      @click.self="emit('cerrar')"
      @keydown="manejarTeclado"
    >
      <div
        id="panel-mi-pedido"
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-mi-pedido"
        data-testid="panel-mi-pedido"
        class="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-lila text-ciruela shadow-suave md:h-dvh md:max-h-dvh md:max-w-md md:rounded-none md:rounded-l-[28px]"
      >
        <!-- Encabezado sobre lila con botón cerrar blanco redondo -->
        <div class="flex items-center justify-between gap-2 px-4 pt-4 pb-3 sm:px-5">
          <h2
            id="titulo-mi-pedido"
            class="font-titulo text-[24px] font-semibold text-ciruela"
          >
            Mi pedido
            <span v-if="totalUnidades > 0" class="text-lg font-semibold text-ciruela">
              ({{ totalUnidades }})
            </span>
          </h2>
          <button
            ref="botonCerrarRef"
            type="button"
            aria-label="Cerrar mi pedido"
            data-testid="boton-cerrar-pedido"
            class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-chip bg-superficie text-ciruela shadow-suave transition-colors hover:bg-crema"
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
        </div>

        <!-- Región de anuncios para lectores de pantalla -->
        <p class="sr-only" role="status" aria-live="polite">
          {{ anuncioLector }}
        </p>

        <!-- Contenido scrollable -->
        <div class="flex-1 overflow-y-auto px-3 pb-4 sm:px-4">
          <!-- Aviso único si algún producto fue retirado del catálogo -->
          <div
            v-if="avisoEliminados"
            role="status"
            data-testid="aviso-eliminados-pedido"
            class="mb-3 flex items-center justify-between gap-2 rounded-control bg-crema px-3.5 py-2 text-xs font-bold text-ciruela shadow-suave"
          >
            <span>{{ avisoEliminados }}</span>
            <button
              type="button"
              aria-label="Cerrar aviso"
              class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-chip bg-superficie text-base font-bold text-ciruela hover:bg-lila/50"
              @click="emit('descartar-aviso')"
            >
              ×
            </button>
          </div>

          <!-- Estado vacío (pedido.html) -->
          <div
            v-if="lineas.length === 0"
            data-testid="pedido-vacio"
            class="flex flex-col items-center gap-3 rounded-[28px] bg-superficie px-6 py-8 text-center shadow-suave"
          >
            <span
              aria-hidden="true"
              class="inline-flex h-[84px] w-[84px] items-center justify-center rounded-chip bg-crema text-ciruela"
            >
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 8h12l-1 12H7z" />
                <path d="M9 8a3 3 0 0 1 6 0" />
              </svg>
            </span>
            <p class="font-titulo text-[21px] font-semibold text-ciruela">
              Tu pedido está vacío
            </p>
            <p class="text-[15px] leading-relaxed text-ciruela">
              Toca «+» en un producto sin tonos o «Agregar a mi pedido» en su detalle.
            </p>
            <button
              type="button"
              class="mt-1 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-chip border-[1.5px] border-ciruela bg-superficie px-6 text-[15px] font-extrabold text-ciruela transition-colors hover:bg-lila/40"
              @click="emit('cerrar')"
            >
              Ver el catálogo
            </button>
          </div>

          <!-- Lista de productos en tarjetas blancas sobre lila -->
          <ul v-else data-testid="lista-pedido" class="flex flex-col gap-2.5">
            <li
              v-for="linea in lineas"
              :key="linea.clave"
              data-testid="linea-pedido"
              :data-clave="linea.clave"
              class="flex gap-3 rounded-tarjeta bg-superficie p-3 shadow-suave"
            >
              <img
                :src="imgUrl(linea.codigoImagen, 200)"
                :alt="linea.nombre"
                width="56"
                height="56"
                loading="lazy"
                class="h-14 w-14 shrink-0 rounded-[14px] border border-lila bg-superficie object-contain"
              />

              <div class="flex min-w-0 flex-1 flex-col gap-1">
                <p
                  v-if="linea.marca"
                  class="truncate text-[11px] font-extrabold tracking-[0.08em] text-malva uppercase"
                >
                  {{ linea.marca }}
                </p>
                <p class="text-[15px] leading-snug font-bold text-ciruela">
                  {{ linea.nombre }}
                </p>

                <div v-if="linea.tono" class="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ciruela">
                  <span
                    v-if="linea.colorHex && !linea.tonoAgotado"
                    aria-hidden="true"
                    class="inline-block h-2.5 w-2.5 shrink-0 rounded-chip border border-malva/50"
                    :style="{ backgroundColor: linea.colorHex }"
                  />
                  <span>Tono: {{ linea.tono }}</span>
                  <span
                    v-if="linea.tonoAgotado"
                    data-testid="insignia-tono-agotado"
                    class="rounded-chip border border-agotado-borde bg-agotado-fondo px-2 py-0.5 text-[11px] font-bold text-agotado"
                  >
                    Agotado
                  </span>
                </div>

                <p class="text-[15px] font-extrabold text-ciruela">
                  {{ formatearPrecio(linea.precio) }}
                </p>

                <div class="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <!-- Control − / + en píldora lila (botones 44×44 px) -->
                  <div class="inline-flex items-center rounded-chip bg-lila">
                    <button
                      type="button"
                      data-testid="boton-disminuir-cantidad"
                      :aria-label="`Disminuir cantidad de ${etiquetaLinea(linea)}`"
                      class="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-l-chip text-lg font-extrabold text-ciruela transition-colors hover:bg-lila-oscuro"
                      @click="disminuir(linea)"
                    >
                      −
                    </button>
                    <span
                      data-testid="cantidad-linea"
                      class="min-w-6 text-center text-sm font-extrabold text-ciruela"
                      aria-live="off"
                    >
                      {{ linea.cantidad }}
                    </span>
                    <button
                      type="button"
                      data-testid="boton-aumentar-cantidad"
                      :disabled="linea.cantidad >= MAX_CANTIDAD"
                      :aria-label="`Aumentar cantidad de ${etiquetaLinea(linea)}`"
                      class="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-chip text-lg font-extrabold text-ciruela transition-colors hover:bg-lila-oscuro disabled:cursor-not-allowed disabled:bg-agotado-fondo disabled:text-agotado"
                      @click="aumentar(linea)"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="boton-quitar-linea"
                    :aria-label="`Quitar ${etiquetaLinea(linea)} de mi pedido`"
                    class="inline-flex min-h-11 cursor-pointer items-center rounded-chip px-3 text-xs font-bold text-ciruela underline underline-offset-2 hover:bg-lila/50"
                    @click="quitarLinea(linea)"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </div>

        <!-- Pie blanco con borde superior curvo, total en Fredoka y botón enviar -->
        <div
          v-if="lineas.length > 0"
          data-testid="pie-mi-pedido"
          class="rounded-t-[28px] bg-superficie px-5 py-4 shadow-arriba"
        >
          <div class="mb-3 flex flex-col gap-0.5">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-sm font-bold text-ciruela">Total aproximado</span>
              <span data-testid="total-aproximado" class="font-titulo text-[24px] font-semibold text-ciruela">
                {{ tieneLineasConPrecio ? formatearPrecio(totalAproximado) : formatearPrecio(null) }}
              </span>
            </div>
            <p
              v-if="tieneLineasConPrecio && tienePrecioPorConsultar"
              data-testid="nota-por-consultar"
              class="text-right text-xs font-bold text-malva"
            >
              + productos con precio por consultar
            </p>
          </div>

          <p
            v-if="excedeMaximoLineas"
            role="alert"
            data-testid="aviso-maximo-lineas"
            class="mb-3 rounded-control border border-ciruela/30 bg-crema px-3.5 py-2 text-xs font-bold text-ciruela"
          >
            Tu pedido tiene más de {{ MAX_LINEAS_PEDIDO }} productos distintos. Quita algunos
            para enviarlo en un solo mensaje.
          </p>

          <p
            v-if="enviadoRecientemente"
            role="status"
            data-testid="aviso-post-envio"
            class="mb-3 rounded-control bg-crema px-3.5 py-2 text-xs font-semibold text-ciruela"
          >
            Tu lista sigue guardada por si necesitas ajustar algo. Cuando termines, puedes vaciar tu pedido abajo.
          </p>

          <template v-if="numeroValido">
            <button
              v-if="excedeMaximoLineas || !hrefPedido"
              type="button"
              disabled
              data-testid="boton-enviar-pedido"
              class="inline-flex min-h-[52px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-chip bg-agotado-fondo px-5 py-3 text-center text-[15px] font-extrabold text-agotado"
            >
              <span>{{ textoEnviar }}</span>
            </button>

            <a
              v-else
              :href="hrefPedido"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="boton-enviar-pedido"
              class="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-chip bg-ciruela px-5 py-3 text-center text-[15px] font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro"
              @click="marcarEnviado"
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
              <span>{{ textoEnviar }}</span>
            </a>
          </template>

          <!-- Vaciar pedido con confirmación -->
          <div class="mt-2 flex items-center justify-center">
            <div
              v-if="confirmandoVaciar"
              data-testid="confirmacion-vaciar"
              class="flex w-full flex-wrap items-center justify-between gap-2 rounded-control bg-crema px-3.5 py-2"
            >
              <span class="text-xs font-bold text-ciruela">¿Vaciar todo tu pedido?</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="boton-cancelar-vaciar"
                  class="inline-flex min-h-11 cursor-pointer items-center rounded-chip border border-malva bg-superficie px-3.5 text-xs font-bold text-ciruela hover:bg-lila/40"
                  @click="confirmandoVaciar = false"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  data-testid="boton-confirmar-vaciar"
                  class="inline-flex min-h-11 cursor-pointer items-center rounded-chip bg-ciruela px-3.5 text-xs font-extrabold text-superficie hover:bg-ciruela-oscuro"
                  @click="confirmarVaciar"
                >
                  Sí, vaciar
                </button>
              </div>
            </div>

            <button
              v-else
              type="button"
              data-testid="boton-vaciar-pedido"
              class="inline-flex min-h-11 cursor-pointer items-center rounded-chip px-4 text-sm font-bold text-ciruela underline underline-offset-2 hover:bg-lila/40"
              @click="confirmandoVaciar = true"
            >
              Vaciar pedido
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
