<script setup>
import { useCartStore, MAX_QUANTITY } from '../stores/cart.js'
import { formatPrice } from '../utils/formatPrice.js'

defineProps({
  /** A cart item from `cart.items`: { productId, quantity, product, lineTotal }. */
  item: { type: Object, required: true },
})

const cart = useCartStore()
</script>

<template>
  <li class="cart-line">
    <span class="emoji" aria-hidden="true">{{ item.product.emoji }}</span>
    <div class="info">
      <span class="name">{{ item.product.name }}</span>
      <span class="unit-price">{{ formatPrice(item.product.price) }}</span>
    </div>
    <div class="quantity">
      <button
        type="button"
        class="qty-button"
        data-test="decrement"
        :aria-label="`Remove one ${item.product.name}`"
        @click="cart.decrement(item.productId)"
      >
        −
      </button>
      <span class="qty" data-test="quantity" aria-live="polite">{{ item.quantity }}</span>
      <button
        type="button"
        class="qty-button"
        data-test="increment"
        :aria-label="`Add one ${item.product.name}`"
        :disabled="item.quantity >= MAX_QUANTITY"
        @click="cart.increment(item.productId)"
      >
        +
      </button>
    </div>
    <span class="line-total" data-test="line-total">{{ formatPrice(item.lineTotal) }}</span>
    <button
      type="button"
      class="remove-button"
      data-test="remove"
      :aria-label="`Remove ${item.product.name} from cart`"
      @click="cart.remove(item.productId)"
    >
      ✕
    </button>
  </li>
</template>

<style scoped>
.cart-line {
  display: grid;
  grid-template-columns: auto 1fr auto auto auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-border);
}

.cart-line:last-child {
  border-bottom: none;
}

.emoji {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--color-surface-warm);
  font-size: 1.5rem;
}

.info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.name {
  font-weight: 600;
}

.unit-price {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.quantity {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.qty {
  min-width: 2.5ch;
  font-weight: 600;
  text-align: center;
}

.qty-button,
.remove-button {
  width: var(--tap-size);
  height: var(--tap-size);
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: 1.1rem;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s;
}

.qty-button:hover:not(:disabled) {
  background: var(--color-surface-warm);
  border-color: var(--color-accent);
}

.qty-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.remove-button {
  border-color: transparent;
  color: var(--color-muted);
}

.remove-button:hover {
  color: var(--color-primary);
  background: var(--color-surface-warm);
}

.line-total {
  font-weight: 600;
  text-align: right;
  min-width: 5.5ch;
}

@media (max-width: 480px) {
  .cart-line {
    grid-template-columns: auto 1fr auto;
    grid-template-areas:
      'emoji info remove'
      'emoji qty total';
    column-gap: 0.6rem;
    row-gap: 0.4rem;
    padding: 0.75rem;
  }
  .emoji { grid-area: emoji; }
  .info { grid-area: info; }
  .quantity { grid-area: qty; }
  .line-total { grid-area: total; }
  .remove-button { grid-area: remove; justify-self: end; }
}
</style>
