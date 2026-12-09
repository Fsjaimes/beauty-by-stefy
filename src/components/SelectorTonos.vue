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
  errorMensaje: {
    type: String,
    default: '',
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

function etiquetaOpcion(item) {
  if (!item.disponible) return `${item.tono}, agotado`
  if (estaSeleccionado(item)) return `${item.tono}, seleccionado`
  return item.tono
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

function enfocar() {
  const objetivo = botonesRef.value[indiceTabbable.value]
  if (objetivo) {
    objetivo.focus?.()
    objetivo.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }
}

defineExpose({ enfocar })
</script>

<template>
  <div v-if="tonos.length > 0" data-testid="selector-tonos" class="mt-4">
    <p :id="tituloId" class="mb-2.5 text-sm font-bold text-ciruela">
      <template v-if="tieneColores">
        <span v-if="modelValue">
          Tono: <strong class="font-extrabold text-ciruela">{{ modelValue.tono }}</strong>
        </span>
        <span v-else>Tonos</span>
      </template>
      <template v-else>
        <span>Variantes</span>
        <strong v-if="modelValue" class="font-extrabold text-ciruela">
          : {{ modelValue.tono }}
        </strong>
      </template>
    </p>

    <p
      v-if="errorMensaje"
      role="alert"
      data-testid="aviso-elegir-tono"
      class="mb-3 rounded-control border border-ciruela/30 bg-crema px-3.5 py-2.5 text-xs font-bold text-ciruela"
    >
      {{ errorMensaje }}
    </p>

    <div
      role="radiogroup"
      :aria-labelledby="tituloId"
      class="flex flex-wrap items-center gap-2.5"
    >
      <template v-for="(item, idx) in tonos" :key="`${item.tono}-${idx}`">
        <!-- Tono con color_hex: círculo de 44 px (opción A · Círculos de color) -->
        <button
          v-if="item.colorHex"
          :ref="(el) => { if (el) botonesRef[idx] = el }"
          type="button"
          role="radio"
          data-testid="opcion-tono"
          :data-tono="item.tono"
          :title="item.disponible ? item.tono : `${item.tono} (agotado)`"
          :aria-label="etiquetaOpcion(item)"
          :aria-checked="estaSeleccionado(item) ? 'true' : 'false'"
          :aria-disabled="!item.disponible ? 'true' : undefined"
          :tabindex="idx === indiceTabbable ? 0 : -1"
          class="relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-chip border-[3px] border-superficie transition-shadow"
          :class="
            !item.disponible
              ? 'cursor-not-allowed bg-agotado-fondo ring-1 ring-agotado-borde'
              : estaSeleccionado(item)
                ? 'cursor-pointer ring-[2.5px] ring-ciruela'
                : 'cursor-pointer ring-1 ring-malva hover:ring-2 hover:ring-ciruela'
          "
          :style="item.disponible ? { backgroundColor: item.colorHex } : undefined"
          @click="seleccionar(item)"
          @keydown="manejarTecla($event, idx)"
        >
          <svg
            v-if="!item.disponible"
            width="38"
            height="38"
            viewBox="0 0 38 38"
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 h-full w-full text-agotado"
          >
            <path d="M4 34L34 4" stroke="currentColor" stroke-width="2" />
          </svg>
          <span class="sr-only">
            {{ item.disponible ? item.tono : `${item.tono} Agotado` }}
          </span>
        </button>

        <!-- Tono sin color_hex: chip con nombre (nunca un círculo vacío) -->
        <button
          v-else
          :ref="(el) => { if (el) botonesRef[idx] = el }"
          type="button"
          role="radio"
          data-testid="opcion-tono"
          :data-tono="item.tono"
          :aria-checked="estaSeleccionado(item) ? 'true' : 'false'"
          :aria-disabled="!item.disponible ? 'true' : undefined"
          :tabindex="idx === indiceTabbable ? 0 : -1"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-chip px-3.5 py-2 text-sm font-bold transition-colors"
          :class="
            !item.disponible
              ? 'cursor-not-allowed border border-dashed border-agotado-borde bg-agotado-fondo text-agotado'
              : estaSeleccionado(item)
                ? 'cursor-pointer bg-ciruela text-superficie'
                : 'cursor-pointer border-[1.5px] border-malva bg-superficie text-ciruela hover:bg-lila/40'
          "
          @click="seleccionar(item)"
          @keydown="manejarTecla($event, idx)"
        >
          <span :class="!item.disponible ? 'line-through' : ''">
            {{ item.tono }}
          </span>
          <span
            v-if="!item.disponible"
            class="text-xs font-bold text-agotado no-underline"
          >
            Agotado
          </span>
        </button>
      </template>
    </div>
  </div>
</template>
