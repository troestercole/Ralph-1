import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import App from './App.vue'
import { routes } from './router.js'
import { useCartStore } from './stores/cart.js'
import { persistCart, STORAGE_KEY } from './stores/cartPersistence.js'

// Intl output uses non-breaking spaces; normalize them for comparisons.
const norm = (s) => s.replace(/\s/g, ' ')

const memoryStorage = () => {
  const data = {}
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v)
    },
  }
}

async function mountApp({ path = '/', storage } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const unsubscribe = storage ? persistCart(useCartStore(pinia), storage) : () => {}
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [pinia, router] } })
  return { wrapper, router, unsubscribe }
}

const badge = (wrapper) => wrapper.find('[data-test="cart-badge"]')
const addButton = (wrapper, name) => wrapper.get(`button[aria-label="Add ${name} to cart"]`)
const lineFor = (wrapper, name) => wrapper.findAll('li').find((li) => li.text().includes(name))

describe('App integration', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('HomeView "Add to cart" updates the header badge and its label', async () => {
    const { wrapper } = await mountApp()
    expect(badge(wrapper).exists()).toBe(false)
    expect(wrapper.get('a[href="/cart"]').attributes('aria-label')).toBe('Cart, empty')

    await addButton(wrapper, 'Burger').trigger('click')
    expect(badge(wrapper).text()).toBe('1')
    expect(addButton(wrapper, 'Burger').text()).toBe('Added ✓')

    await addButton(wrapper, 'Fries').trigger('click')
    await addButton(wrapper, 'Fries').trigger('click')
    await addButton(wrapper, 'Margherita').trigger('click')
    expect(badge(wrapper).text()).toBe('4')
    expect(wrapper.get('a[href="/cart"]').attributes('aria-label')).toBe('Cart, 4 items in cart')
  })

  it('walks the User Flow: add on /, adjust on /cart, totals update, clear', async () => {
    const { wrapper, router } = await mountApp()

    await addButton(wrapper, 'Burger').trigger('click')
    await addButton(wrapper, 'Fries').trigger('click')
    await addButton(wrapper, 'Fries').trigger('click')
    await addButton(wrapper, 'Margherita').trigger('click')

    await wrapper.get('a[href="/cart"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/cart')

    // Burger 4,50 + Fries 2 × 3,00 + Margherita 8,50 = 19,00
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(norm(lineFor(wrapper, 'Fries').get('[data-test="line-total"]').text())).toBe('€ 6,00')
    expect(norm(wrapper.get('[data-test="cart-total"]').text())).toBe('€ 19,00')

    await lineFor(wrapper, 'Fries').get('[data-test="decrement"]').trigger('click')
    expect(lineFor(wrapper, 'Fries').get('[data-test="quantity"]').text()).toBe('1')
    expect(norm(wrapper.get('[data-test="cart-total"]').text())).toBe('€ 16,00')
    expect(badge(wrapper).text()).toBe('3')

    await lineFor(wrapper, 'Margherita').get('[data-test="remove"]').trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(norm(wrapper.get('[data-test="cart-total"]').text())).toBe('€ 7,50')
    expect(badge(wrapper).text()).toBe('2')

    await lineFor(wrapper, 'Burger').get('[data-test="increment"]').trigger('click')
    expect(norm(wrapper.get('[data-test="cart-total"]').text())).toBe('€ 12,00')

    await wrapper.get('[data-test="clear"]').trigger('click')
    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="cart-total"]').exists()).toBe(false)
    expect(badge(wrapper).exists()).toBe(false)

    await wrapper.get('.back-link').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('direct visit to /cart with an empty cart shows the empty state', async () => {
    const { wrapper } = await mountApp({ path: '/cart' })
    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Back to the menu')
    expect(badge(wrapper).exists()).toBe(false)
  })

  it('restores the cart after a simulated reload', async () => {
    const storage = memoryStorage()
    const first = await mountApp({ storage })
    await addButton(first.wrapper, 'Burger').trigger('click')
    await addButton(first.wrapper, 'Cola').trigger('click')
    first.wrapper.unmount()
    first.unsubscribe()
    expect(JSON.parse(storage.data[STORAGE_KEY])).toHaveLength(2)

    const second = await mountApp({ path: '/cart', storage })
    expect(badge(second.wrapper).text()).toBe('2')
    expect(second.wrapper.findAll('li')).toHaveLength(2)
    // Burger 4,50 + Cola 2,20
    expect(norm(second.wrapper.get('[data-test="cart-total"]').text())).toBe('€ 6,70')
  })
})
