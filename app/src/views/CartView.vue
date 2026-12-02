<script setup>
import { RouterLink } from 'vue-router'
import CartLine from '../components/CartLine.vue'
import { useCartStore } from '../stores/cart.js'
import { formatPrice } from '../utils/formatPrice.js'

const cart = useCartStore()
</script>

<template>
  <main class="cart-view">
    <h1>Your cart</h1>

    <div v-if="cart.items.length === 0" class="empty" data-test="empty-state">
      <p>Your cart is empty. Hungry? 🍔</p>
      <RouterLink to="/" class="back-link">Back to the menu</RouterLink>
    </div>

    <template v-else>
      <ul class="lines">
        <CartLine v-for="item in cart.items" :key="item.productId" :item="item" />
      </ul>

      <p class="total">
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

.empty {
  padding: 2rem 0;
}

.back-link {
  display: inline-block;
  padding: 0.6rem 1rem;
  border-radius: 8px;
  background: #b3261e;
  color: #fff;
  text-decoration: none;
  font-weight: 600;
}

.lines {
  list-style: none;
  margin: 0;
  padding: 0;
}

.total {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  font-size: 1.25rem;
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
  color: #555;
  font-size: 0.9rem;
}

.clear-button,
.checkout-button {
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  font: inherit;
  cursor: pointer;
}

.clear-button {
  border: 1px solid #b3261e;
  background: #fff;
  color: #b3261e;
}

.checkout-button {
  border: none;
  background: #2e7d32;
  color: #fff;
}

.checkout-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
