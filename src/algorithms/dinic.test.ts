import { describe, expect, it } from 'vitest'
import type { AlgorithmEvent } from '../engine/events'
import { createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { dinicAlgorithm } from './dinic'
import { edmondsKarpAlgorithm } from './edmondsKarp'
import { fordFulkersonAlgorithm } from './fordFulkerson'

function network(nodeIds: string[], edges: [string, string, number][]): Graph {
  return {
    ...createGraph({ directed: true, weighted: true }),
    nodes: nodeIds.map((id) => ({ id })),
    edges: edges.map(([source, target, weight], i) => ({ id: `e${i + 1}`, source, target, weight })),
  }
}

function maxFlowOf(events: AlgorithmEvent[]): number {
  const last = events[events.length - 1]
  if (last.type !== 'finish') throw new Error('last event is not finish')
  return (last.result as unknown as { maxFlow: number }).maxFlow
}

function seededRandom(seed: number) {
  let s = seed
  return (n: number) => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s % n
  }
}

/** Random directed network; capacities 0..9. Source is n0, sink is the last node. */
function randomNetwork(rand: (n: number) => number, nodeCount: number, edgeCount: number): Graph {
  const ids = Array.from({ length: nodeCount }, (_, i) => `n${i}`)
  const edges: [string, string, number][] = Array.from({ length: edgeCount }, () => [`n${rand(nodeCount)}`, `n${rand(nodeCount)}`, rand(10)])
  return network(ids, edges)
}

const optionsFor = (g: Graph) => ({ startNodeId: g.nodes[0].id, goalNodeId: g.nodes[g.nodes.length - 1].id })

