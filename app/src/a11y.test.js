import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import App from './App.vue'
import ProductCard from './components/ProductCard.vue'
import { routes } from './router.js'
import { useCartStore } from './stores/cart.js'
import { getProduct } from './data/menu.js'

/** Accessible name of a button: aria-label, else its visible text. */
const accessibleName = (el) => (el.getAttribute('aria-label') || el.textContent).trim()

describe('Accessibility', () => {
  let pinia
  let router
  let wrapper

  beforeEach(async () => {
    pinia = createPinia()
    setActivePinia(pinia)
    router = createRouter({ history: createMemoryHistory(), routes })
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.useRealTimers()
  })

  const mountAppAt = async (path) => {
    router.push(path)
    await router.isReady()
    wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body })
    return wrapper
  }

  it('has a skip link that targets the focusable page content', async () => {
    const app = await mountAppAt('/')
    const skip = app.get('a.skip-link')
    expect(skip.attributes('href')).toBe('#content')
    const target = app.get('#content')
    expect(target.attributes('tabindex')).toBe('-1')
    expect(target.find('main').exists()).toBe(true)
  })

  it('gives every button on the menu and cart pages an accessible name', async () => {
    const cart = useCartStore()
    cart.add('burger')
    cart.add('fries')

    for (const path of ['/', '/cart']) {
      const app = await mountAppAt(path)
      await router.push(path)
      const buttons = app.findAll('button').map((b) => b.element)
      expect(buttons.length).toBeGreaterThan(0)
      for (const button of buttons) {
        expect(accessibleName(button), button.outerHTML).not.toBe('')
      }
      app.unmount()
      wrapper = null
    }
  })

  it('labels the − / + / remove buttons with the product name', async () => {
    useCartStore().add('fries')
    const app = await mountAppAt('/cart')
    expect(app.get('[data-test="decrement"]').attributes('aria-label')).toBe('Remove one Fries')
    expect(app.get('[data-test="increment"]').attributes('aria-label')).toBe('Add one Fries')
    expect(app.get('[data-test="remove"]').attributes('aria-label')).toBe('Remove Fries from cart')
  })

  it('moves focus to the cart heading when the focused line is removed', async () => {
    const cart = useCartStore()
    cart.add('burger')
    cart.add('fries')
    const app = await mountAppAt('/cart')

    const remove = app.findAll('[data-test="remove"]')[0]
    remove.element.focus()
    await remove.trigger('click')
    await vi.waitFor(() => expect(document.activeElement).toBe(app.get('h1').element))

    const clear = app.get('[data-test="clear"]')
    clear.element.focus()
    await clear.trigger('click')
    await vi.waitFor(() => expect(document.activeElement).toBe(app.get('h1').element))
    expect(app.find('[data-test="empty-state"]').exists()).toBe(true)
  })

  it('does not steal focus when a line drops out while focus is elsewhere', async () => {
    const cart = useCartStore()
    cart.add('burger')
    cart.add('fries')
    const app = await mountAppAt('/cart')

    const clear = app.get('[data-test="clear"]')
    clear.element.focus()
    cart.remove('burger')
    await app.vm.$nextTick()
    await app.vm.$nextTick()
    expect(document.activeElement).toBe(clear.element)
  })
})

describe('ProductCard announcements', () => {
  it('announces "<name> added to cart" in a status region, then clears it', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const card = mount(ProductCard, {
      props: { product: getProduct('burger') },
      global: { plugins: [pinia] },
    })
    const status = () => card.get('[data-test="add-status"]')

    expect(status().attributes('role')).toBe('status')
    expect(status().text()).toBe('')

    await card.get('button').trigger('click')
    expect(status().text()).toBe('Burger added to cart')

    await vi.runAllTimersAsync()
    expect(status().text()).toBe('')
    vi.useRealTimers()
  })
})
