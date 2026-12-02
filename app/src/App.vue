<script setup>
import AppHeader from './components/AppHeader.vue'
</script>

<template>
  <AppHeader />
  <div class="page">
    <RouterView />
  </div>
</template>

<style>
body {
  font-family: system-ui, sans-serif;
  margin: 0;
}

.page {
  padding: 1.5rem;
}
</style>
