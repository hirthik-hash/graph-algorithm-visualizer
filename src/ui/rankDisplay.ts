/**
 * Rank display helpers (v2, Day 12): turn a node's PageRank score into the text
 * and the fill the canvas shows. They are pure functions so they can be
 * unit-tested without a browser.
 *
 * A node's fill deepens from pale to strong blue as its score approaches the
 * highest score on the graph, and its score is always printed too (three
 * decimals), so the meaning never depends on telling shades apart.
 */

/** The score to three decimals, or an empty string when there is none yet. */
export function rankLabel(rank: number | undefined): string {
  return rank === undefined ? '' : rank.toFixed(3)
}

/** A fill from pale (a score of 0) to strong (the highest score), or undefined when the node has no score yet. */
export function rankFill(rank: number | undefined, maxRank: number): string | undefined {
  if (rank === undefined) return undefined
  const share = maxRank > 0 ? Math.min(1, Math.max(0, rank / maxRank)) : 0
  return `hsl(215, 75%, ${Math.round(94 - 44 * share)}%)`
}
