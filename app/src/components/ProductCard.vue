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
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;
  border: 1px solid #e5ddd0;
  border-radius: 12px;
  background: #fff;
}

.emoji {
  font-size: 2rem;
}

.name {
  margin: 0;
  font-size: 1.1rem;
}

.description {
  margin: 0;
  flex: 1;
  color: #555;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.price {
  font-weight: 600;
}

.add-button {
  min-height: 44px;
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 8px;
  background: #b3261e;
  color: #fff;
  font: inherit;
  cursor: pointer;
}

.add-button.added {
  background: #2e7d32;
}
</style>
