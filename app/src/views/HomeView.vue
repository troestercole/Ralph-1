<script setup>
import ProductCard from '../components/ProductCard.vue'
import { menuByCategory } from '../data/menu.js'

const sections = menuByCategory()
</script>

<template>
  <main>
    <h1>Snack Attack</h1>
    <p class="intro">Pick your favourites and add them to your cart.</p>

    <section
      v-for="section in sections"
      :key="section.category"
      class="category"
      :aria-labelledby="`category-${section.category}`"
    >
      <h2 :id="`category-${section.category}`">{{ section.category }}</h2>
      <div class="grid">
        <ProductCard v-for="product in section.products" :key="product.id" :product="product" />
      </div>
    </section>
  </main>
</template>

<style scoped>
.intro {
  color: #555;
}

.category {
  margin-top: 2rem;
}

.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
}

@media (min-width: 600px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 960px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
