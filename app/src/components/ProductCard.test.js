import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ProductCard from './ProductCard.vue'
import HomeView from '../views/HomeView.vue'
import { useCartStore } from '../stores/cart.js'
import { getProduct, menu, categories } from '../data/menu.js'

describe('ProductCard', () => {
  let pinia

  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const mountCard = (id = 'cheeseburger') =>
    mount(ProductCard, { props: { product: getProduct(id) }, global: { plugins: [pinia] } })

  it('shows name, description, price and an accessible add button', () => {
    const wrapper = mountCard()
    expect(wrapper.text()).toContain('Cheeseburger')
    expect(wrapper.text()).toContain('melted cheddar')
    expect(wrapper.text().replace(/\s/g, ' ')).toContain('€ 5,00')
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Add Cheeseburger to cart')
    expect(button.text()).toBe('Add to cart')
  })

  it('adds to the cart on click and shows feedback briefly', async () => {
    const wrapper = mountCard()
    const cart = useCartStore()

    await wrapper.get('button').trigger('click')
    expect(cart.quantityOf('cheeseburger')).toBe(1)
    expect(wrapper.get('button').text()).toBe('Added ✓')
    expect(wrapper.emitted('added')).toEqual([['cheeseburger']])

    await wrapper.get('button').trigger('click')
    expect(cart.quantityOf('cheeseburger')).toBe(2)
    expect(cart.lines).toHaveLength(1)

    await vi.runAllTimersAsync()
    expect(wrapper.get('button').text()).toBe('Add to cart')
  })
})

describe('HomeView', () => {
  it('renders every menu item grouped by category', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(HomeView, { global: { plugins: [pinia] } })

    const headings = wrapper.findAll('h2').map((h) => h.text())
    expect(headings).toEqual(categories)
    expect(wrapper.findAllComponents(ProductCard)).toHaveLength(menu.length)
  })
})
