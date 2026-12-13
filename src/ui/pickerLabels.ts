/**
 * Labels for the algorithm picker (v2.1 Day 18), kept apart from the React
 * component so they can be unit-tested: how the groups are ordered and named,
 * what the start and goal selectors are called for each algorithm, and how one
 * entry reads (with the reason it cannot run, when it cannot).
 */
import type { Algorithm, AlgorithmCategory } from '../engine/algorithm'

/** The order the picker lists its groups in. A category missing from this list would hide its algorithms. */
export const CATEGORY_ORDER: AlgorithmCategory[] = [
  'traversal',
  'shortest-path',
  'all-pairs',
  'spanning-tree',
  'ordering',
  'connectivity',
  'flow',
  'matching',
  'eulerian',
  'coloring',
  'ranking',
  'community',
  'tour',
]

export const CATEGORY_LABEL: Record<AlgorithmCategory, string> = {
  traversal: 'Traversal',
  'shortest-path': 'Shortest Path',
  'all-pairs': 'All-Pairs Shortest Path',
  'spanning-tree': 'Minimum Spanning Tree',
  ordering: 'Ordering',
  connectivity: 'Connectivity',
  flow: 'Network Flow',
  matching: 'Bipartite Matching',
  eulerian: 'Eulerian Trails',
  coloring: 'Graph Coloring',
  ranking: 'Ranking',
  community: 'Community Detection',
  tour: 'Tours (TSP)',
}

/** What the two node selectors are called: the flow algorithms read them as a source and a sink, the rest as a start and a goal. */
export function endpointLabels(algorithm: Pick<Algorithm, 'category'> | null): { start: string; goal: string } {
  return algorithm?.category === 'flow' ? { start: 'Source', goal: 'Sink' } : { start: 'Start', goal: 'Goal' }
}

/** One picker entry: the algorithm's name, followed by the first requirement it does not meet (after a dash) when it cannot run. */
export function pickerOptionLabel(name: string, unmet: string[]): string {
  return unmet.length > 0 ? `${name} \u2014 ${unmet[0]}` : name
}
