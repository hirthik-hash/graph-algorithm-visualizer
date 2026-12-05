/**
 * PageRank (v2, Day 12): score every node by how much of the "attention" on the
 * graph flows to it. A link is a vote, and a vote from a highly scored node
 * counts for more; the scores are found by repeating one pass until they stop
 * changing (power iteration), the first iterative numeric algorithm here.
 *
 * One pass: every node first keeps a small base share (1 - d) / n, as if a
 * reader sometimes jumps to a random node (d is the damping factor, 0.85).
 * Then each node passes d times its score, split equally, along each of its
 * outgoing links. A node with no outgoing links ("dangling") would leak its
 * score out of the graph, so its score is spread evenly over every node
 * instead. Scores always add up to 1.
 *
 * What counts as a link: each directed edge is one link from its source to its
 * target; an undirected edge is a link in both directions (a self-loop is a
 * single link back to its own node). Parallel edges are separate links, so
 * doubling a link doubles its share. Weights are ignored.
 *
 * It starts from every node equal and stops when the scores move less than a
 * tolerance (the sum of the absolute changes), or after a safety limit of
 * passes. Every pass shrinks the change by at least the factor d, so about 90
 * passes always suffice at this tolerance and the limit is never reached.
 *
 * Events: one rank_update for the equal start (iteration 0) and one per pass,
 * each carrying every node's score; the last has settled true.
 * finish.result is { ranks, order, iterations, converged, damping, tolerance }
 * with order listing the nodes from the highest score to the lowest.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'

const DAMPING = 0.85
const TOLERANCE = 1e-6
const MAX_ITERATIONS = 100

export const pageRankAlgorithm: Algorithm = {
  id: 'pagerank',
  name: 'PageRank',
  category: 'ranking',
  requirements: {},

  run(graph) {
    const nodeIds = graph.nodes.map((node) => node.id)
    const n = nodeIds.length
    const events: AlgorithmEvent[] = []

    if (n === 0) {
      events.push({
        type: 'finish',
        result: { ranks: {}, order: [], iterations: 0, converged: true, damping: DAMPING, tolerance: TOLERANCE },
      })
      return events
    }

    const index = new Map(nodeIds.map((id, i) => [id, i]))
    const outCount = new Array<number>(n).fill(0)
    const incoming: number[][] = nodeIds.map(() => []) // incoming[v]: one entry per link arriving at v
    const addLink = (from: number, to: number) => {
      outCount[from]++
      incoming[to].push(from)
    }
    for (const edge of graph.edges) {
      const from = index.get(edge.source)
      const to = index.get(edge.target)
      if (from === undefined || to === undefined) continue
      addLink(from, to)
      if (!graph.directed && from !== to) addLink(to, from)
    }

    let rank = new Array<number>(n).fill(1 / n)
    events.push({ type: 'rank_update', iteration: 0, nodeIds, ranks: rank, change: null, settled: false })

    let iterations = 0
    let converged = false
    for (let iteration = 1; iteration <= MAX_ITERATIONS; iteration++) {
      let dangling = 0
      for (let u = 0; u < n; u++) if (outCount[u] === 0) dangling += rank[u]
      const base = (1 - DAMPING) / n + (DAMPING * dangling) / n

      const next = new Array<number>(n)
      let change = 0
      for (let v = 0; v < n; v++) {
        let received = 0
        for (const u of incoming[v]) received += rank[u] / outCount[u]
        next[v] = base + DAMPING * received
        change += Math.abs(next[v] - rank[v])
      }

      const settled = change < TOLERANCE
      events.push({ type: 'rank_update', iteration, nodeIds, ranks: next, change, settled })
      rank = next
      iterations = iteration
      if (settled) {
        converged = true
        break
      }
    }

    const ranks: Record<string, number> = {}
    nodeIds.forEach((id, i) => {
      ranks[id] = rank[i]
    })
    const order = Array.from({ length: n }, (_, i) => i)
      .sort((a, b) => rank[b] - rank[a] || a - b)
      .map((i) => nodeIds[i])
    events.push({ type: 'finish', result: { ranks, order, iterations, converged, damping: DAMPING, tolerance: TOLERANCE } })
    return events
  },
}
