import { describe, expect, it } from 'vitest'
import { rankFill, rankLabel } from './rankDisplay'

describe('rank display helpers', () => {
  it('prints a score to three decimals, and nothing when there is no score yet', () => {
    expect(rankLabel(0.3508771929)).toBe('0.351')
    expect(rankLabel(1)).toBe('1.000')
    expect(rankLabel(0)).toBe('0.000')
    expect(rankLabel(undefined)).toBe('')
  })

  it('shades from pale to strong as the score approaches the highest one, and never leaves that range', () => {
    expect(rankFill(0, 0.4)).toBe('hsl(215, 75%, 94%)') // the lowest possible score: palest
    expect(rankFill(0.4, 0.4)).toBe('hsl(215, 75%, 50%)') // the highest score: strongest
    expect(rankFill(0.2, 0.4)).toBe('hsl(215, 75%, 72%)') // halfway
    expect(rankFill(0.9, 0.4)).toBe('hsl(215, 75%, 50%)') // above the stated maximum is clamped
    expect(rankFill(-0.1, 0.4)).toBe('hsl(215, 75%, 94%)') // below zero is clamped
  })

  it('leaves a node without a score unshaded, and shades everything palest when no score is above zero', () => {
    expect(rankFill(undefined, 0.4)).toBeUndefined()
    expect(rankFill(0.3, 0)).toBe('hsl(215, 75%, 94%)')
  })
})
