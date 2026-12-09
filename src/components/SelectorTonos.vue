<script setup>
import { computed, ref, useId } from 'vue'

const props = defineProps({
  tonos: {
    type: Array,
    default: () => [],
  },
  modelValue: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['update:modelValue'])

const tituloId = useId()
const botonesRef = ref([])

const tieneColores = computed(() =>
  props.tonos.some((item) => Boolean(item.colorHex)),
)

const indicesDisponibles = computed(() => {
  const resultado = []
  props.tonos.forEach((item, idx) => {
    if (item.disponible) resultado.push(idx)
  })
  return resultado
})

const indiceTabbable = computed(() => {
  if (props.modelValue) {
    const idxSeleccionado = props.tonos.findIndex(
      (t) => t.tono === props.modelValue.tono && t.disponible,
    )
    if (idxSeleccionado !== -1) return idxSeleccionado
  }
  return indicesDisponibles.value[0] ?? 0
})

function estaSeleccionado(item) {
  return Boolean(props.modelValue && props.modelValue.tono === item.tono && item.disponible)
}

function seleccionar(item) {
  if (!item.disponible) return
  emit('update:modelValue', item)
}

function moverYSelccionar(indiceActual, direccion) {
  const disponibles = indicesDisponibles.value
  if (disponibles.length === 0) return

  let pos = disponibles.indexOf(indiceActual)
  let siguienteIndice
  if (direccion === 'inicio') {
    siguienteIndice = disponibles[0]
  } else if (direccion === 'fin') {
    siguienteIndice = disponibles[disponibles.length - 1]
  } else if (pos === -1) {
    siguienteIndice = direccion > 0 ? disponibles[0] : disponibles[disponibles.length - 1]
  } else {
    const siguientePos = (pos + direccion + disponibles.length) % disponibles.length
    siguienteIndice = disponibles[siguientePos]
  }

  const tonoObjetivo = props.tonos[siguienteIndice]
  if (!tonoObjetivo) return
  seleccionar(tonoObjetivo)
  botonesRef.value[siguienteIndice]?.focus()
}

function manejarTecla(evento, indice) {
  if (evento.key === 'ArrowRight' || evento.key === 'ArrowDown') {
    evento.preventDefault()
    moverYSelccionar(indice, 1)
  } else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowUp') {
    evento.preventDefault()
    moverYSelccionar(indice, -1)
  } else if (evento.key === 'Home') {
    evento.preventDefault()
    moverYSelccionar(indice, 'inicio')
  } else if (evento.key === 'End') {
    evento.preventDefault()
    moverYSelccionar(indice, 'fin')
  } else if (evento.key === ' ' || evento.key === 'Enter') {
    evento.preventDefault()
    seleccionar(props.tonos[indice])
  }
}
</script>

<template>
  <div v-if="tonos.length > 0" data-testid="selector-tonos" class="mt-4">
    <p :id="tituloId" class="mb-2 text-sm font-semibold text-ciruela">
      <span>{{ tieneColores ? 'Tonos' : 'Variantes' }}</span>
      <span v-if="modelValue" class="font-normal text-malva">
        : {{ modelValue.tono }}
      </span>
    </p>

    <div
      role="radiogroup"
      :aria-labelledby="tituloId"
      class="flex flex-wrap gap-2"
    >
      <button
        v-for="(item, idx) in tonos"
        :key="`${item.tono}-${idx}`"
        :ref="(el) => { if (el) botonesRef[idx] = el }"
        type="button"
        role="radio"
        data-testid="opcion-tono"
        :data-tono="item.tono"
        :aria-checked="estaSeleccionado(item) ? 'true' : 'false'"
        :aria-disabled="!item.disponible ? 'true' : undefined"
        :tabindex="idx === indiceTabbable ? 0 : -1"
        class="inline-flex min-h-10 items-center gap-2 rounded-chip border px-3 py-1.5 text-xs font-semibold transition-colors"
        :class="
          !item.disponible
            ? 'cursor-not-allowed border-agotado-borde bg-agotado-fondo text-agotado'
            : estaSeleccionado(item)
              ? 'cursor-pointer border-ciruela bg-ciruela text-superficie'
              : 'cursor-pointer border-malva bg-superficie text-ciruela hover:bg-lila/40'
        "
        @click="seleccionar(item)"
        @keydown="manejarTecla($event, idx)"
      >
        <span
          v-if="tieneColores"
          aria-hidden="true"
          class="inline-block h-4 w-4 shrink-0 rounded-chip border"
          :class="
            !item.disponible
              ? 'border-agotado-borde bg-agotado-borde/40'
              : item.colorHex
                ? estaSeleccionado(item)
                  ? 'border-superficie'
                  : 'border-malva/60'
                : 'border-dashed border-malva bg-superficie'
          "
          :style="
            item.disponible && item.colorHex
              ? { backgroundColor: item.colorHex }
              : undefined
          "
        />

        <span :class="!item.disponible ? 'line-through' : ''">
          {{ item.tono }}
        </span>

        <span
          v-if="!item.disponible"
          class="text-[11px] font-medium text-agotado no-underline"
        >
          Agotado
        </span>
      </button>
    </div>
  </div>
</template>
