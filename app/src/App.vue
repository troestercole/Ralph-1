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
:root {
  /* Palette: ketchup red + mustard yellow on off-white. */
  --color-bg: #fffaf0;
  --color-surface: #ffffff;
  --color-surface-warm: #fdf3d7;
  --color-ink: #2b2118;
  --color-muted: #6b5d50;
  --color-border: #eadfcd;
  --color-primary: #b3261e;
  --color-primary-hover: #8f1e18;
  --color-on-primary: #ffffff;
  --color-accent: #f4b400;
  --color-on-accent: #2b2118;
  --color-success: #2e7d32;
  --color-on-success: #ffffff;

  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-pill: 999px;
  --shadow-card: 0 1px 2px rgb(43 33 24 / 6%), 0 4px 12px rgb(43 33 24 / 6%);
  --shadow-card-hover: 0 2px 4px rgb(43 33 24 / 8%), 0 8px 20px rgb(43 33 24 / 10%);
  --tap-size: 44px;
  --page-max: 1100px;
  --page-pad: clamp(1rem, 4vw, 1.5rem);

  color-scheme: light;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.5;
  color: var(--color-ink);
  background: var(--color-bg);
}

h1,
h2,
h3 {
  line-height: 1.2;
}

button {
  font: inherit;
}

.page {
  max-width: var(--page-max);
  margin: 0 auto;
  padding: var(--page-pad);
}
</style>
