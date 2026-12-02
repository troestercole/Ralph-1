import { getProduct } from '../data/menu.js'
import { MAX_QUANTITY } from './cart.js'

/** localStorage key the cart is saved under. */
export const STORAGE_KEY = 'snackbar-cart'

/** Returns window.localStorage, or null when it is unavailable (e.g. blocked in private mode). */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/**
 * Turns a raw stored string into valid cart lines.
 * Invalid JSON or a wrong shape yields []; lines with unknown product ids,
 * non-integer or non-positive quantities, or duplicate ids are dropped;
 * quantities above MAX_QUANTITY are clamped.
 */
export function parseStoredCart(raw) {
  if (typeof raw !== 'string') return []
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(data)) return []

  const seen = new Set()
  const lines = []
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') continue
    const { productId, quantity } = entry
    if (typeof productId !== 'string' || !getProduct(productId) || seen.has(productId)) continue
    if (!Number.isInteger(quantity) || quantity <= 0) continue
    seen.add(productId)
    lines.push({ productId, quantity: Math.min(quantity, MAX_QUANTITY) })
  }
  return lines
}

/** Reads and validates the stored cart; never throws. */
export function loadCart(storage = defaultStorage()) {
  if (!storage) return []
  try {
    return parseStoredCart(storage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

/** Writes the cart lines; failures (quota, disabled storage) are ignored. */
export function saveCart(lines, storage = defaultStorage()) {
  if (!storage) return
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify(lines.map(({ productId, quantity }) => ({ productId, quantity }))),
    )
  } catch {
    // Storage full or unavailable: the cart keeps working in memory.
  }
}

/**
 * Hydrates the cart store from storage and saves it on every change.
 * Returns a function that stops syncing.
 */
export function persistCart(cart, storage = defaultStorage()) {
  cart.lines = loadCart(storage)
  return cart.$subscribe((_mutation, state) => saveCart(state.lines, storage), {
    detached: true,
    flush: 'sync',
  })
}
