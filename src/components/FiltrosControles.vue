<script setup>
import { computed, ref, watch } from 'vue'
import { formatearPrecio, normalizar, parsearPrecio } from '../utils/formato.js'

const MAX_MARCAS_VISIBLES = 8

const props = defineProps({
  prefijoId: {
    type: String,
    default: 'filtros',
  },
  marcasSeleccionadas: {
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
})

const emit = defineEmits([
  'update:marcasSeleccionadas',
  'update:precioMin',
  'update:precioMax',
  'update:orden',
])

const busquedaMarca = ref('')
const mostrarTodasMarcas = ref(false)

const textoMin = ref(props.precioMin !== null ? formatearPrecio(props.precioMin) : '')
const textoMax = ref(props.precioMax !== null ? formatearPrecio(props.precioMax) : '')
const enfocadoMin = ref(false)
const enfocadoMax = ref(false)

watch(
  () => props.precioMin,
  (nuevo) => {
    if (enfocadoMin.value) return
    textoMin.value = nuevo !== null ? formatearPrecio(nuevo) : ''
  },
)

watch(
  () => props.precioMax,
  (nuevo) => {
    if (enfocadoMax.value) return
    textoMax.value = nuevo !== null ? formatearPrecio(nuevo) : ''
  },
)

const placeholderMin = computed(() =>
  props.rangoPrecios?.min !== null && props.rangoPrecios?.min !== undefined
    ? formatearPrecio(props.rangoPrecios.min)
    : 'Mínimo',
)

const placeholderMax = computed(() =>
  props.rangoPrecios?.max !== null && props.rangoPrecios?.max !== undefined
    ? formatearPrecio(props.rangoPrecios.max)
    : 'Máximo',
)

const marcasFiltradas = computed(() => {
  const termino = normalizar(busquedaMarca.value)
  if (!termino) return props.marcasDisponibles
  return props.marcasDisponibles.filter((m) =>
    normalizar(m.etiqueta).includes(termino),
  )
})

const marcasVisibles = computed(() => {
  if (mostrarTodasMarcas.value || busquedaMarca.value.trim()) {
    return marcasFiltradas.value
  }
  return marcasFiltradas.value.slice(0, MAX_MARCAS_VISIBLES)
})

const hayMasMarcas = computed(
  () =>
    !busquedaMarca.value.trim() &&
    marcasFiltradas.value.length > MAX_MARCAS_VISIBLES,
)

function alternarMarca(valor) {
  const conjunto = new Set(props.marcasSeleccionadas)
  if (conjunto.has(valor)) {
    conjunto.delete(valor)
  } else {
    conjunto.add(valor)
  }
  emit('update:marcasSeleccionadas', Array.from(conjunto))
}

function alEnfocarMin() {
  enfocadoMin.value = true
  textoMin.value = props.precioMin !== null ? String(props.precioMin) : ''
}

function alSalirMin() {
  enfocadoMin.value = false
  const numero = parsearPrecio(textoMin.value)
  emit('update:precioMin', numero)
  textoMin.value = numero !== null ? formatearPrecio(numero) : ''
}

function alEnfocarMax() {
  enfocadoMax.value = true
  textoMax.value = props.precioMax !== null ? String(props.precioMax) : ''
}

function alSalirMax() {
  enfocadoMax.value = false
  const numero = parsearPrecio(textoMax.value)
  emit('update:precioMax', numero)
  textoMax.value = numero !== null ? formatearPrecio(numero) : ''
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- Orden -->
    <div>
      <label
        :for="`${prefijoId}-orden`"
        class="mb-1.5 block text-sm font-bold text-ciruela"
      >
        Ordenar por
      </label>
      <select
        :id="`${prefijoId}-orden`"
        :value="orden"
        data-testid="select-orden"
        class="min-h-11 w-full cursor-pointer rounded-control border-[1.5px] border-malva/60 bg-superficie px-3.5 py-2 text-[15px] font-semibold text-ciruela"
        @change="emit('update:orden', $event.target.value)"
      >
        <option value="destacados">Destacados</option>
        <option value="precio-asc">Precio: menor a mayor</option>
        <option value="precio-desc">Precio: mayor a menor</option>
        <option value="nombre">Nombre: A–Z</option>
      </select>
    </div>

    <!-- Rango de precio -->
    <fieldset>
      <legend class="mb-1.5 text-sm font-bold text-ciruela">
        Precio (COP)
      </legend>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label
            :for="`${prefijoId}-precio-min`"
            class="mb-1 block text-xs font-extrabold tracking-[0.06em] text-malva uppercase"
          >
            Mínimo
          </label>
          <input
            :id="`${prefijoId}-precio-min`"
            v-model="textoMin"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="placeholderMin"
            data-testid="input-precio-min"
            class="min-h-11 w-full rounded-control border-[1.5px] border-malva/60 bg-superficie px-3 py-2 text-[15px] font-semibold text-ciruela placeholder:text-malva"
            @focus="alEnfocarMin"
            @blur="alSalirMin"
            @keydown.enter.prevent="$event.target.blur()"
          />
        </div>
        <div>
          <label
            :for="`${prefijoId}-precio-max`"
            class="mb-1 block text-xs font-extrabold tracking-[0.06em] text-malva uppercase"
          >
            Máximo
          </label>
          <input
            :id="`${prefijoId}-precio-max`"
            v-model="textoMax"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :placeholder="placeholderMax"
            data-testid="input-precio-max"
            class="min-h-11 w-full rounded-control border-[1.5px] border-malva/60 bg-superficie px-3 py-2 text-[15px] font-semibold text-ciruela placeholder:text-malva"
            @focus="alEnfocarMax"
            @blur="alSalirMax"
            @keydown.enter.prevent="$event.target.blur()"
          />
        </div>
      </div>
    </fieldset>

    <!-- Marcas -->
    <fieldset v-if="marcasDisponibles.length > 0">
      <legend class="mb-1.5 text-sm font-bold text-ciruela">
        Marca
      </legend>

      <div class="mb-2">
        <label :for="`${prefijoId}-buscar-marca`" class="sr-only">
          Buscar marca
        </label>
        <input
          :id="`${prefijoId}-buscar-marca`"
          v-model="busquedaMarca"
          type="search"
          placeholder="Buscar marca…"
          data-testid="input-buscar-marca"
          class="min-h-11 w-full rounded-chip border-[1.5px] border-malva/60 bg-superficie px-3.5 py-2 text-[15px] font-semibold text-ciruela placeholder:text-malva"
        />
      </div>

      <p
        v-if="marcasFiltradas.length === 0"
        class="py-1 text-xs font-semibold text-malva"
      >
        Sin marcas que coincidan.
      </p>

      <ul v-else class="flex flex-col gap-0.5">
        <li v-for="marca in marcasVisibles" :key="marca.valor">
          <label
            class="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-control px-2 py-1.5 text-[15px] font-semibold text-ciruela transition-colors hover:bg-lila/40"
          >
            <span class="flex min-w-0 items-center gap-2.5">
              <input
                type="checkbox"
                :checked="marcasSeleccionadas.includes(marca.valor)"
                :value="marca.valor"
                data-testid="checkbox-marca"
                class="h-4 w-4 shrink-0 cursor-pointer accent-ciruela"
                @change="alternarMarca(marca.valor)"
              />
              <span class="truncate">{{ marca.etiqueta }}</span>
            </span>
            <span class="shrink-0 text-xs font-extrabold text-malva">
              {{ marca.cantidad }}
            </span>
          </label>
        </li>
      </ul>

      <button
        v-if="hayMasMarcas"
        type="button"
        data-testid="boton-ver-todas-marcas"
        class="mt-1 inline-flex min-h-11 cursor-pointer items-center text-sm font-bold text-ciruela underline underline-offset-2 hover:text-ciruela-oscuro"
        @click="mostrarTodasMarcas = !mostrarTodasMarcas"
      >
        {{
          mostrarTodasMarcas
            ? 'Ver menos'
            : `Ver todas (${marcasFiltradas.length})`
        }}
      </button>
    </fieldset>
  </div>
</template>
