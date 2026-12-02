const formatter = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' })

/** Format an integer amount of cents as a price string, e.g. 450 → "€ 4,50". */
export function formatPrice(cents) {
  return formatter.format(cents / 100)
}
