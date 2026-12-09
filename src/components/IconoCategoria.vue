<script setup>
import { computed } from 'vue'
import { normalizar } from '../utils/formato.js'

const props = defineProps({
  categoria: {
    type: String,
    default: '',
  },
  tamano: {
    type: Number,
    default: 28,
  },
})

const MAPA_ICONOS = {
  '': 'todo',
  todo: 'todo',
  skincare: 'gota',
  'primer y fijadores': 'atomizador',
  rostro: 'polvera',
  labios: 'labios',
  ojos: 'ojo',
  brochas: 'brocha',
  corporal: 'locion',
  capilar: 'peine',
  accesorios: 'bolso',
}

const claveIcono = computed(() => {
  const norm = normalizar(props.categoria)
  return MAPA_ICONOS[norm] ?? 'destello'
})
</script>

<template>
  <svg
    :width="tamano"
    :height="tamano"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    :data-icono="claveIcono"
  >
    <!-- Todo: cuadrícula -->
    <template v-if="claveIcono === 'todo'">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </template>

    <!-- Skincare: gota -->
    <template v-else-if="claveIcono === 'gota'">
      <path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" />
    </template>

    <!-- Primer y fijadores: atomizador -->
    <template v-else-if="claveIcono === 'atomizador'">
      <rect x="6" y="10" width="9" height="11" rx="2" />
      <path d="M8.5 10V7.5h4V10" />
      <path d="M9.5 7.5V5.5h3v2" />
      <path d="M12.5 6.5h2.5" />
      <path d="M17.5 5.5l2-1" />
      <path d="M18 8h2.2" />
      <path d="M17.5 10.5l2 1" />
    </template>

    <!-- Rostro: polvera -->
    <template v-else-if="claveIcono === 'polvera'">
      <circle cx="12" cy="7.5" r="4.5" />
      <path d="M10.2 6.2l1.6-1.4" />
      <ellipse cx="12" cy="17" rx="6.5" ry="3.8" />
      <ellipse cx="12" cy="17" rx="3.8" ry="1.8" />
    </template>

    <!-- Labios: labios -->
    <template v-else-if="claveIcono === 'labios'">
      <path d="M3 12c2-3 5-5 9-3 4-2 7 0 9 3-3 4-6 6-9 6s-6-2-9-6z" />
      <path d="M3 12h18" />
    </template>

    <!-- Ojos: ojo -->
    <template v-else-if="claveIcono === 'ojo'">
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </template>

    <!-- Brochas: brocha -->
    <template v-else-if="claveIcono === 'brocha'">
      <path d="M14 3l7 7-7 4-4-4z" />
      <path d="M10 10l-6 6a2 2 0 0 0 4 4l6-6" />
    </template>

    <!-- Corporal: botella de loción -->
    <template v-else-if="claveIcono === 'locion'">
      <rect x="7" y="9.5" width="10" height="11.5" rx="2.5" />
      <path d="M9.5 9.5V7h5v2.5" />
      <path d="M12 7V4.5" />
      <path d="M9.5 4.5h6l1.5 1.2" />
      <path d="M10 14.5h4" />
    </template>

    <!-- Capilar: peine -->
    <template v-else-if="claveIcono === 'peine'">
      <path d="M4 9.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5H4V9.5z" />
      <path d="M6 11v6.5" />
      <path d="M9 11v6.5" />
      <path d="M12 11v6.5" />
      <path d="M15 11v6.5" />
      <path d="M18 11v6.5" />
    </template>

    <!-- Accesorios: bolso -->
    <template v-else-if="claveIcono === 'bolso'">
      <path d="M5 9.5h14l-1.2 10.5a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3L5 9.5z" />
      <path d="M8.5 9.5V7a3.5 3.5 0 0 1 7 0v2.5" />
      <path d="M9.5 13.5h5" />
    </template>

    <!-- Genérico: destello -->
    <template v-else>
      <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z" />
      <path d="M18.5 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" />
    </template>
  </svg>
</template>
