<script setup>
import { computed } from 'vue'
import { limpiarTexto } from '../utils/formato.js'
import { enlaceWhatsApp } from '../utils/whatsapp.js'

const props = defineProps({
  producto: {
    type: Object,
    required: true,
  },
  tonoSeleccionado: {
    type: Object,
    default: null,
  },
  numero: {
    type: String,
    default: '',
  },
  nombreVendedora: {
    type: String,
    default: '',
  },
  secundario: {
    type: Boolean,
    default: false,
  },
})

const vendedoraLimpia = computed(() => limpiarTexto(props.nombreVendedora))

const textoBoton = computed(() => {
  if (props.secundario) {
    return 'Pedir solo este por WhatsApp'
  }
  return vendedoraLimpia.value
    ? `Pedir a ${vendedoraLimpia.value} por WhatsApp`
    : 'Pedir por WhatsApp'
})

const tieneTonosDisponibles = computed(
  () =>
    Array.isArray(props.producto.tonos) &&
    props.producto.tonos.some((t) => t.disponible),
)

const tonoParaMensaje = computed(() => {
  if (props.tonoSeleccionado?.tono) return props.tonoSeleccionado.tono
  if (tieneTonosDisponibles.value) return 'por definir'
  return ''
})

const urlProducto = computed(() => {
  const origen =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : ''
  return `${origen}/p/${encodeURIComponent(props.producto.codigo)}`
})

const hrefWhatsApp = computed(() =>
  enlaceWhatsApp({
    numero: props.numero,
    nombreVendedora: vendedoraLimpia.value,
    producto: props.producto,
    tono: tonoParaMensaje.value,
    precio: props.producto.precio,
    urlProducto: urlProducto.value,
  }),
)
</script>

<template>
  <div
    v-if="hrefWhatsApp"
    class="flex items-center"
    :class="secundario ? 'justify-center' : ''"
  >
    <a
      :href="hrefWhatsApp"
      target="_blank"
      rel="noopener noreferrer"
      data-testid="boton-pedir-whatsapp"
      class="inline-flex items-center justify-center gap-2 rounded-chip text-center transition-colors"
      :class="
        secundario
          ? 'min-h-11 bg-transparent px-3 text-sm font-bold text-ciruela underline underline-offset-2 hover:bg-lila/40'
          : 'min-h-[52px] flex-1 bg-ciruela px-5 py-3 text-base font-extrabold text-superficie shadow-suave hover:bg-ciruela-oscuro'
      "
    >
      <svg
        v-if="!secundario"
        aria-hidden="true"
        viewBox="0 0 24 24"
        class="h-5 w-5 shrink-0 fill-current"
      >
        <path
          d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.78 14.08c-.24.68-1.42 1.3-1.96 1.38-.51.08-1.15.11-1.86-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.3-5.09-4.5-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.14 1.01 2.09 1.33 2.39 1.48.3.15.47.12.65-.08.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.08.12.08.72-.16 1.4Z"
        />
      </svg>
      <span>{{ textoBoton }}</span>
    </a>
  </div>
</template>
