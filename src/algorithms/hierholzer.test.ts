import { describe, expect, it } from 'vitest'
import { checkRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { explainEvent } from '../engine/explain'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { hierholzerAlgorithm } from './hierholzer'

function graphOf(ids: string[], edges: [string, string][], directed = false): Graph {
  return {
    ...createGraph({ directed }),
    nodes: ids.map((id) => ({ id })),
    edges: edges.map(([source, target], i) => ({ id: `e${i + 1}`, source, target })),
  }
}

interface TrailResult {
  found: boolean
  kind: 'circuit' | 'path' | null
  start: string | null
  end: string | null
  trail: string[] | null
  edgeIds: string[] | null
  length: number
  reason?: string
}
function result(events: AlgorithmEvent[]): TrailResult {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return last.result as unknown as TrailResult
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return Math.floor(s / 65536) % n // the high bits: the low bits of this generator repeat in very short cycles
  }
}

/** Random multigraph on 4 nodes: self-loops and parallel edges happen by chance. */
function randomGraph(rand: (n: number) => number, directed: boolean): Graph {
  const ids = ['A', 'B', 'C', 'D']
  const edges: [string, string][] = Array.from({ length: 3 + rand(5) }, () => [ids[rand(4)], ids[rand(4)]])
  return graphOf(ids, edges, directed)
}

/** Independent reference: does ANY walk use every edge exactly once? (Backtracking over all walks.) */
function hasEulerTrail(g: Graph): boolean {
  const m = g.edges.length
  if (m === 0) return true
  const used = new Array<boolean>(m).fill(false)
  const walk = (at: string, count: number): boolean => {
    if (count === m) return true
    for (let i = 0; i < m; i++) {
      if (used[i]) continue
      const e = g.edges[i]
      let next: string | null = null
      if (e.source === at) next = e.target
      else if (!g.directed && e.target === at) next = e.source
      if (next === null) continue
      used[i] = true
      const found = walk(next, count + 1)
      used[i] = false
      if (found) return true
    }
    return false
  }
  return g.nodes.some((n) => walk(n.id, 0))
}

/** The reported trail must use every edge once, and each step must really follow its edge (in direction when directed). */
function isValidTrail(g: Graph, r: TrailResult): boolean {
  if (r.edgeIds === null || r.trail === null) return false
  if (r.edgeIds.length !== g.edges.length || r.trail.length !== g.edges.length + 1) return false
  if (new Set(r.edgeIds).size !== r.edgeIds.length) return false
  for (let i = 0; i < r.edgeIds.length; i++) {
    const edge = g.edges.find((e) => e.id === r.edgeIds?.[i])
    if (edge === undefined) return false
    const [a, b] = [r.trail[i], r.trail[i + 1]]
    const forward = edge.source === a && edge.target === b
    const backward = !g.directed && edge.source === b && edge.target === a
    if (!forward && !backward) return false
  }
  return true
}

