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
  padding: 0.75rem 0;
  border-bottom: 1px solid #e5ddd0;
}

.emoji {
  font-size: 1.75rem;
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
  color: #555;
  font-size: 0.9rem;
}

.quantity {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.qty {
  min-width: 2ch;
  text-align: center;
}

.qty-button,
.remove-button {
  width: 44px;
  height: 44px;
  border: 1px solid #e5ddd0;
  border-radius: 8px;
  background: #fff;
  font: inherit;
  font-size: 1.1rem;
  cursor: pointer;
}

.qty-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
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
    row-gap: 0.4rem;
  }
  .emoji { grid-area: emoji; }
  .info { grid-area: info; }
  .quantity { grid-area: qty; }
  .line-total { grid-area: total; }
  .remove-button { grid-area: remove; justify-self: end; }
}
</style>
