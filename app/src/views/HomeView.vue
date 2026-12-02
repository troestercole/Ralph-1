<script setup>
import confetti from 'canvas-confetti'

function celebrate() {
  confetti({ particleCount: 120, spread: 70, origin: { y: 0.3 } })
}
</script>

<template>
  <main>
    <h1 class="title" @click="celebrate">Vue App</h1>
    <RouterLink to="/hello-agent">Go to Hello Agent</RouterLink>
  </main>
</template>

<style scoped>
.title {
  cursor: pointer;
  user-select: none;
}
</style>
