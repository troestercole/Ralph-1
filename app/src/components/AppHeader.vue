<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useCartStore } from '../stores/cart.js'

const cart = useCartStore()

const cartLabel = computed(() => {
  const count = cart.itemCount
  if (count === 0) return 'Cart, empty'
  return `Cart, ${count} ${count === 1 ? 'item' : 'items'} in cart`
})
</script>

<template>
  <header class="app-header">
    <RouterLink to="/" class="brand">
      <span aria-hidden="true">🍟</span> Snack Attack
    </RouterLink>
    <nav aria-label="Main">
      <RouterLink to="/cart" class="cart-link" :aria-label="cartLabel">
        <span aria-hidden="true">🛒</span> Cart
        <!-- :key re-creates the badge on every count change, which replays the bump animation -->
        <span
          v-if="cart.itemCount > 0"
          :key="cart.itemCount"
          class="badge"
          data-test="cart-badge"
          aria-hidden="true"
        >
          {{ cart.itemCount }}
        </span>
      </RouterLink>
    </nav>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.5rem var(--page-pad);
  background: var(--color-surface);
  border-bottom: 4px solid var(--color-accent);
  box-shadow: var(--shadow-card);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: var(--tap-size);
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--color-primary);
  text-decoration: none;
}

.cart-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: var(--tap-size);
  padding: 0 0.9rem;
  border-radius: var(--radius-pill);
  color: var(--color-ink);
  text-decoration: none;
  font-weight: 600;
  transition: background-color 0.15s;
}

.cart-link:hover,
.cart-link.router-link-active {
  background: var(--color-surface-warm);
}

.badge {
  min-width: 1.5rem;
  padding: 0.05rem 0.45rem;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.4;
  text-align: center;
  animation: badge-bump 0.35s ease-out;
}

@keyframes badge-bump {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.35);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .badge {
    animation: none;
  }
}
</style>
