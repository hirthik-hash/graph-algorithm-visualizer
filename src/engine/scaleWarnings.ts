/**
 * Scale warnings (Milestone 5): a non-blocking heads-up when an algorithm's
 * memory footprint could genuinely matter for the graph in front of it.
 *
 * This deliberately WARNS rather than caps or refuses. The generator already
 * allows up to 200 nodes, hand-drawn graphs have no limit at all, and picking
 * a large graph is a legitimate thing to do — the goal is just to make an
 * invisible cost visible before the browser has to find out the hard way,
 * matching how the algorithm picker (Milestone 2) informs rather than blocks.
 *
 * Structured as a lookup keyed by algorithm id (like compare.ts's BIG_O
 * table), so a second algorithm that deserves a scale warning later is one
 * more entry, not a rewrite.
 */
import type { Algorithm } from './algorithm'
import type { Graph } from '../model/graph'

const FLOYD_WARSHALL_WARNING_THRESHOLD = 50

/** How many numbers Floyd-Warshall holds in memory across a full run: one (n+1)-node-squared matrix per waypoint snapshot, including the initial one. */
export function estimateFloydWarshallCells(nodeCount: number): number {
  return (nodeCount + 1) * nodeCount * nodeCount
}

/**
 * Beyond this many nodes the exact coloring search can run into its step limit.
 * Measured on random graphs (12 per size and density): it proved its answer in
 * every trial up to 40 nodes, but at 60 nodes only 1 of 12 half-dense graphs.
 */
const EXACT_COLORING_WARNING_THRESHOLD = 40

/** A heads-up before Exact Coloring runs on a graph big enough that its search may not finish proving the answer. */
function exactColoringScaleWarning(graph: Graph): string | null {
  const n = graph.nodes.length
  if (n <= EXACT_COLORING_WARNING_THRESHOLD) return null
  return (
    'Exact coloring searches for the fewest possible colors, and that search grows exponentially with graph size. ' +
    `At ${n} nodes it may reach its limit of about 20,000 color attempts and then report a valid coloring that is not proven to be the fewest.`
  )
}

/**
 * The most nodes Held-Karp accepts (see heldKarp.ts, which refuses more): its table
 * has about n * 2^n entries, so every added node doubles the work and the memory.
 */
const HELD_KARP_MAX_NODES = 16

/** A heads-up before Held-Karp runs on a graph with more nodes than it accepts. */
function heldKarpScaleWarning(graph: Graph): string | null {
  const n = graph.nodes.length
  if (n <= HELD_KARP_MAX_NODES) return null
  return (
    `Held-Karp tries every subset of the other nodes, so its work doubles with each added node, and it accepts at most ${HELD_KARP_MAX_NODES} nodes. ` +
    `This graph has ${n} nodes, so the run will stop without a tour.`
  )
}

/**
 * A human-readable warning if `algorithm` could be genuinely heavy on
 * `graph`, or null if there's nothing worth flagging. Exact coloring and Held-Karp warn about run time (see the helpers above); Floyd-Warshall has
 * a rule today — it's the one algorithm in this project whose memory use
 * grows as the CUBE of the node count (see docs/audit-v1.md).
 */
export function algorithmScaleWarning(graph: Graph, algorithm: Algorithm): string | null {
  if (algorithm.id === 'exact-coloring') return exactColoringScaleWarning(graph)
  if (algorithm.id === 'held-karp') return heldKarpScaleWarning(graph)
  if (algorithm.id !== 'floyd-warshall') return null
  const n = graph.nodes.length
  if (n <= FLOYD_WARSHALL_WARNING_THRESHOLD) return null

  const cells = estimateFloydWarshallCells(n)
  return (
    `Floyd-Warshall stores a full ${n}×${n} distance matrix at every step. ` +
    `At ${n} nodes, this run holds roughly ${cells.toLocaleString()} numbers in memory across ${n + 1} snapshots — ` +
    'this may be slow or use a lot of memory on very large graphs.'
  )
}
