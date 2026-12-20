/**
 * The rows of the searchable algorithm picker (v2.1 Day 19): one per algorithm,
 * with its info (algorithmInfo.ts), the reasons it cannot run on the current
 * graph, and in the order the person sees them. A blank query lists the
 * algorithms grouped like the old dropdown (CATEGORY_ORDER, then registry
 * order); a search ranks them (algorithmSearch.ts). Kept apart from React so it
 * can be unit-tested.
 */
import { ALGORITHM_REGISTRY } from '../algorithms/registry'
import type { Algorithm } from '../engine/algorithm'
import { describeAlgorithm } from './algorithmInfo'
import type { AlgorithmView } from './algorithmInfo'
import { searchAlgorithms } from './algorithmSearch'
import { CATEGORY_ORDER } from './pickerLabels'

export interface PickerRow {
  algorithm: Algorithm
  view: AlgorithmView
  /** Why it cannot run on the current graph; empty when it can. */
  unmet: string[]
}

// Array.prototype.sort is stable, so algorithms in one category keep registry order.
const ENTRIES = [...ALGORITHM_REGISTRY]
  .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category))
  .map((algorithm) => ({ algorithm, view: describeAlgorithm(algorithm) }))
const ALL_VIEWS = ENTRIES.map((entry) => entry.view)
const ENTRY_BY_ID = new Map(ENTRIES.map((entry) => [entry.view.id, entry] as const))

/** The rows to show for a query, best first, each with the reasons (from problemsFor) it cannot run. */
export function buildPickerRows(query: string, problemsFor: (algorithm: Algorithm) => string[]): PickerRow[] {
  const rows: PickerRow[] = []
  for (const view of searchAlgorithms(ALL_VIEWS, query)) {
    const entry = ENTRY_BY_ID.get(view.id)
    if (entry === undefined) continue
    rows.push({ algorithm: entry.algorithm, view, unmet: problemsFor(entry.algorithm) })
  }
  return rows
}

/** One boolean per row: true when the algorithm can run on the current graph. */
export function enabledOf(rows: readonly PickerRow[]): boolean[] {
  return rows.map((row) => row.unmet.length === 0)
}

export const LIST_DOM_ID = 'algorithm-picker-list'

/** The DOM id of one option, used for aria-activedescendant and for scrolling it into view. */
export function optionDomId(algorithmId: string): string {
  return `algorithm-option-${algorithmId}`
}
