import { describe, it, expect } from 'vitest'
import { createPinia, setActivePinia, defineStore } from 'pinia'

describe('test setup', () => {
  it('runs in a jsdom environment', () => {
    expect(typeof document).toBe('object')
  })

  it('can create and use a Pinia store', () => {
    setActivePinia(createPinia())
    const useCounter = defineStore('counter', { state: () => ({ n: 1 }) })
    expect(useCounter().n).toBe(1)
  })
})
