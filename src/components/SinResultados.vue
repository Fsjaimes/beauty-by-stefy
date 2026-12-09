<script setup>
defineProps({
  mensaje: {
    type: String,
    default: 'No encontramos productos con los filtros seleccionados.',
  },
  mostrarBoton: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['limpiar'])
</script>

<template>
  <section
    data-testid="sin-resultados"
    class="mx-auto my-8 max-w-md rounded-tarjeta border border-malva/40 bg-superficie px-6 py-8 text-center shadow-xs"
  >
    <p class="font-titulo text-xl font-semibold text-ciruela">
      Sin resultados
    </p>
    <p class="mt-2 text-sm text-ciruela">
      {{ mensaje }}
    </p>
    <button
      v-if="mostrarBoton"
      type="button"
      class="mt-5 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-control bg-ciruela px-5 py-2.5 text-sm font-semibold text-superficie transition-colors hover:bg-ciruela-oscuro"
      @click="emit('limpiar')"
    >
      Limpiar filtros
    </button>
  </section>
</template>
