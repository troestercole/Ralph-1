import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore, MAX_QUANTITY } from './cart.js'

describe('cart store', () => {
  let cart

  beforeEach(() => {
    setActivePinia(createPinia())
    cart = useCartStore()
  })

  it('starts empty', () => {
    expect(cart.lines).toEqual([])
    expect(cart.items).toEqual([])
    expect(cart.itemCount).toBe(0)
    expect(cart.total).toBe(0)
  })

  it('add creates a line with quantity 1', () => {
    cart.add('burger')
    expect(cart.lines).toEqual([{ productId: 'burger', quantity: 1 }])
  })

  it('adding the same product again increments instead of duplicating', () => {
    cart.add('fries')
    cart.add('fries')
    expect(cart.lines).toEqual([{ productId: 'fries', quantity: 2 }])
  })

  it('ignores unknown product ids', () => {
    cart.add('sushi')
    expect(cart.lines).toEqual([])
  })

  it('increment and decrement change the quantity', () => {
    cart.add('cola')
    cart.increment('cola')
    cart.increment('cola')
    expect(cart.quantityOf('cola')).toBe(3)
    cart.decrement('cola')
    expect(cart.quantityOf('cola')).toBe(2)
  })

  it('increment/decrement on a product not in the cart does nothing', () => {
    cart.increment('cola')
    cart.decrement('cola')
    expect(cart.lines).toEqual([])
  })

  it('decrement to zero removes the line', () => {
    cart.add('water')
    cart.decrement('water')
    expect(cart.lines).toEqual([])
    expect(cart.quantityOf('water')).toBe(0)
  })

  it('remove deletes only that line', () => {
    cart.add('burger')
    cart.add('margherita')
    cart.remove('burger')
    expect(cart.lines).toEqual([{ productId: 'margherita', quantity: 1 }])
  })

  it('clear empties the cart', () => {
    cart.add('burger')
    cart.add('fries')
    cart.clear()
    expect(cart.lines).toEqual([])
    expect(cart.itemCount).toBe(0)
  })

  it('caps quantity at MAX_QUANTITY via add and increment', () => {
    cart.add('fries')
    for (let i = 0; i < 150; i++) cart.increment('fries')
    expect(cart.quantityOf('fries')).toBe(MAX_QUANTITY)
    cart.add('fries')
    expect(cart.quantityOf('fries')).toBe(MAX_QUANTITY)
    expect(MAX_QUANTITY).toBe(99)
  })

  it('items joins product data and computes line totals', () => {
    cart.add('fries')
    cart.add('fries')
    const [item] = cart.items
    expect(item.productId).toBe('fries')
    expect(item.quantity).toBe(2)
    expect(item.product.name).toBe('Fries')
    expect(item.lineTotal).toBe(600)
  })

  it('itemCount sums quantities and total sums line totals in cents', () => {
    // User flow: Burger x1, Fries x2, Pizza (Margherita) x1
    cart.add('burger')
    cart.add('fries')
    cart.add('fries')
    cart.add('margherita')
    expect(cart.itemCount).toBe(4)
    expect(cart.total).toBe(450 + 2 * 300 + 850)
  })
})
