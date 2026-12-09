<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { imgSrcset, imgUrl } from '../utils/cloudinary.js'
import { formatearPrecio } from '../utils/formato.js'

const props = defineProps({
  producto: {
    type: Object,
    required: true,
  },
  indice: {
    type: Number,
    default: 99,
  },
  enPedido: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['abrir', 'agregar'])

const MAX_TONOS_VISIBLES = 3
const animandoAgregar = ref(false)
let temporizadorAnimacion = null

const srcImagen = computed(() => imgUrl(props.producto.codigo, 400))
const srcsetImagen = computed(() => imgSrcset(props.producto.codigo))
const precioFormateado = computed(() => formatearPrecio(props.producto.precio))
const tienePrecio = computed(() => typeof props.producto.precio === 'number')
const esPrioritaria = computed(() => props.indice < 4)
const esPrimera = computed(() => props.indice === 0)

const etiquetaAccesible = computed(() => {
  const partes = [props.producto.nombre]
  if (props.producto.marca) {
    partes.push(props.producto.marca)
  }
  partes.push(precioFormateado.value)
  return partes.join(', ')
})

const etiquetaBotonAgregar = computed(() =>
  props.enPedido
    ? `${props.producto.nombre} está en tu pedido. Agregar otro`
    : `Agregar ${props.producto.nombre} a mi pedido`,
)

const tonos = computed(() =>
  Array.isArray(props.producto.tonos) ? props.producto.tonos : [],
)
const tonosVisibles = computed(() => tonos.value.slice(0, MAX_TONOS_VISIBLES))
const tonosRestantes = computed(() =>
  Math.max(0, tonos.value.length - MAX_TONOS_VISIBLES),
)

function abrirProducto() {
  emit('abrir', props.producto.codigo)
}

function agregarRapido() {
  animandoAgregar.value = true
  if (temporizadorAnimacion !== null) {
    clearTimeout(temporizadorAnimacion)
  }
  temporizadorAnimacion = setTimeout(() => {
    animandoAgregar.value = false
    temporizadorAnimacion = null
  }, 150)
  emit('agregar', props.producto.codigo)
}

onBeforeUnmount(() => {
  if (temporizadorAnimacion !== null) {
    clearTimeout(temporizadorAnimacion)
  }
})
</script>

<template>
  <article
    class="group relative flex h-full w-full flex-col overflow-hidden rounded-tarjeta border-[1.5px] border-malva bg-superficie transition-shadow hover:shadow-suave"
  >
    <button
      type="button"
      data-testid="producto-card"
      :data-codigo="producto.codigo"
      :aria-label="etiquetaAccesible"
      class="flex h-full w-full flex-1 cursor-pointer flex-col text-left"
      @click="abrirProducto"
    >
      <span class="relative block aspect-square w-full overflow-hidden bg-superficie">
        <img
          :src="srcImagen"
          :srcset="srcsetImagen"
          sizes="(max-width: 767px) calc(50vw - 1.5rem), (max-width: 1023px) calc(33.333vw - 2rem), 280px"
          :loading="esPrioritaria ? 'eager' : 'lazy'"
          :fetchpriority="esPrimera ? 'high' : undefined"
          decoding="async"
          width="400"
          height="400"
          :alt="producto.nombre"
          class="h-full w-full object-contain"
        />
        <span
          v-if="producto.destacado"
          class="absolute top-2 left-2 rounded-chip bg-ciruela px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-superficie shadow-suave"
        >
          Destacado
        </span>
      </span>

      <span class="flex flex-1 flex-col gap-1.5 border-t-[1.5px] border-dashed border-lila px-3 pt-2.5 pb-3 sm:px-3.5 sm:pt-3 sm:pb-3.5">
        <!-- Paleta de hasta 3 puntos de color + "+N tonos" o presentación si no tiene tonos -->
        <span
          v-if="tonos.length > 0"
          aria-hidden="true"
          class="flex flex-wrap items-center gap-1.5"
        >
          <span
            v-for="(item, idx) in tonosVisibles"
            :key="`${item.tono}-${idx}`"
            :title="item.disponible ? item.tono : `${item.tono} (agotado)`"
            class="inline-block h-3.5 w-3.5 rounded-chip border-[1.5px] border-superficie ring-1"
            :class="
              item.disponible && item.colorHex
                ? 'ring-malva'
                : 'bg-agotado-fondo ring-agotado-borde'
            "
            :style="
              item.disponible && item.colorHex
                ? { backgroundColor: item.colorHex }
                : undefined
            "
          />
          <span
            v-if="tonosRestantes > 0"
            class="ml-0.5 text-xs font-extrabold text-ciruela"
          >
            +{{ tonosRestantes }} {{ tonosRestantes === 1 ? 'tono' : 'tonos' }}
          </span>
        </span>

        <span
          v-else-if="producto.presentacion"
          class="block text-xs font-extrabold text-ciruela"
        >
          {{ producto.presentacion }}
        </span>

        <span
          v-if="producto.marca"
          class="block truncate text-xs font-extrabold tracking-[0.08em] text-malva uppercase"
        >
          {{ producto.marca }}
        </span>

        <span class="block line-clamp-2 text-[15px] leading-snug font-bold text-ciruela sm:text-base">
          {{ producto.nombre }}
        </span>

        <span class="mt-auto flex items-center pt-1.5">
          <span
            class="inline-flex items-center rounded-chip bg-lila px-3 py-1 leading-tight text-ciruela"
            :class="
              tienePrecio
                ? 'text-[15px] font-extrabold sm:text-[17px]'
                : 'text-xs font-extrabold sm:text-sm'
            "
          >
            {{ precioFormateado }}
          </span>
        </span>
      </span>
    </button>

    <button
      v-if="tonos.length === 0"
      type="button"
      data-testid="boton-agregar-rapido"
      :aria-label="etiquetaBotonAgregar"
      class="group/agregar absolute top-0.5 right-0.5 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-chip bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ciruela"
      @click.stop="agregarRapido"
    >
      <span
        data-testid="circulo-agregar-rapido"
        class="inline-flex h-8 w-8 items-center justify-center rounded-chip shadow-suave transition-colors motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-90"
        :class="[
          enPedido
            ? 'border border-ciruela bg-ciruela text-superficie group-hover/agregar:bg-ciruela-oscuro'
            : 'border border-malva bg-superficie text-ciruela group-hover/agregar:bg-lila',
          animandoAgregar ? 'motion-safe:scale-110' : '',
        ]"
      >
        <svg
          v-if="enPedido"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <svg
          v-else
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
    </button>
  </article>
</template>
