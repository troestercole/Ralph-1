import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import CartView from './CartView.vue'
import AppHeader from '../components/AppHeader.vue'
import { routes } from '../router.js'
import { useCartStore, MAX_QUANTITY } from '../stores/cart.js'

const text = (wrapper) => wrapper.text().replace(/\s/g, ' ')

describe('CartView + AppHeader', () => {
  let pinia
  let router

  beforeEach(async () => {
    pinia = createPinia()
    setActivePinia(pinia)
    router = createRouter({ history: createMemoryHistory(), routes })
    router.push('/cart')
    await router.isReady()
  })

  const mountWith = (component) => mount(component, { global: { plugins: [pinia, router] } })

  it('shows the empty state with a link back to the menu', () => {
    const wrapper = mountWith(CartView)
    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Back to the menu')
    expect(wrapper.find('[data-test="cart-total"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="clear"]').exists()).toBe(false)
  })

  it('lists lines with totals and updates on − / + / remove / clear', async () => {
    const cart = useCartStore()
    cart.add('burger')
    cart.add('fries')
    cart.add('fries')
    const wrapper = mountWith(CartView)
    const header = mountWith(AppHeader)

    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(header.get('[data-test="cart-badge"]').text()).toBe('3')
    const totalBefore = cart.total

    const friesLine = wrapper.findAll('li')[1]
    await friesLine.get('[data-test="decrement"]').trigger('click')
    expect(cart.quantityOf('fries')).toBe(1)
    expect(header.get('[data-test="cart-badge"]').text()).toBe('2')
    expect(cart.total).toBeLessThan(totalBefore)

    await friesLine.get('[data-test="increment"]').trigger('click')
    expect(cart.quantityOf('fries')).toBe(2)

    await wrapper.findAll('li')[0].get('[data-test="remove"]').trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(1)

    await wrapper.get('[data-test="clear"]').trigger('click')
    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(true)
    expect(header.find('[data-test="cart-badge"]').exists()).toBe(false)
  })

  it('shows the grand total and a disabled checkout button', () => {
    const cart = useCartStore()
    cart.add('burger')
    const wrapper = mountWith(CartView)
    expect(text(wrapper)).toContain('Total')
    expect(wrapper.get('[data-test="cart-total"]').text()).toBe(
      wrapper.get('[data-test="line-total"]').text(),
    )
    const checkout = wrapper.findAll('button').find((b) => b.text() === 'Checkout')
    expect(checkout.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Coming soon')
  })

  it('disables + at the quantity cap', () => {
    const cart = useCartStore()
    for (let i = 0; i < MAX_QUANTITY; i++) cart.add('burger')
    const wrapper = mountWith(CartView)
    expect(wrapper.get('[data-test="increment"]').attributes('disabled')).toBeDefined()
  })

  it('header badge has an accessible label', () => {
    const cart = useCartStore()
    cart.add('burger')
    const header = mountWith(AppHeader)
    expect(header.get('a[href="/cart"]').attributes('aria-label')).toBe('Cart, 1 item in cart')
  })

  it('redirects unknown paths to /', async () => {
    await router.push('/does-not-exist')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })
})
