<script setup>
import { ref, onBeforeUnmount } from 'vue'
import { useCartStore } from '../stores/cart.js'
import { formatPrice } from '../utils/formatPrice.js'

const props = defineProps({
  product: { type: Object, required: true },
})

const emit = defineEmits(['added'])

/** How long the "Added ✓" feedback stays visible (ms). */
const FEEDBACK_MS = 1200

const cart = useCartStore()
const justAdded = ref(false)
let timer = null

function addToCart() {
  cart.add(props.product.id)
  emit('added', props.product.id)
  justAdded.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    justAdded.value = false
  }, FEEDBACK_MS)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <article class="product-card">
    <span class="emoji" aria-hidden="true">{{ product.emoji }}</span>
    <h3 class="name">{{ product.name }}</h3>
    <p class="description">{{ product.description }}</p>
    <div class="footer">
      <span class="price">{{ formatPrice(product.price) }}</span>
      <button
        type="button"
        class="add-button"
        :class="{ added: justAdded }"
        :aria-label="`Add ${product.name} to cart`"
        @click="addToCart"
      >
        {{ justAdded ? 'Added ✓' : 'Add to cart' }}
      </button>
    </div>
    <span class="visually-hidden" role="status" data-test="add-status">
      {{ justAdded ? `${product.name} added to cart` : '' }}
    </span>
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
  transition: box-shadow 0.15s, transform 0.15s;
}

.product-card:hover {
  box-shadow: var(--shadow-card-hover);
  transform: translateY(-2px);
}

.emoji {
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 50%;
  background: var(--color-surface-warm);
  font-size: 1.9rem;
}

.name {
  margin: 0.25rem 0 0;
  font-size: 1.15rem;
}

.description {
  margin: 0;
  flex: 1;
  color: var(--color-muted);
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.price {
  font-size: 1.1rem;
  font-weight: 700;
}

.add-button {
  min-height: var(--tap-size);
  min-width: 8.5rem;
  padding: 0.5rem 1rem;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
}

.add-button:hover {
  background: var(--color-primary-hover);
}

.add-button.added {
  background: var(--color-success);
  color: var(--color-on-success);
}

@media (prefers-reduced-motion: reduce) {
  .product-card,
  .product-card:hover {
    transition: none;
    transform: none;
  }
}
</style>
