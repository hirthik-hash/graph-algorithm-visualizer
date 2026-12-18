import { describe, expect, it } from 'vitest'
import { initialTab, nextTabIndex } from './tabs'

describe('workspace tab helpers', () => {
  it('moves to the neighbouring tab with the arrow keys, wrapping around at both ends', () => {
    expect(nextTabIndex(0, 6, 'ArrowRight')).toBe(1)
    expect(nextTabIndex(4, 6, 'ArrowRight')).toBe(5)
    expect(nextTabIndex(5, 6, 'ArrowRight')).toBe(0)
    expect(nextTabIndex(3, 6, 'ArrowLeft')).toBe(2)
    expect(nextTabIndex(0, 6, 'ArrowLeft')).toBe(5)
  })

  it('jumps to the first and last tab with Home and End, and ignores every other key and an empty tab list', () => {
    expect(nextTabIndex(3, 6, 'Home')).toBe(0)
    expect(nextTabIndex(3, 6, 'End')).toBe(5)
    for (const key of ['Enter', ' ', 'a', 'ArrowUp', 'ArrowDown', 'Tab', 'Escape']) expect(nextTabIndex(2, 6, key)).toBeNull()
    expect(nextTabIndex(0, 0, 'ArrowRight')).toBeNull()
    expect(nextTabIndex(0, 1, 'ArrowRight')).toBe(0) // a single tab stays put
  })

  it('opens the Graph tab for an empty graph, where the generator lives, and the Explain tab once there are nodes', () => {
    expect(initialTab(0)).toBe('graph')
    expect(initialTab(1)).toBe('explain')
    expect(initialTab(40)).toBe('explain')
  })
})
