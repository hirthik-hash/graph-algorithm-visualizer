import { describe, expect, it } from 'vitest'
import { bfsAlgorithm } from '../algorithms/bfs'
import { dfsAlgorithm } from '../algorithms/dfs'
import { dijkstraAlgorithm } from '../algorithms/dijkstra'
import { addEdge, addNode, createGraph } from '../model/graph'
import { explainEvent } from './explain'
import { EVENT_TYPES } from './events'
import type { AlgorithmEvent } from './events'

const SAMPLES: Record<AlgorithmEvent['type'], AlgorithmEvent> = {
  visit_node: { type: 'visit_node', nodeId: 'A' },
  enqueue: { type: 'enqueue', nodeId: 'B', structure: 'queue', fromNodeId: 'A' },
  dequeue: { type: 'dequeue', nodeId: 'B', structure: 'queue' },
  relax_edge: { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B', weight: 3 },
  update_distance: { type: 'update_distance', nodeId: 'B', distance: 3, previousDistance: null, viaNodeId: 'A' },
  mark_visited: { type: 'mark_visited', nodeId: 'B' },
  negative_cycle_detected: { type: 'negative_cycle_detected', edgeId: 'e2' },
  matrix_update: { type: 'matrix_update', nodeIds: ['A', 'B'], matrix: [[0, 3], [null, 0]], waypointNodeId: 'A', changed: [[0, 1]] },
  add_to_mst: { type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B', weight: 2 },
  reject_edge: { type: 'reject_edge', edgeId: 'e3', source: 'A', target: 'C', weight: 5, reason: 'would_form_cycle' },
  scc_found: { type: 'scc_found', nodeIds: ['A', 'B'] },
  bridge_found: { type: 'bridge_found', edgeId: 'e1', source: 'A', target: 'B' },
  articulation_point_found: { type: 'articulation_point_found', nodeId: 'A' },
  flow_update: { type: 'flow_update', edgeId: 'e1', source: 'A', target: 'B', flow: 3, previousFlow: 0, capacity: 5 },
  augment_path: { type: 'augment_path', path: ['A', 'B', 'C'], bottleneck: 3, totalFlow: 3 },
  min_cut_found: { type: 'min_cut_found', sourceSide: ['A', 'B'], cutEdgeIds: ['e1', 'e2'], capacity: 5 },
  trail_edge: { type: 'trail_edge', edgeId: 'e2', source: 'B', target: 'C', position: 2, length: 3 },
  color_node: { type: 'color_node', nodeId: 'B', color: 2, previousColor: null },
  rank_update: { type: 'rank_update', iteration: 0, nodeIds: ['A', 'B'], ranks: [0.5, 0.5], change: null, settled: false },
  assign_community: { type: 'assign_community', nodeId: 'B', community: 2, previousCommunity: null },
  subset_layer: { type: 'subset_layer', size: 2, of: 4, subsets: 6, cheapest: 17 },
  finish: { type: 'finish', result: {} },
}

describe('explainEvent', () => {
  it('explains every event type with a non-empty sentence', () => {
    for (const type of EVENT_TYPES) {
      const text = explainEvent(SAMPLES[type])
      expect(text.length).toBeGreaterThan(5)
      expect(text).not.toMatch(/undefined|\[object/)
    }
  })

  it('names the data structure from the event itself: queue vs stack vs priority queue', () => {
    const enqueue = (structure: 'queue' | 'stack' | 'priority_queue'): AlgorithmEvent => ({
      type: 'enqueue',
      nodeId: 'B',
      structure,
      fromNodeId: 'A',
    })
    expect(explainEvent(enqueue('queue'))).toBe('Added B to the queue, reached from A.')
    expect(explainEvent(enqueue('stack'))).toBe('Pushed B onto the stack, reached from A.')
    expect(explainEvent(enqueue('priority_queue'))).toBe('Added B to the priority queue, reached from A.')
    expect(explainEvent({ type: 'dequeue', nodeId: 'B', structure: 'stack' })).toBe('Popped B off the stack.')
    expect(explainEvent({ type: 'dequeue', nodeId: 'B', structure: 'queue' })).toBe('Took B off the queue.')
  })

  it('mentions priority and omits "reached from" when the event has none', () => {
    expect(explainEvent({ type: 'enqueue', nodeId: 'A', structure: 'priority_queue', priority: 0 })).toBe(
      'Added A to the priority queue with priority 0.',
    )
  })

  it('describes edges with and without weights', () => {
    expect(explainEvent(SAMPLES.relax_edge)).toBe('Following edge e1 from A to B (weight 3).')
    expect(explainEvent({ type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B' })).toBe(
      'Following edge e1 from A to B.',
    )
  })

  it('distinguishes a first path from a shorter path', () => {
    expect(explainEvent(SAMPLES.update_distance)).toBe('Distance to B is now 3 via A (first path found).')
    expect(
      explainEvent({ type: 'update_distance', nodeId: 'B', distance: 3, previousDistance: 4, viaNodeId: 'C' }),
    ).toBe('Found a shorter path to B: distance 3, down from 4 via C.')
  })

  it('uses display labels when given a labelOf function', () => {
    const labels: Record<string, string> = { A: 'Start', B: 'Goal' }
    const labelOf = (id: string) => labels[id] ?? id
    expect(explainEvent(SAMPLES.relax_edge, labelOf)).toBe('Following edge e1 from Start to Goal (weight 3).')
  })

  it('explains real runs of three different algorithms without knowing which one produced them', () => {
    let g = createGraph({ weighted: true })
    for (const id of ['A', 'B', 'C']) g = addNode(g, { id })
    g = addEdge(g, { id: 'e1', source: 'A', target: 'B', weight: 2 })
    g = addEdge(g, { id: 'e2', source: 'B', target: 'C', weight: 3 })
    for (const algorithm of [bfsAlgorithm, dfsAlgorithm, dijkstraAlgorithm]) {
      const sentences = algorithm.run(g, { startNodeId: 'A' }).map((e) => explainEvent(e))
      expect(sentences.length).toBeGreaterThan(3)
      for (const s of sentences) expect(s).toMatch(/^[A-Z].*\.$/)
    }
  })

  it('explains matrix snapshots: the initial one, a waypoint with no change, one change, several changes', () => {
    const base = { type: 'matrix_update' as const, nodeIds: ['A', 'B'], matrix: [[0, 1], [1, 0]] }
    expect(explainEvent({ ...base, changed: [] })).toBe('Built the starting distance matrix from the edges.')
    expect(explainEvent({ ...base, waypointNodeId: 'A', changed: [] })).toBe(
      'Allowing paths through A: no distances improved.',
    )
    expect(explainEvent({ ...base, waypointNodeId: 'B', changed: [[0, 1]] })).toBe(
      'Allowing paths through B: 1 distance improved.',
    )
    expect(explainEvent({ ...base, waypointNodeId: 'B', changed: [[0, 1], [1, 0]] })).toBe(
      'Allowing paths through B: 2 distances improved.',
    )
  })

  it('explains accepted and rejected spanning-tree edges, with the rejection reason', () => {
    expect(explainEvent(SAMPLES.add_to_mst)).toBe('Added edge e1 (A — B, weight 2) to the spanning tree.')
    expect(explainEvent(SAMPLES.reject_edge)).toBe('Rejected edge e3 (A — C, weight 5): it would form a cycle.')
    expect(explainEvent({ type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B' })).toBe(
      'Added edge e1 (A — B) to the spanning tree.',
    )
  })

  it('explains flow pushes, pull-backs, augmenting paths and the minimum cut, with singular and plural wording', () => {
    expect(explainEvent(SAMPLES.flow_update)).toBe('Sent 3 more units along edge e1 (A to B): flow is now 3 of 5.')
    expect(explainEvent({ type: 'flow_update', edgeId: 'e1', source: 'A', target: 'B', flow: 3, previousFlow: 2, capacity: 5 })).toBe(
      'Sent 1 more unit along edge e1 (A to B): flow is now 3 of 5.',
    )
    expect(explainEvent({ type: 'flow_update', edgeId: 'e1', source: 'A', target: 'B', flow: 1, previousFlow: 4, capacity: 5 })).toBe(
      'Pulled back 3 units on edge e1 (A to B), because the path used it in reverse: flow is now 1 of 5.',
    )
    expect(explainEvent(SAMPLES.augment_path)).toBe(
      'Found an augmenting path (A > B > C): it can carry 3 more units, so the total flow is now 3.',
    )
    expect(explainEvent({ type: 'augment_path', path: ['A', 'C'], bottleneck: 1, totalFlow: 1 })).toBe(
      'Found an augmenting path (A > C): it can carry 1 more unit, so the total flow is now 1.',
    )
    expect(explainEvent(SAMPLES.min_cut_found)).toBe(
      'Maximum flow reached: 5. The minimum cut separates { A, B } from the rest and crosses 2 edges.',
    )
    expect(explainEvent({ type: 'min_cut_found', sourceSide: ['A'], cutEdgeIds: ['e1'], capacity: 2 })).toBe(
      'Maximum flow reached: 2. The minimum cut separates { A } from the rest and crosses 1 edge.',
    )
  })

  it('explains where an edge falls in the finished trail', () => {
    expect(explainEvent(SAMPLES.trail_edge)).toBe('Placed edge e2 (B to C) as step 2 of 3 in the trail.')
    const labels: Record<string, string> = { B: 'Bee', C: 'Sea' }
    expect(explainEvent(SAMPLES.trail_edge, (id) => labels[id] ?? id)).toBe('Placed edge e2 (Bee to Sea) as step 2 of 3 in the trail.')
  })

  it('explains why a run finished without an answer, when the result carries a text reason', () => {
    expect(explainEvent({ type: 'finish', result: { reason: 'no Euler trail exists because 4 nodes have an odd number of edges' } })).toBe(
      'Finished: no Euler trail exists because 4 nodes have an odd number of edges.',
    )
    expect(explainEvent({ type: 'finish', result: { reason: 7 } })).toBe('Finished.') // only a text reason is used
    expect(explainEvent(SAMPLES.finish)).toBe('Finished.')
  })

  it('explains coloring a node, recoloring it, and taking a color back off while backtracking', () => {
    expect(explainEvent(SAMPLES.color_node)).toBe('Colored B with color 2.')
    expect(explainEvent({ type: 'color_node', nodeId: 'B', color: 3, previousColor: 2 })).toBe('Recolored B from color 2 to color 3.')
    expect(explainEvent({ type: 'color_node', nodeId: 'B', color: null, previousColor: 3 })).toBe(
      'Took color 3 back off B: nothing works from here, so the search backs up.',
    )
    expect(explainEvent({ type: 'color_node', nodeId: 'B', color: null, previousColor: null })).toBe('B has no color.')
  })

  it('explains PageRank passes: the equal start, each pass with its highest node, and the pass where the scores settle', () => {
    expect(explainEvent(SAMPLES.rank_update)).toBe('Started every node at the same score, 0.5000.')
    expect(explainEvent({ type: 'rank_update', iteration: 2, nodeIds: ['A', 'B'], ranks: [0.3, 0.7], change: 0.012, settled: false })).toBe(
      'Pass 2: the scores moved by 0.012000 in total; the highest is B (0.7000).',
    )
    expect(explainEvent({ type: 'rank_update', iteration: 9, nodeIds: ['A', 'B'], ranks: [0.5, 0.5], change: 0.0000004, settled: true })).toBe(
      'Pass 9: the scores moved by 0.000000 in total; the highest is A (0.5000). The scores have settled, so it stops.',
    )
    expect(explainEvent({ type: 'rank_update', iteration: 0, nodeIds: [], ranks: [], change: null, settled: false })).toBe('There are no nodes to score.')
  })

  it('explains placing a node in a community and moving it to another one', () => {
    expect(explainEvent(SAMPLES.assign_community)).toBe('Put B in community 2.')
    expect(explainEvent({ type: 'assign_community', nodeId: 'B', community: 3, previousCommunity: 2 })).toBe('Moved B from community 2 to community 3.')
    const labels: Record<string, string> = { B: 'Bee' }
    expect(explainEvent(SAMPLES.assign_community, (id) => labels[id] ?? id)).toBe('Put Bee in community 2.')
  })

  it('explains a finished layer of a subset dynamic program, with and without a reachable route', () => {
    expect(explainEvent(SAMPLES.subset_layer)).toBe('Solved every route through 2 of the 4 other nodes (6 combinations); the cheapest partial route costs 17.')
    expect(explainEvent({ type: 'subset_layer', size: 1, of: 1, subsets: 1, cheapest: 5 })).toBe(
      'Solved every route through 1 of the 1 other nodes (1 combination); the cheapest partial route costs 5.',
    )
    expect(explainEvent({ type: 'subset_layer', size: 3, of: 5, subsets: 10, cheapest: null })).toBe(
      'Solved every route through 3 of the 5 other nodes (10 combinations); none of them can be built from the available edges.',
    )
  })

  it('explains SCC, bridge, and articulation-point events', () => {
    expect(explainEvent(SAMPLES.scc_found)).toBe('Found a strongly connected component: { A, B }.')
    expect(explainEvent({ type: 'scc_found', nodeIds: ['A'] })).toBe('A forms its own strongly connected component.')
    expect(explainEvent(SAMPLES.bridge_found)).toBe(
      'Edge e1 (A — B) is a bridge: removing it would disconnect the graph.',
    )
    expect(explainEvent(SAMPLES.articulation_point_found)).toBe(
      'A is an articulation point: removing it would disconnect the graph.',
    )
  })
})