describe("Hierholzer's Euler trails", () => {
  it('emits the exact documented events: walk until stuck, then finalize edges from the last one back to the first', () => {
    const g = graphOf(['A', 'B', 'C'], [
      ['A', 'B'], // e1
      ['B', 'C'], // e2
      ['C', 'A'], // e3
    ])
    expect(hierholzerAlgorithm.run(g)).toEqual([
      // Walk: A -> B -> C -> A, using each edge once
      { type: 'enqueue', nodeId: 'A', structure: 'stack' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'enqueue', nodeId: 'B', structure: 'stack', fromNodeId: 'A' },
      { type: 'visit_node', nodeId: 'B' },
      { type: 'relax_edge', edgeId: 'e2', source: 'B', target: 'C' },
      { type: 'enqueue', nodeId: 'C', structure: 'stack', fromNodeId: 'B' },
      { type: 'visit_node', nodeId: 'C' },
      { type: 'relax_edge', edgeId: 'e3', source: 'C', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'C' },
      { type: 'visit_node', nodeId: 'A' },
      // Stuck at A: pop it and finalize e3 as the LAST step, then unwind the rest
      { type: 'dequeue', nodeId: 'A', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'trail_edge', edgeId: 'e3', source: 'C', target: 'A', position: 3, length: 3 },
      { type: 'dequeue', nodeId: 'C', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'C' },
      { type: 'trail_edge', edgeId: 'e2', source: 'B', target: 'C', position: 2, length: 3 },
      { type: 'dequeue', nodeId: 'B', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'B' },
      { type: 'trail_edge', edgeId: 'e1', source: 'A', target: 'B', position: 1, length: 3 },
      { type: 'dequeue', nodeId: 'A', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'A' },
      {
        type: 'finish',
        result: { found: true, kind: 'circuit', start: 'A', end: 'A', trail: ['A', 'B', 'C', 'A'], edgeIds: ['e1', 'e2', 'e3'], length: 3 },
      },
    ])
  })

  it('splices a second loop into the walk when the first walk gets stuck before using every edge', () => {
    // Two triangles sharing node B: the first walk A-B-C-A gets stuck at A while B still has the D-E loop unused.
    const g = graphOf(['A', 'B', 'C', 'D', 'E'], [
      ['A', 'B'], // e1
      ['B', 'C'], // e2
      ['C', 'A'], // e3
      ['B', 'D'], // e4
      ['D', 'E'], // e5
      ['E', 'B'], // e6
    ])
    const events = hierholzerAlgorithm.run(g)
    const r = result(events)
    expect(r.trail).toEqual(['A', 'B', 'D', 'E', 'B', 'C', 'A']) // the D-E loop sits inside the walk, between the two visits to B
    expect(r.edgeIds).toEqual(['e1', 'e4', 'e5', 'e6', 'e2', 'e3'])
    expect(isValidTrail(g, r)).toBe(true)
    const placed = events.flatMap((e) => (e.type === 'trail_edge' ? [`${e.edgeId}:${e.source}>${e.target}#${e.position}`] : []))
    expect(placed).toEqual(['e3:C>A#6', 'e2:B>C#5', 'e6:E>B#4', 'e5:D>E#3', 'e4:B>D#2', 'e1:A>B#1']) // finalized from the last edge back to the first
  })

  it('agrees with a brute-force search over all walks on many random undirected multigraphs, and reports valid trails', () => {
    const rand = seededRandom(2001)
    let sawFound = false
    let sawNone = false
    for (let trial = 0; trial < 80; trial++) {
      const g = randomGraph(rand, false)
      const r = result(hierholzerAlgorithm.run(g))
      expect(r.found).toBe(hasEulerTrail(g))
      if (r.found) {
        sawFound = true
        expect(isValidTrail(g, r)).toBe(true)
        expect(r.trail?.[0] === r.trail?.[r.trail.length - 1]).toBe(r.kind === 'circuit')
      } else {
        sawNone = true
      }
    }
    expect(sawFound && sawNone).toBe(true) // the sample covered both outcomes
  })

  it('agrees with a brute-force search over all walks on many random directed multigraphs, and reports valid trails', () => {
    const rand = seededRandom(2102)
    let sawFound = false
    let sawNone = false
    for (let trial = 0; trial < 80; trial++) {
      const g = randomGraph(rand, true)
      const r = result(hierholzerAlgorithm.run(g))
      expect(r.found).toBe(hasEulerTrail(g))
      if (r.found) {
        sawFound = true
        expect(isValidTrail(g, r)).toBe(true)
        expect(r.trail?.[0] === r.trail?.[r.trail.length - 1]).toBe(r.kind === 'circuit')
      } else {
        sawNone = true
      }
    }
    expect(sawFound && sawNone).toBe(true)
  })

  it('finds a path between the two odd nodes (undirected) or from the node with one extra edge out (directed)', () => {
    const undirectedPath = graphOf(['A', 'B', 'C', 'D'], [['A', 'B'], ['B', 'C'], ['C', 'D']])
    const first = result(hierholzerAlgorithm.run(undirectedPath))
    expect(first).toMatchObject({ found: true, kind: 'path', start: 'A', end: 'D', trail: ['A', 'B', 'C', 'D'] })
    const reversed = result(hierholzerAlgorithm.run(undirectedPath, { startNodeId: 'D' })) // either odd node may start
    expect(reversed).toMatchObject({ found: true, kind: 'path', start: 'D', end: 'A', trail: ['D', 'C', 'B', 'A'] })
    const ignored = result(hierholzerAlgorithm.run(undirectedPath, { startNodeId: 'B' })) // an even node cannot start a path
    expect(ignored).toMatchObject({ start: 'A', end: 'D' })

    const directedPath = graphOf(['A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['C', 'B']], true)
    expect(result(hierholzerAlgorithm.run(directedPath, { startNodeId: 'C' }))).toMatchObject({ kind: 'path', start: 'A', end: 'B', trail: ['A', 'B', 'C', 'B'] })
  })

  it('says why no trail exists: odd nodes, edges split in pieces, or unbalanced directed edges, and does nothing else', () => {
    const star = graphOf(['A', 'B', 'C', 'D'], [['A', 'B'], ['A', 'C'], ['A', 'D']])
    const odd = hierholzerAlgorithm.run(star)
    expect(odd).toHaveLength(1) // only the finish event
    expect(result(odd).reason).toBe('no Euler trail exists because 4 nodes have an odd number of edges (it needs 0 or 2): A, B, C, D')
    expect(result(odd)).toMatchObject({ found: false, kind: null, trail: null, edgeIds: null })

    const twoTriangles = graphOf(['A', 'B', 'C', 'X', 'Y', 'Z'], [['A', 'B'], ['B', 'C'], ['C', 'A'], ['X', 'Y'], ['Y', 'Z'], ['Z', 'X']])
    expect(result(hierholzerAlgorithm.run(twoTriangles)).reason).toBe('no Euler trail exists because the edges are split across 2 separate connected pieces')

    const lopsided = graphOf(['A', 'B', 'C'], [['A', 'B'], ['A', 'C'], ['A', 'B']], true)
    expect(result(hierholzerAlgorithm.run(lopsided)).reason).toBe('no Euler trail exists because node A has 3 edges leaving it but 0 arriving')

    const twoStarts = graphOf(['A', 'B', 'C', 'D'], [['A', 'C'], ['B', 'D']], true)
    expect(result(hierholzerAlgorithm.run(twoStarts)).reason).toBe(
      'no Euler trail exists because 4 nodes have unequal edges leaving and arriving (at most one start and one end are allowed): A, B, C, D',
    )

    // and the explanation shown to the learner carries the reason
    const finish = odd[0]
    expect(explainEvent(finish)).toBe('Finished: no Euler trail exists because 4 nodes have an odd number of edges (it needs 0 or 2): A, B, C, D.')
  })

  it('starts a circuit at the chosen node when it has edges, and otherwise at the first node that does', () => {
    const triangle = graphOf(['Z', 'A', 'B', 'C'], [['A', 'B'], ['B', 'C'], ['C', 'A']]) // Z is isolated
    expect(result(hierholzerAlgorithm.run(triangle))).toMatchObject({ kind: 'circuit', start: 'A', end: 'A', trail: ['A', 'B', 'C', 'A'] })
    expect(result(hierholzerAlgorithm.run(triangle, { startNodeId: 'B' }))).toMatchObject({ start: 'B', end: 'B', trail: ['B', 'A', 'C', 'B'] }) // B's first edge leads to A
    expect(result(hierholzerAlgorithm.run(triangle, { startNodeId: 'Z' })).start).toBe('A') // an isolated node cannot start a trail
    expect(result(hierholzerAlgorithm.run(triangle, { startNodeId: 'nope' })).start).toBe('A')
  })

  it('handles parallel edges and self-loops, directed and undirected', () => {
    const undirected = graphOf(['A', 'B'], [['A', 'B'], ['A', 'B'], ['A', 'A']]) // degrees: A has 4, B has 2
    const u = result(hierholzerAlgorithm.run(undirected))
    expect(u.found).toBe(true)
    expect(isValidTrail(undirected, u)).toBe(true)

    const directed = graphOf(['A', 'B'], [['A', 'B'], ['B', 'A'], ['A', 'A'], ['A', 'B'], ['B', 'A']], true)
    const d = result(hierholzerAlgorithm.run(directed))
    expect(d.found).toBe(true)
    expect(isValidTrail(directed, d)).toBe(true)
  })

  it('treats a graph with no edges as an empty circuit, and ignores isolated nodes', () => {
    expect(hierholzerAlgorithm.run(graphOf([], []))).toEqual([
      { type: 'finish', result: { found: true, kind: 'circuit', start: null, end: null, trail: [], edgeIds: [], length: 0 } },
    ])
    expect(result(hierholzerAlgorithm.run(graphOf(['A', 'B'], []))).found).toBe(true)
    const withIsolated = graphOf(['A', 'B', 'C', 'Z'], [['A', 'B'], ['B', 'C'], ['C', 'A']])
    const r = result(hierholzerAlgorithm.run(withIsolated))
    expect(r.trail).not.toContain('Z')
    expect(isValidTrail(withIsolated, r)).toBe(true)
  })

  it('announces each edge once, at its final position, in the direction the trail walks it', () => {
    const rand = seededRandom(2203)
    let checked = 0
    for (let trial = 0; trial < 200 && checked < 25; trial++) {
      const g = randomGraph(rand, trial % 2 === 0)
      const events = hierholzerAlgorithm.run(g)
      const r = result(events)
      if (!r.found || g.edges.length === 0) continue
      checked++
      const placed = events.flatMap((e) => (e.type === 'trail_edge' ? [e] : []))
      expect(placed.map((e) => e.position).sort((a, b) => a - b)).toEqual(g.edges.map((_, i) => i + 1)) // 1..m, each once
      const byPosition = [...placed].sort((a, b) => a.position - b.position)
      expect(byPosition.map((e) => e.edgeId)).toEqual(r.edgeIds)
      byPosition.forEach((e, i) => {
        expect(e.length).toBe(g.edges.length)
        expect(e.source).toBe(r.trail?.[i])
        expect(e.target).toBe(r.trail?.[i + 1])
      })
    }
    expect(checked).toBeGreaterThanOrEqual(10) // the sample really included feasible graphs
  })

  it('handles a 20,000-edge cycle without overflowing the call stack (the walk is iterative)', () => {
    const n = 20000
    const g: Graph = {
      ...createGraph(),
      nodes: Array.from({ length: n }, (_, i) => ({ id: `v${i}` })),
      edges: Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, source: `v${i}`, target: `v${(i + 1) % n}` })),
    }
    const r = result(hierholzerAlgorithm.run(g))
    expect(r).toMatchObject({ found: true, kind: 'circuit', length: n })
    expect(r.trail).toHaveLength(n + 1)
  })

  it('needs nothing from the graph: it runs on directed and undirected graphs alike', () => {
    expect(hierholzerAlgorithm.requirements).toEqual({})
    expect(hierholzerAlgorithm.category).toBe('eulerian')
    expect(checkRequirements(hierholzerAlgorithm, graphOf(['A'], []))).toEqual([])
    expect(checkRequirements(hierholzerAlgorithm, graphOf(['A'], [], true))).toEqual([])
  })
})
