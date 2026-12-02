import { defineStore } from 'pinia'
import { getProduct } from '../data/menu.js'

/** Maximum quantity allowed per cart line. */
export const MAX_QUANTITY = 99

const findLine = (lines, productId) => lines.find((line) => line.productId === productId)

export const useCartStore = defineStore('cart', {
  state: () => ({
    /** @type {{ productId: string, quantity: number }[]} */
    lines: [],
  }),

  getters: {
    /** Lines joined with product data and a line total (cents). */
    items: (state) =>
      state.lines
        .map((line) => {
          const product = getProduct(line.productId)
          if (!product) return null
          return { ...line, product, lineTotal: product.price * line.quantity }
        })
        .filter(Boolean),

    /** Total number of units in the cart (sum of quantities). */
    itemCount: (state) => state.lines.reduce((sum, line) => sum + line.quantity, 0),

    /** Grand total in cents. */
    total() {
      return this.items.reduce((sum, item) => sum + item.lineTotal, 0)
    },

    /** Quantity of a product in the cart (0 if absent). */
    quantityOf: (state) => (productId) =>
      state.lines.find((line) => line.productId === productId)?.quantity ?? 0,
  },

  actions: {
    /** Add one unit; unknown product ids are ignored. */
    add(productId) {
      if (!getProduct(productId)) return
      const line = findLine(this.lines, productId)
      if (line) {
        line.quantity = Math.min(line.quantity + 1, MAX_QUANTITY)
      } else {
        this.lines.push({ productId, quantity: 1 })
      }
    },

    /** Increment an existing line, capped at MAX_QUANTITY. */
    increment(productId) {
      const line = findLine(this.lines, productId)
      if (line && line.quantity < MAX_QUANTITY) line.quantity++
    },

    /** Decrement a line; removes it when it reaches 0. */
    decrement(productId) {
      const line = findLine(this.lines, productId)
      if (!line) return
      if (line.quantity <= 1) this.remove(productId)
      else line.quantity--
    },

    remove(productId) {
      this.lines = this.lines.filter((line) => line.productId !== productId)
    },

    clear() {
      this.lines = []
    },
  },
})
