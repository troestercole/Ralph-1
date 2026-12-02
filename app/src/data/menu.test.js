import { describe, it, expect } from 'vitest'
import { menu, categories, getProduct, menuByCategory } from './menu.js'

describe('menu data', () => {
  it('has at least 8 products across 3+ categories', () => {
    expect(menu.length).toBeGreaterThanOrEqual(8)
    expect(new Set(menu.map((p) => p.category)).size).toBeGreaterThanOrEqual(3)
  })

  it('every product has the required shape', () => {
    for (const p of menu) {
      expect(p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(p.name).toEqual(expect.any(String))
      expect(p.name.length).toBeGreaterThan(0)
      expect(p.description).toEqual(expect.any(String))
      expect(p.emoji).toEqual(expect.any(String))
      expect(Number.isInteger(p.price)).toBe(true)
      expect(p.price).toBeGreaterThan(0)
      expect(categories).toContain(p.category)
    }
  })

  it('has unique ids', () => {
    expect(new Set(menu.map((p) => p.id)).size).toBe(menu.length)
  })

  it('looks up products by id', () => {
    expect(getProduct('cheeseburger').name).toBe('Cheeseburger')
    expect(getProduct('nope')).toBeUndefined()
  })

  it('groups products by category in category order, with no empty groups', () => {
    const groups = menuByCategory()
    expect(groups.map((g) => g.category)).toEqual(categories)
    expect(groups.every((g) => g.products.length > 0)).toBe(true)
    expect(groups.flatMap((g) => g.products)).toHaveLength(menu.length)
  })
})
