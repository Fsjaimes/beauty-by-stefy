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
    class="mx-auto my-8 max-w-md rounded-[28px] bg-superficie px-6 py-8 text-center shadow-suave"
  >
    <p class="font-titulo text-[21px] font-semibold text-ciruela sm:text-[26px]">
      Sin resultados
    </p>
    <p class="mt-2 text-[15px] leading-relaxed text-ciruela sm:text-base">
      {{ mensaje }}
    </p>
    <button
      v-if="mostrarBoton"
      type="button"
      class="mt-5 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-chip bg-ciruela px-6 py-2.5 text-sm font-extrabold text-superficie shadow-suave transition-colors hover:bg-ciruela-oscuro sm:text-[15px]"
      @click="emit('limpiar')"
    >
      Limpiar filtros
    </button>
  </section>
</template>
