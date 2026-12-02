import { describe, it, expect, beforeEach } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { routes, titleFor, syncDocumentTitle, SHOP_NAME } from './router.js'

describe('page titles', () => {
  it('builds a title from route meta', () => {
    expect(titleFor({ meta: { title: 'Your cart' } })).toBe(`Your cart · ${SHOP_NAME}`)
    expect(titleFor({ meta: {} })).toBe(SHOP_NAME)
    expect(titleFor(undefined)).toBe(SHOP_NAME)
  })

  describe('syncDocumentTitle', () => {
    let router

    beforeEach(() => {
      document.title = ''
      router = syncDocumentTitle(createRouter({ history: createMemoryHistory(), routes }))
    })

    it('sets the title for / and /cart', async () => {
      await router.push('/')
      expect(document.title).toBe('Menu · Snack Attack')
      await router.push('/cart')
      expect(document.title).toBe('Your cart · Snack Attack')
    })

    it('uses the menu title after an unknown path redirects to /', async () => {
      await router.push('/nope')
      expect(router.currentRoute.value.path).toBe('/')
      expect(document.title).toBe('Menu · Snack Attack')
    })
  })
})
