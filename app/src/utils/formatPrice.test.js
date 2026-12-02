import { describe, it, expect } from 'vitest'
import { formatPrice } from './formatPrice.js'

// Intl uses (narrow) non-breaking spaces; normalize them for readable assertions.
const fmt = (cents) => formatPrice(cents).replace(/[  ]/g, ' ')

describe('formatPrice', () => {
  it('formats cents as euros in nl-BE style', () => {
    expect(fmt(450)).toBe('€ 4,50')
    expect(fmt(1050)).toBe('€ 10,50')
  })

  it('handles zero and single-digit cents', () => {
    expect(fmt(0)).toBe('€ 0,00')
    expect(fmt(5)).toBe('€ 0,05')
  })

  it('uses a thousands separator', () => {
    expect(fmt(123456)).toBe('€ 1.234,56')
  })
})
