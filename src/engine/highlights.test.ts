import { describe, expect, it } from 'vitest'
import { bfsAlgorithm } from '../algorithms/bfs'
import { dfsAlgorithm } from '../algorithms/dfs'
import { addEdge, addNode, createGraph } from '../model/graph'
import { computeHighlights } from './highlights'
import type { AlgorithmEvent } from './events'

describe('computeHighlights', () => {
  it('is empty before any events', () => {
    const h = computeHighlights([])
    expect([...h.visited]).toEqual([])
    expect([...h.frontier]).toEqual([])
    expect(h.active).toBeNull()
    expect(h.examinedEdgeId).toBeNull()
  })

  it('tracks the frontier: enqueue adds, dequeue removes', () => {
    const events: AlgorithmEvent[] = [
      { type: 'enqueue', nodeId: 'A', structure: 'queue' },
      { type: 'enqueue', nodeId: 'B', structure: 'queue', fromNodeId: 'A' },
      { type: 'dequeue', nodeId: 'A', structure: 'queue' },
    ]
    expect([...computeHighlights(events).frontier]).toEqual(['B'])
  })

  it('makes a node active on visit_node and visited (not active) on mark_visited', () => {
    const visit: AlgorithmEvent[] = [{ type: 'visit_node', nodeId: 'A' }]
    expect(computeHighlights(visit).active).toBe('A')
    const done: AlgorithmEvent[] = [...visit, { type: 'mark_visited', nodeId: 'A' }]
    const h = computeHighlights(done)
    expect(h.active).toBeNull()
    expect([...h.visited]).toEqual(['A'])
  })

  it('returns to the parent as active after a nested (DFS-style) child finishes', () => {
    const events: AlgorithmEvent[] = [
      { type: 'visit_node', nodeId: 'A' },
      { type: 'visit_node', nodeId: 'B' },
    ]
    expect(computeHighlights(events).active).toBe('B')
    expect(computeHighlights([...events, { type: 'mark_visited', nodeId: 'B' }]).active).toBe('A')
  })

  it('reports an examined edge only while the latest event is a relax_edge', () => {
    const relax: AlgorithmEvent = { type: 'relax_edge', edgeId: 'e3', source: 'A', target: 'B' }
    expect(computeHighlights([relax]).examinedEdgeId).toBe('e3')
    expect(computeHighlights([relax, { type: 'visit_node', nodeId: 'B' }]).examinedEdgeId).toBeNull()
  })

  it('works on real BFS and DFS runs: everything reachable ends visited, nothing left active or queued', () => {
    let g = createGraph()
    for (const id of ['A', 'B', 'C', 'D']) g = addNode(g, { id })
    g = addEdge(g, { id: 'e1', source: 'A', target: 'B' })
    g = addEdge(g, { id: 'e2', source: 'A', target: 'C' })
    g = addEdge(g, { id: 'e3', source: 'B', target: 'D' })
    for (const algorithm of [bfsAlgorithm, dfsAlgorithm]) {
      const h = computeHighlights(algorithm.run(g, { startNodeId: 'A' }))
      expect([...h.visited].sort()).toEqual(['A', 'B', 'C', 'D'])
      expect(h.frontier.size).toBe(0)
      expect(h.active).toBeNull()
    }
  })

  it('tracks the latest known distance per node (Day 7)', () => {
    const events: AlgorithmEvent[] = [
      { type: 'update_distance', nodeId: 'A', distance: 0, previousDistance: null },
      { type: 'update_distance', nodeId: 'B', distance: 9, previousDistance: null, viaNodeId: 'A' },
      { type: 'update_distance', nodeId: 'B', distance: 4, previousDistance: 9, viaNodeId: 'C' },
    ]
    const d = computeHighlights(events).distances
    expect(d.get('A')).toBe(0)
    expect(d.get('B')).toBe(4) // the later update wins
    expect(d.has('C')).toBe(false) // never reached: absent, not Infinity
  })

  it('shows earlier distances again when you step backwards (it is recomputed from the prefix)', () => {
    const events: AlgorithmEvent[] = [
      { type: 'update_distance', nodeId: 'B', distance: 9, previousDistance: null },
      { type: 'update_distance', nodeId: 'B', distance: 4, previousDistance: 9 },
    ]
    expect(computeHighlights(events.slice(0, 1)).distances.get('B')).toBe(9)
    expect(computeHighlights(events.slice(0, 0)).distances.has('B')).toBe(false)
  })

  it('keeps the latest matrix snapshot and its waypoint (Floyd-Warshall)', () => {
    const first: AlgorithmEvent = { type: 'matrix_update', nodeIds: ['A', 'B'], matrix: [[0, 5], [null, 0]], changed: [] }
    const second: AlgorithmEvent = {
      type: 'matrix_update',
      nodeIds: ['A', 'B'],
      matrix: [[0, 3], [null, 0]],
      waypointNodeId: 'A',
      changed: [[0, 1]],
    }
    const initial = computeHighlights([first])
    expect(initial.matrix).toBe(first)
    expect(initial.waypoint).toBeNull()
    const later = computeHighlights([first, second])
    expect(later.matrix).toBe(second)
    expect(later.waypoint).toBe('A')
    expect(computeHighlights([]).matrix).toBeNull()
  })

  it('collects accepted and rejected spanning-tree edges', () => {
    const events: AlgorithmEvent[] = [
      { type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'reject_edge', edgeId: 'e3', source: 'A', target: 'C', reason: 'would_form_cycle' },
      { type: 'add_to_mst', edgeId: 'e2', source: 'B', target: 'C' },
    ]
    const h = computeHighlights(events)
    expect([...h.mstEdges]).toEqual(['e1', 'e2'])
    expect([...h.rejectedEdges]).toEqual(['e3'])
  })

  it('only counts edges up to the current step (so stepping back un-highlights them)', () => {
    const events: AlgorithmEvent[] = [
      { type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'add_to_mst', edgeId: 'e2', source: 'B', target: 'C' },
    ]
    expect([...computeHighlights(events.slice(0, 1)).mstEdges]).toEqual(['e1'])
    expect(computeHighlights([]).mstEdges.size).toBe(0)
  })

  it('tracks every node placed into some found SCC, across multiple scc_found events', () => {
    const events: AlgorithmEvent[] = [
      { type: 'scc_found', nodeIds: ['A', 'B'] },
      { type: 'scc_found', nodeIds: ['C'] },
    ]
    expect([...computeHighlights(events).sccMembers].sort()).toEqual(['A', 'B', 'C'])
    expect([...computeHighlights(events.slice(0, 1)).sccMembers].sort()).toEqual(['A', 'B'])
  })

  it('tracks the latest flow and capacity on each edge (network flow), and shows earlier flows again when stepping back', () => {
    const events: AlgorithmEvent[] = [
      { type: 'flow_update', edgeId: 'e1', source: 'S', target: 'A', flow: 2, previousFlow: 0, capacity: 3 },
      { type: 'flow_update', edgeId: 'e2', source: 'A', target: 'T', flow: 2, previousFlow: 0, capacity: 2 },
      { type: 'flow_update', edgeId: 'e1', source: 'S', target: 'A', flow: 3, previousFlow: 2, capacity: 3 },
    ]
    const h = computeHighlights(events)
    expect(h.edgeFlows.get('e1')).toEqual({ flow: 3, capacity: 3 }) // the later update wins
    expect(h.edgeFlows.get('e2')).toEqual({ flow: 2, capacity: 2 })
    expect(h.edgeFlows.has('e9')).toBe(false) // never touched: absent
    expect(computeHighlights(events.slice(0, 1)).edgeFlows.get('e1')).toEqual({ flow: 2, capacity: 3 })
    expect(computeHighlights([]).edgeFlows.size).toBe(0)
  })

  it('reports the total flow from the latest augmenting path, and null before any', () => {
    const events: AlgorithmEvent[] = [
      { type: 'augment_path', path: ['S', 'A', 'T'], bottleneck: 2, totalFlow: 2 },
      { type: 'augment_path', path: ['S', 'B', 'T'], bottleneck: 3, totalFlow: 5 },
    ]
    expect(computeHighlights([]).totalFlow).toBeNull()
    expect(computeHighlights(events.slice(0, 1)).totalFlow).toBe(2)
    expect(computeHighlights(events).totalFlow).toBe(5)
  })

  it('reports the updated edge only while the latest event is a flow_update', () => {
    const update: AlgorithmEvent = { type: 'flow_update', edgeId: 'e4', source: 'A', target: 'B', flow: 1, previousFlow: 0, capacity: 2 }
    expect(computeHighlights([update]).updatedEdgeId).toBe('e4')
    expect(computeHighlights([update, { type: 'visit_node', nodeId: 'A' }]).updatedEdgeId).toBeNull()
    expect(computeHighlights([]).updatedEdgeId).toBeNull()
  })

  it('collects the minimum cut edges and source side, and drops them when stepping back before it', () => {
    const events: AlgorithmEvent[] = [
      { type: 'visit_node', nodeId: 'S' },
      { type: 'min_cut_found', sourceSide: ['S', 'A'], cutEdgeIds: ['e2', 'e5'], capacity: 4 },
    ]
    const h = computeHighlights(events)
    expect([...h.cutEdges].sort()).toEqual(['e2', 'e5'])
    expect([...h.cutSourceSide].sort()).toEqual(['A', 'S'])
    expect(computeHighlights(events.slice(0, 1)).cutEdges.size).toBe(0)
    expect(computeHighlights([]).cutSourceSide.size).toBe(0)
  })

  it('tracks the position of each edge placed into a trail, and drops them when stepping back', () => {
    const events: AlgorithmEvent[] = [
      { type: 'trail_edge', edgeId: 'e3', source: 'C', target: 'A', position: 3, length: 3 },
      { type: 'trail_edge', edgeId: 'e1', source: 'A', target: 'B', position: 1, length: 3 },
    ]
    const h = computeHighlights(events)
    expect(h.trailEdges.get('e3')).toBe(3) // edges can arrive out of order: the position is the final one
    expect(h.trailEdges.get('e1')).toBe(1)
    expect(h.trailEdges.has('e2')).toBe(false)
    expect(computeHighlights(events.slice(0, 1)).trailEdges.size).toBe(1)
    expect(computeHighlights([]).trailEdges.size).toBe(0)
  })

  it('tracks the current color of each node, forgets it when the color is taken back off, and drops it when stepping back', () => {
    const events: AlgorithmEvent[] = [
      { type: 'color_node', nodeId: 'A', color: 1, previousColor: null },
      { type: 'color_node', nodeId: 'B', color: 2, previousColor: null },
      { type: 'color_node', nodeId: 'B', color: 3, previousColor: 2 },
      { type: 'color_node', nodeId: 'A', color: null, previousColor: 1 },
    ]
    const h = computeHighlights(events)
    expect(h.nodeColors.get('B')).toBe(3) // a recolor replaces the color
    expect(h.nodeColors.has('A')).toBe(false) // taken back off
    expect(computeHighlights(events.slice(0, 2)).nodeColors.get('A')).toBe(1)
    expect(computeHighlights([]).nodeColors.size).toBe(0)
  })

  it('tracks the latest PageRank scores and pass, and shows earlier passes again when stepping back', () => {
    const events: AlgorithmEvent[] = [
      { type: 'rank_update', iteration: 0, nodeIds: ['A', 'B'], ranks: [0.5, 0.5], change: null, settled: false },
      { type: 'rank_update', iteration: 1, nodeIds: ['A', 'B'], ranks: [0.3, 0.7], change: 0.4, settled: false },
    ]
    const h = computeHighlights(events)
    expect(h.nodeRanks.get('B')).toBe(0.7)
    expect(h.rankIteration).toBe(1)
    expect(computeHighlights(events.slice(0, 1)).nodeRanks.get('A')).toBe(0.5)
    const empty = computeHighlights([])
    expect(empty.nodeRanks.size).toBe(0)
    expect(empty.rankIteration).toBeNull()
  })

  it('tracks which community each node is in (the latest move wins), and forgets later moves when stepping back', () => {
    const events: AlgorithmEvent[] = [
      { type: 'assign_community', nodeId: 'A', community: 1, previousCommunity: null },
      { type: 'assign_community', nodeId: 'B', community: 2, previousCommunity: null },
      { type: 'assign_community', nodeId: 'A', community: 2, previousCommunity: 1 },
    ]
    const h = computeHighlights(events)
    expect(h.nodeCommunities.get('A')).toBe(2)
    expect(h.nodeCommunities.get('B')).toBe(2)
    expect(computeHighlights(events.slice(0, 2)).nodeCommunities.get('A')).toBe(1)
    expect(computeHighlights([]).nodeCommunities.size).toBe(0)
  })

  it('tracks found bridges and articulation points', () => {
    const events: AlgorithmEvent[] = [
      { type: 'bridge_found', edgeId: 'e1', source: 'A', target: 'B' },
      { type: 'articulation_point_found', nodeId: 'B' },
    ]
    expect([...computeHighlights(events).bridgeEdges]).toEqual(['e1'])
    expect([...computeHighlights(events).articulationPoints]).toEqual(['B'])
    expect(computeHighlights([]).bridgeEdges.size).toBe(0)
    expect(computeHighlights([]).articulationPoints.size).toBe(0)
  })
})
