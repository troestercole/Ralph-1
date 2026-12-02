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
    <RouterLink to="/cart" class="cart-link" :aria-label="cartLabel">
      <span aria-hidden="true">🛒</span> Cart
      <span v-if="cart.itemCount > 0" class="badge" data-test="cart-badge" aria-hidden="true">
        {{ cart.itemCount }}
      </span>
    </RouterLink>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1.5rem;
  background: #fff;
  border-bottom: 1px solid #e5ddd0;
}

.brand {
  font-size: 1.25rem;
  font-weight: 700;
  color: inherit;
  text-decoration: none;
}

.cart-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 44px;
  padding: 0 0.75rem;
  border-radius: 8px;
  color: inherit;
  text-decoration: none;
  font-weight: 600;
}

.cart-link:hover,
.cart-link.router-link-active {
  background: #fdf3d7;
}

.badge {
  min-width: 1.5rem;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background: #b3261e;
  color: #fff;
  font-size: 0.85rem;
  text-align: center;
}
</style>
