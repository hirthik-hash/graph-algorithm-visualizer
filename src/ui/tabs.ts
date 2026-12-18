/**
 * Pure helpers for the workspace tabs (v2.1 Day 17), kept apart from the React
 * component so the keyboard and first-tab rules can be unit-tested.
 */

/**
 * The index to move to when a key is pressed on the tab at `current`: the arrow
 * keys step to the neighbouring tab and wrap around at either end, Home and End
 * jump to the first and last tab, and any other key does nothing (null).
 */
export function nextTabIndex(current: number, count: number, key: string): number | null {
  if (count <= 0) return null
  switch (key) {
    case 'ArrowRight':
      return (current + 1) % count
    case 'ArrowLeft':
      return (current - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

/** The tab to open first: Graph for an empty graph (that is where the generator is), otherwise Explain. */
export function initialTab(nodeCount: number): 'graph' | 'explain' {
  return nodeCount === 0 ? 'graph' : 'explain'
}
