<script setup>
import { ref, watch, nextTick } from 'vue'
import { RouterLink } from 'vue-router'
import CartLine from '../components/CartLine.vue'
import { useCartStore } from '../stores/cart.js'
import { formatPrice } from '../utils/formatPrice.js'

const cart = useCartStore()
const heading = ref(null)

// Removing a line (✕, − to zero, or Clear) deletes the focused button.
// Move focus to the heading so keyboard users don't get dropped on <body>.
watch(
  () => cart.items.length,
  async (count, previous) => {
    if (count >= previous) return
    await nextTick()
    const active = document.activeElement
    if (!active || active === document.body) heading.value?.focus()
  },
)
</script>

<template>
  <main class="cart-view">
    <h1 ref="heading" tabindex="-1">Your cart</h1>

    <div v-if="cart.items.length === 0" class="empty" data-test="empty-state">
      <p>Your cart is empty. Hungry? <span aria-hidden="true">🍔</span></p>
      <RouterLink to="/" class="back-link">Back to the menu</RouterLink>
    </div>

    <template v-else>
      <ul class="lines">
        <CartLine v-for="item in cart.items" :key="item.productId" :item="item" />
      </ul>

      <p class="total" aria-live="polite">
        <span>Total</span>
        <strong data-test="cart-total">{{ formatPrice(cart.total) }}</strong>
      </p>

      <div class="actions">
        <button type="button" class="clear-button" data-test="clear" @click="cart.clear()">
          Clear cart
        </button>
        <div class="checkout">
          <button type="button" class="checkout-button" disabled aria-describedby="checkout-note">
            Checkout
          </button>
          <span id="checkout-note" class="note">Coming soon</span>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
.cart-view {
  max-width: 720px;
  margin: 0 auto;
}

.cart-view h1 {
  margin: 0.5rem 0 1rem;
  font-size: clamp(1.6rem, 5vw, 2rem);
}

.empty {
  padding: 2.5rem 1.5rem;
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  text-align: center;
}

.empty p {
  margin: 0 0 1.25rem;
  font-size: 1.15rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-size);
  padding: 0.5rem 1.25rem;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  color: var(--color-on-primary);
  text-decoration: none;
  font-weight: 600;
}

.back-link:hover {
  background: var(--color-primary-hover);
}

.lines {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.total {
  display: flex;
  justify-content: flex-end;
  align-items: baseline;
  gap: 1rem;
  margin: 1.25rem 0;
  padding: 0 1rem;
  font-size: 1.3rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.checkout {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.note {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.clear-button,
.checkout-button {
  min-height: var(--tap-size);
  padding: 0.5rem 1.25rem;
  border-radius: var(--radius-pill);
  font-weight: 600;
  cursor: pointer;
}

.clear-button {
  border: 2px solid var(--color-primary);
  background: var(--color-surface);
  color: var(--color-primary);
}

.clear-button:hover {
  background: var(--color-surface-warm);
}

.checkout-button {
  border: none;
  background: var(--color-success);
  color: var(--color-on-success);
}

.checkout-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
