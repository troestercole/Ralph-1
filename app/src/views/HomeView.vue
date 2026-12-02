<script setup>
import ProductCard from '../components/ProductCard.vue'
import { menuByCategory } from '../data/menu.js'

const sections = menuByCategory()
</script>

<template>
  <main>
    <div class="hero">
      <h1>Snack Attack</h1>
      <p class="intro">Burgers, fries, pizza &amp; more. Pick your favourites and add them to your cart.</p>
    </div>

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
.hero {
  padding: clamp(1.25rem, 4vw, 2rem);
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: var(--color-on-accent);
}

.hero h1 {
  margin: 0;
  font-size: clamp(1.75rem, 5vw, 2.5rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.intro {
  margin: 0.4rem 0 0;
  font-size: 1.05rem;
}

.category {
  margin-top: 2rem;
}

.category h2 {
  display: inline-block;
  margin: 0 0 0.9rem;
  padding-bottom: 0.2rem;
  border-bottom: 3px solid var(--color-primary);
  font-size: 1.4rem;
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
