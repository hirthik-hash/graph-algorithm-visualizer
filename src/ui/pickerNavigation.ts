/**
 * The keyboard and typing rules of the searchable algorithm picker (v2.1 Day 19),
 * kept apart from React so they can be unit-tested, like pickerLabels.ts.
 *
 * The picker is a text box with a list of results under it. "enabled" is one
 * boolean per result in display order: false for an algorithm that cannot run on
 * the current graph. Those rows are shown greyed out with their reason but are
 * never highlighted by the arrow keys and never chosen by Enter.
 */

export type HighlightMove = 'next' | 'prev'

export interface PickerState {
  query: string
  open: boolean
  /** Index into the current results, or -1 for none. */
  highlighted: number
}

export const CLOSED_PICKER: PickerState = { query: '', open: false, highlighted: -1 }

/** The index of the first enabled row, or -1 when there is none. */
export function firstEnabledIndex(enabled: readonly boolean[]): number {
  return enabled.findIndex((e) => e)
}

/**
 * The next or previous enabled row, wrapping round the ends and skipping
 * disabled rows. With nothing highlighted (-1, or an index that is no longer in
 * the list) "next" gives the first enabled row and "prev" the last. -1 when no
 * row is enabled.
 */
export function moveHighlight(enabled: readonly boolean[], current: number, move: HighlightMove): number {
  const n = enabled.length
  if (n === 0) return -1
  const step = move === 'next' ? 1 : -1
  let idx = current >= 0 && current < n ? current : step === 1 ? -1 : 0
  for (let i = 0; i < n; i++) {
    idx = (((idx + step) % n) + n) % n
    if (enabled[idx] === true) return idx
  }
  return -1
}

/** The state after the person types: the list opens and the best enabled match is highlighted, so Enter picks it. */
export function afterTyping(query: string, enabled: readonly boolean[]): PickerState {
  return { query, open: true, highlighted: firstEnabledIndex(enabled) }
}

export interface KeyOutcome {
  state: PickerState
  /** The index of the result to choose, or null. */
  choose: number | null
  /** true when the picker used the key, so the caller should call preventDefault. */
  handled: boolean
}

/**
 * What a key press does in the picker's text box. Only ArrowDown, ArrowUp, Enter
 * and Escape are used; every other key (letters, Space, Left, Right, Home, End,
 * Tab) is left alone so typing and the caret behave normally.
 */
export function handlePickerKey(state: PickerState, key: string, enabled: readonly boolean[]): KeyOutcome {
  const unhandled: KeyOutcome = { state, choose: null, handled: false }

  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const move: HighlightMove = key === 'ArrowDown' ? 'next' : 'prev'
    const highlighted = state.open ? moveHighlight(enabled, state.highlighted, move) : moveHighlight(enabled, -1, move)
    return { state: { ...state, open: true, highlighted }, choose: null, handled: true }
  }

  if (key === 'Enter') {
    if (!state.open) return unhandled
    const h = state.highlighted
    if (h >= 0 && h < enabled.length && enabled[h] === true) return { state: CLOSED_PICKER, choose: h, handled: true }
    return { state, choose: null, handled: true }
  }

  if (key === 'Escape') {
    if (!state.open) return unhandled
    return { state: CLOSED_PICKER, choose: null, handled: true }
  }

  return unhandled
}
