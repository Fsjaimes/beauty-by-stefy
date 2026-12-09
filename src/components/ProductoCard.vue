<script setup>
import { computed } from 'vue'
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
})

const emit = defineEmits(['abrir'])

const MAX_TONOS_VISIBLES = 5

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
</script>

<template>
  <button
    type="button"
    data-testid="producto-card"
    :data-codigo="producto.codigo"
    :aria-label="etiquetaAccesible"
    class="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-tarjeta border border-malva/40 bg-superficie text-left transition-shadow hover:border-malva hover:shadow-md"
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
        class="h-full w-full object-cover transition-transform duration-200 motion-safe:group-hover:scale-[1.02]"
      />
      <span
        v-if="producto.destacado"
        class="absolute top-2 left-2 rounded-chip bg-ciruela px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-superficie shadow-xs"
      >
        Destacado
      </span>
    </span>

    <span class="flex flex-1 flex-col gap-1 p-3 sm:p-3.5">
      <span
        v-if="producto.marca"
        class="block truncate text-xs font-medium text-malva"
      >
        {{ producto.marca }}
      </span>

      <span class="block line-clamp-2 text-sm font-semibold leading-snug text-ciruela sm:text-[15px]">
        {{ producto.nombre }}
      </span>

      <span
        v-if="producto.presentacion"
        class="block text-xs text-malva"
      >
        {{ producto.presentacion }}
      </span>

      <span
        v-if="tonos.length > 0"
        aria-hidden="true"
        class="mt-1 flex flex-wrap items-center gap-1.5"
      >
        <span
          v-for="(item, idx) in tonosVisibles"
          :key="`${item.tono}-${idx}`"
          :title="item.disponible ? item.tono : `${item.tono} (agotado)`"
          class="inline-block h-3.5 w-3.5 rounded-chip border"
          :class="
            item.disponible && item.colorHex
              ? 'border-malva/50'
              : 'border-agotado-borde bg-agotado-fondo'
          "
          :style="
            item.disponible && item.colorHex
              ? { backgroundColor: item.colorHex }
              : undefined
          "
        />
        <span
          v-if="tonosRestantes > 0"
          class="text-[11px] font-semibold text-malva"
        >
          +{{ tonosRestantes }}
        </span>
      </span>

      <span
        class="mt-auto block pt-2 text-ciruela"
        :class="tienePrecio ? 'text-base font-bold' : 'text-sm font-semibold'"
      >
        {{ precioFormateado }}
      </span>
    </span>
  </button>
</template>
