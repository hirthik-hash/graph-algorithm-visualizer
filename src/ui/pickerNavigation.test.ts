import { describe, expect, it } from 'vitest'
import { CLOSED_PICKER, afterTyping, firstEnabledIndex, handlePickerKey, moveHighlight } from './pickerNavigation'
import type { PickerState } from './pickerNavigation'

describe('firstEnabledIndex', () => {
  it('gives the first enabled row, or -1 when there is none', () => {
    expect(firstEnabledIndex([false, true, true])).toBe(1)
    expect(firstEnabledIndex([true])).toBe(0)
    expect(firstEnabledIndex([false, false])).toBe(-1)
    expect(firstEnabledIndex([])).toBe(-1)
  })
})

describe('moveHighlight', () => {
  it('moves down to the next enabled row, skipping disabled ones, and wraps round', () => {
    const enabled = [true, false, true]
    expect(moveHighlight(enabled, 0, 'next')).toBe(2)
    expect(moveHighlight(enabled, 2, 'next')).toBe(0)
  })

  it('moves up to the previous enabled row, skipping disabled ones, and wraps round', () => {
    const enabled = [true, false, true]
    expect(moveHighlight(enabled, 2, 'prev')).toBe(0)
    expect(moveHighlight(enabled, 0, 'prev')).toBe(2)
  })

  it('goes to the first enabled row downwards and the last upwards when nothing is highlighted', () => {
    const enabled = [false, true, true, false]
    expect(moveHighlight(enabled, -1, 'next')).toBe(1)
    expect(moveHighlight(enabled, -1, 'prev')).toBe(2)
    // An index that is no longer in the list counts as nothing highlighted.
    expect(moveHighlight(enabled, 7, 'next')).toBe(1)
    expect(moveHighlight(enabled, 7, 'prev')).toBe(2)
    const all = [true, true, true, true]
    expect(moveHighlight(all, -1, 'prev')).toBe(3)
    expect(moveHighlight(all, 5, 'next')).toBe(0)
    expect(moveHighlight(all, 5, 'prev')).toBe(3)
  })

  it('gives -1 when no row is enabled and stays put when only one is', () => {
    expect(moveHighlight([false, false], 0, 'next')).toBe(-1)
    expect(moveHighlight([], -1, 'prev')).toBe(-1)
    expect(moveHighlight([false, true, false], 1, 'next')).toBe(1)
    expect(moveHighlight([false, true, false], 1, 'prev')).toBe(1)
  })
})

describe('afterTyping', () => {
  it('opens the list, keeps the text and highlights the first enabled match', () => {
    expect(afterTyping('din', [false, true, true])).toEqual({ query: 'din', open: true, highlighted: 1 })
    expect(afterTyping('din', [false, false])).toEqual({ query: 'din', open: true, highlighted: -1 })
    expect(afterTyping('zzz', [])).toEqual({ query: 'zzz', open: true, highlighted: -1 })
  })
})

describe('handlePickerKey', () => {
  const open = (highlighted: number): PickerState => ({ query: 'x', open: true, highlighted })

  it('opens a closed list on an arrow key and highlights the first (down) or last (up) enabled row', () => {
    const enabled = [false, true, true]
    expect(handlePickerKey(CLOSED_PICKER, 'ArrowDown', enabled)).toEqual({
      state: { query: '', open: true, highlighted: 1 },
      choose: null,
      handled: true,
    })
    expect(handlePickerKey(CLOSED_PICKER, 'ArrowUp', enabled).state).toEqual({ query: '', open: true, highlighted: 2 })
  })

  it('moves the highlight with the arrow keys when the list is open, keeping the text', () => {
    const enabled = [true, false, true, true]
    expect(handlePickerKey(open(2), 'ArrowDown', enabled).state).toEqual(open(3))
    expect(handlePickerKey(open(3), 'ArrowDown', enabled).state).toEqual(open(0))
    expect(handlePickerKey(open(2), 'ArrowUp', enabled).state).toEqual(open(0))
    expect(handlePickerKey(open(0), 'ArrowUp', enabled).state).toEqual(open(3))
    expect(handlePickerKey(open(2), 'ArrowDown', enabled).handled).toBe(true)
  })

  it('chooses the highlighted enabled row on Enter, then closes and clears the text', () => {
    const out = handlePickerKey({ query: 'din', open: true, highlighted: 1 }, 'Enter', [false, true])
    expect(out).toEqual({ state: CLOSED_PICKER, choose: 1, handled: true })
  })

  it('chooses nothing on Enter when no enabled row is highlighted, and stays open', () => {
    for (const [highlighted, enabled] of [
      [-1, [false, false]],
      [0, [false, true]],
      [5, [true, true]],
    ] as const) {
      const state = open(highlighted)
      expect(handlePickerKey(state, 'Enter', enabled)).toEqual({ state, choose: null, handled: true })
    }
  })

  it('leaves Enter alone when the list is closed', () => {
    expect(handlePickerKey(CLOSED_PICKER, 'Enter', [true])).toEqual({ state: CLOSED_PICKER, choose: null, handled: false })
  })

  it('closes and clears on Escape when open, and leaves it alone when closed', () => {
    expect(handlePickerKey(open(1), 'Escape', [true, true])).toEqual({ state: CLOSED_PICKER, choose: null, handled: true })
    expect(handlePickerKey(CLOSED_PICKER, 'Escape', [true]).handled).toBe(false)
  })

  it('leaves every other key alone so typing and the caret work normally', () => {
    const state = open(1)
    for (const key of [' ', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab', 'a', 'Backspace']) {
      expect(handlePickerKey(state, key, [true, true])).toEqual({ state, choose: null, handled: false })
    }
  })
})
