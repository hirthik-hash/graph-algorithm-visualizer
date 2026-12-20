/**
 * Searching the algorithm picker (v2.1 Day 19), kept apart from React so it can
 * be unit-tested, like pickerLabels.ts. It works on the AlgorithmView rows that
 * describeAlgorithm() builds.
 *
 * Rules: the query is split into words and EVERY word must match somewhere.
 * Matching ignores case and punctuation ("bellman ford" finds "Bellman-Ford",
 * "kruskals" finds "Kruskal's"). A word found in the name or id ranks highest,
 * then one found in the family label, then one found only in the summary, the
 * needs text or the note. Results are ordered by total score and, for equal
 * scores, stay in the order they were given. A blank query returns every row.
 */
import type { AlgorithmView } from './algorithmInfo'

const TIER_NAME = 3
const TIER_FAMILY = 2
const TIER_TEXT = 1

/** Lowercase, drop apostrophes, turn every other run of non-letters-and-digits into one space. */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function scoreView(view: AlgorithmView, tokens: readonly string[]): number {
  const nameText = normalizeSearchText(`${view.name} ${view.id}`)
  const familyText = normalizeSearchText(view.family)
  const bodyText = normalizeSearchText(`${view.summary} ${view.needs} ${view.note ?? ''}`)

  let total = 0
  for (const token of tokens) {
    let tier = 0
    if (nameText.includes(token)) tier = TIER_NAME
    else if (familyText.includes(token)) tier = TIER_FAMILY
    else if (bodyText.includes(token)) tier = TIER_TEXT
    if (tier === 0) return 0
    total += tier
  }
  return total
}

/** The rows that match every word of the query, best first. A blank query returns a copy of all rows. */
export function searchAlgorithms(views: readonly AlgorithmView[], query: string): AlgorithmView[] {
  const tokens = normalizeSearchText(query)
    .split(' ')
    .filter((t) => t !== '')
  if (tokens.length === 0) return [...views]

  const scored: { view: AlgorithmView; score: number; index: number }[] = []
  views.forEach((view, index) => {
    const score = scoreView(view, tokens)
    if (score > 0) scored.push({ view, score, index })
  })
  scored.sort((a, b) => b.score - a.score || a.index - b.index)
  return scored.map((s) => s.view)
}