describe("Dinic's algorithm", () => {
  it('emits the exact documented events: levels, a blocking flow along the level graph, then a failed level search and the cut', () => {
    const g = network(['S', 'A', 'T'], [
      ['S', 'A', 3], // e1
      ['A', 'T', 2], // e2
    ])
    expect(dinicAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })).toEqual([
      // Phase 1, level search: S is level 0, A level 1, T level 2 (shown as distances)
      { type: 'enqueue', nodeId: 'S', structure: 'queue' },
      { type: 'update_distance', nodeId: 'S', distance: 0, previousDistance: null },
      { type: 'dequeue', nodeId: 'S', structure: 'queue' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'queue', fromNodeId: 'S' },
      { type: 'update_distance', nodeId: 'A', distance: 1, previousDistance: null, viaNodeId: 'S' },
      { type: 'mark_visited', nodeId: 'S' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'T' },
      { type: 'enqueue', nodeId: 'T', structure: 'queue', fromNodeId: 'A' },
      { type: 'update_distance', nodeId: 'T', distance: 2, previousDistance: null, viaNodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      // Phase 1, blocking flow: depth-first along level 0 -> 1 -> 2
      { type: 'enqueue', nodeId: 'S', structure: 'stack' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'S' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'relax_edge', edgeId: 'e2', source: 'A', target: 'T' },
      { type: 'enqueue', nodeId: 'T', structure: 'stack', fromNodeId: 'A' },
      { type: 'visit_node', nodeId: 'T' },
      { type: 'augment_path', path: ['S', 'A', 'T'], bottleneck: 2, totalFlow: 2 },
      { type: 'flow_update', edgeId: 'e1', source: 'S', target: 'A', flow: 2, previousFlow: 0, capacity: 3 },
      { type: 'flow_update', edgeId: 'e2', source: 'A', target: 'T', flow: 2, previousFlow: 0, capacity: 2 },
      // The same depth-first search again: e2 is full, so A is a dead end and then S is exhausted
      { type: 'enqueue', nodeId: 'S', structure: 'stack' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'stack', fromNodeId: 'S' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'A', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'dequeue', nodeId: 'S', structure: 'stack' },
      { type: 'mark_visited', nodeId: 'S' },
      // Phase 2, level search: the sink is no longer reachable, so the flow is maximum
      { type: 'enqueue', nodeId: 'S', structure: 'queue' },
      { type: 'update_distance', nodeId: 'S', distance: 0, previousDistance: null },
      { type: 'dequeue', nodeId: 'S', structure: 'queue' },
      { type: 'visit_node', nodeId: 'S' },
      { type: 'relax_edge', edgeId: 'e1', source: 'S', target: 'A' },
      { type: 'enqueue', nodeId: 'A', structure: 'queue', fromNodeId: 'S' },
      { type: 'update_distance', nodeId: 'A', distance: 1, previousDistance: null, viaNodeId: 'S' },
      { type: 'mark_visited', nodeId: 'S' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
      { type: 'visit_node', nodeId: 'A' },
      { type: 'mark_visited', nodeId: 'A' },
      { type: 'min_cut_found', sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
      {
        type: 'finish',
        result: {
          maxFlow: 2,
          augmentations: 1,
          flows: { e1: 2, e2: 2 },
          minCut: { sourceSide: ['S', 'A'], cutEdgeIds: ['e2'], capacity: 2 },
        },
      },
    ])
  })

  it('runs one phase per shortest-path length: here paths of 2 and then 3 arcs, so the sink gets levels 2 and 3', () => {
    const g = network(['S', 'A', 'B', 'C', 'T'], [
      ['S', 'A', 1],
      ['A', 'T', 1], // path S-A-T: 2 arcs
      ['S', 'B', 1],
      ['B', 'C', 1],
      ['C', 'T', 1], // path S-B-C-T: 3 arcs
    ])
    const events = dinicAlgorithm.run(g, { startNodeId: 'S', goalNodeId: 'T' })
    const sinkLevels = events.flatMap((e) => (e.type === 'update_distance' && e.nodeId === 'T' ? [e.distance] : []))
    expect(sinkLevels).toEqual([2, 3])
    const paths = events.flatMap((e) => (e.type === 'augment_path' ? [e.path] : []))
    expect(paths).toEqual([
      ['S', 'A', 'T'],
      ['S', 'B', 'C', 'T'],
    ])
    expect(maxFlowOf(events)).toBe(2)
  })

  it('has strictly rising sink levels, every augmenting path as long as its phase level, and at most V - 1 phases', () => {
    const rand = seededRandom(9101)
    let sawSeveralPhases = false
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 10, 14 + rand(26))
      const sink = g.nodes[g.nodes.length - 1].id
      const events = dinicAlgorithm.run(g, optionsFor(g))
      const phaseLevels: number[] = []
      let currentLevel = -1
      for (const event of events) {
        if (event.type === 'update_distance' && event.nodeId === sink) {
          phaseLevels.push(event.distance) // one per phase that reached the sink
          currentLevel = event.distance
        }
        if (event.type === 'augment_path') expect(event.path.length - 1).toBe(currentLevel)
      }
      for (let i = 1; i < phaseLevels.length; i++) expect(phaseLevels[i]).toBeGreaterThan(phaseLevels[i - 1])
      expect(phaseLevels.length).toBeLessThanOrEqual(g.nodes.length - 1)
      if (phaseLevels.length > 1) sawSeveralPhases = true
    }
    expect(sawSeveralPhases).toBe(true) // the sample really exercised more than one phase
  })

  it('only follows arcs from one level to the next while pushing flow', () => {
    const rand = seededRandom(9202)
    for (let trial = 0; trial < 30; trial++) {
      const g = randomNetwork(rand, 10, 14 + rand(26))
      const events = dinicAlgorithm.run(g, optionsFor(g))
      const levels = new Map<string, number>()
      events.forEach((event, i) => {
        if (event.type === 'enqueue' && event.structure === 'queue' && event.fromNodeId === undefined) levels.clear() // a new level search starts at the source
        if (event.type === 'update_distance') levels.set(event.nodeId, event.distance)
        if (event.type !== 'relax_edge') return
        const next = events[i + 1]
        if (next.type === 'enqueue' && next.structure === 'stack') {
          expect(levels.get(event.target)).toBe((levels.get(event.source) ?? -2) + 1)
        }
      })
    }
  })

  it("finds the same maximum flow as Edmonds-Karp and Ford-Fulkerson on many larger random networks", () => {
    const rand = seededRandom(9303)
    for (let trial = 0; trial < 40; trial++) {
      const g = randomNetwork(rand, 30, 60 + rand(80))
      const options = optionsFor(g)
      const dinic = maxFlowOf(dinicAlgorithm.run(g, options))
      expect(dinic).toBe(maxFlowOf(edmondsKarpAlgorithm.run(g, options)))
      expect(dinic).toBe(maxFlowOf(fordFulkersonAlgorithm.run(g, options)))
    }
  })
})
