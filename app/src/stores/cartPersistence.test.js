import { describe, it, expect, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore, MAX_QUANTITY } from './cart.js'
import { STORAGE_KEY, parseStoredCart, loadCart, saveCart, persistCart } from './cartPersistence.js'

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value)
    },
  }
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError')
  },
  setItem() {
    throw new Error('QuotaExceededError')
  },
}

describe('parseStoredCart', () => {
  it('accepts valid lines', () => {
    const raw = JSON.stringify([
      { productId: 'burger', quantity: 1 },
      { productId: 'fries', quantity: 2 },
    ])
    expect(parseStoredCart(raw)).toEqual([
      { productId: 'burger', quantity: 1 },
      { productId: 'fries', quantity: 2 },
    ])
  })

  it('returns [] for missing, invalid JSON or wrong shape', () => {
    expect(parseStoredCart(null)).toEqual([])
    expect(parseStoredCart('{not json')).toEqual([])
    expect(parseStoredCart('{"productId":"burger"}')).toEqual([])
    expect(parseStoredCart('"burger"')).toEqual([])
    expect(parseStoredCart('null')).toEqual([])
  })

  it('drops unknown ids, bad quantities, malformed entries and duplicates', () => {
    const raw = JSON.stringify([
      { productId: 'unicorn-burger', quantity: 1 },
      { productId: 'burger', quantity: 0 },
      { productId: 'fries', quantity: -2 },
      { productId: 'cola', quantity: 1.5 },
      { productId: 'water', quantity: '2' },
      null,
      'pizza',
      { productId: 42, quantity: 1 },
      { productId: 'margherita', quantity: 2 },
      { productId: 'margherita', quantity: 5 },
    ])
    expect(parseStoredCart(raw)).toEqual([{ productId: 'margherita', quantity: 2 }])
  })

  it('clamps quantities to MAX_QUANTITY', () => {
    const raw = JSON.stringify([{ productId: 'burger', quantity: 5000 }])
    expect(parseStoredCart(raw)).toEqual([{ productId: 'burger', quantity: MAX_QUANTITY }])
  })
})

describe('loadCart / saveCart', () => {
  it('round-trips lines through storage under the snackbar-cart key', () => {
    const storage = memoryStorage()
    saveCart([{ productId: 'burger', quantity: 3 }], storage)
    expect(JSON.parse(storage.data[STORAGE_KEY])).toEqual([{ productId: 'burger', quantity: 3 }])
    expect(loadCart(storage)).toEqual([{ productId: 'burger', quantity: 3 }])
  })

  it('never throws when storage is unavailable', () => {
    expect(loadCart(throwingStorage)).toEqual([])
    expect(() => saveCart([{ productId: 'burger', quantity: 1 }], throwingStorage)).not.toThrow()
    expect(loadCart(null)).toEqual([])
    expect(() => saveCart([], null)).not.toThrow()
  })

  it('uses window.localStorage by default', () => {
    localStorage.removeItem(STORAGE_KEY)
    saveCart([{ productId: 'cola', quantity: 2 }])
    expect(loadCart()).toEqual([{ productId: 'cola', quantity: 2 }])
    localStorage.removeItem(STORAGE_KEY)
  })
})

describe('persistCart', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('hydrates the store from storage', () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: JSON.stringify([
        { productId: 'burger', quantity: 1 },
        { productId: 'gone-from-menu', quantity: 3 },
      ]),
    })
    const cart = useCartStore()
    persistCart(cart, storage)
    expect(cart.lines).toEqual([{ productId: 'burger', quantity: 1 }])
    expect(cart.itemCount).toBe(1)
  })

  it('starts empty on corrupt data', () => {
    const storage = memoryStorage({ [STORAGE_KEY]: '][' })
    const cart = useCartStore()
    persistCart(cart, storage)
    expect(cart.lines).toEqual([])
  })

  it('saves on every change, including nested quantity changes and clear', () => {
    const storage = memoryStorage()
    const cart = useCartStore()
    persistCart(cart, storage)
    const stored = () => JSON.parse(storage.data[STORAGE_KEY])

    cart.add('fries')
    expect(stored()).toEqual([{ productId: 'fries', quantity: 1 }])
    cart.increment('fries')
    expect(stored()).toEqual([{ productId: 'fries', quantity: 2 }])
    cart.add('burger')
    cart.remove('fries')
    expect(stored()).toEqual([{ productId: 'burger', quantity: 1 }])
    cart.clear()
    expect(stored()).toEqual([])
  })

  it('restores the cart in a fresh store (simulated reload)', () => {
    const storage = memoryStorage()
    const first = useCartStore()
    persistCart(first, storage)
    first.add('burger')
    first.add('fries')
    first.add('fries')

    setActivePinia(createPinia())
    const reloaded = useCartStore()
    persistCart(reloaded, storage)
    expect(reloaded.lines).toEqual([
      { productId: 'burger', quantity: 1 },
      { productId: 'fries', quantity: 2 },
    ])
  })

  it('keeps working in memory when storage throws', () => {
    const cart = useCartStore()
    persistCart(cart, throwingStorage)
    cart.add('burger')
    cart.add('burger')
    expect(cart.itemCount).toBe(2)
  })

  it('returns an unsubscribe function', () => {
    const storage = memoryStorage()
    const cart = useCartStore()
    const stop = persistCart(cart, storage)
    stop()
    cart.add('burger')
    expect(storage.data[STORAGE_KEY]).toBeUndefined()
  })
})
