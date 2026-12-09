<script setup>
</script>

<template>
  <div
    aria-hidden="true"
    data-testid="producto-esqueleto"
    class="flex flex-col overflow-hidden rounded-tarjeta border border-malva/25 bg-superficie"
  >
    <div class="aspect-square w-full bg-lila/45 motion-safe:animate-pulse" />
    <div class="flex flex-1 flex-col gap-2 p-3 sm:p-3.5">
      <div class="h-3 w-1/3 rounded-control bg-lila/55 motion-safe:animate-pulse" />
      <div class="h-4 w-5/6 rounded-control bg-lila/65 motion-safe:animate-pulse" />
      <div class="h-4 w-2/3 rounded-control bg-lila/50 motion-safe:animate-pulse" />
      <div class="mt-2 h-5 w-1/2 rounded-control bg-lila/70 motion-safe:animate-pulse" />
    </div>
  </div>
</template>
