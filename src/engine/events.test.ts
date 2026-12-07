import { describe, expect, it } from 'vitest'
import { EVENT_SCHEMA_VERSION, EVENT_TYPES } from './events'
import type { AlgorithmEvent } from './events'

// Typed as a Record so this file also fails to COMPILE if a new event type is
// added without a sample here.
const SAMPLES: Record<AlgorithmEvent['type'], AlgorithmEvent> = {
  visit_node: { type: 'visit_node', nodeId: 'A' },
  enqueue: { type: 'enqueue', nodeId: 'B', structure: 'priority_queue', fromNodeId: 'A', priority: 4 },
  dequeue: { type: 'dequeue', nodeId: 'B', structure: 'queue' },
  relax_edge: { type: 'relax_edge', edgeId: 'e1', source: 'A', target: 'B', weight: 3 },
  update_distance: { type: 'update_distance', nodeId: 'B', distance: 3, previousDistance: null, viaNodeId: 'A' },
  mark_visited: { type: 'mark_visited', nodeId: 'B' },
  negative_cycle_detected: { type: 'negative_cycle_detected', edgeId: 'e2' },
  matrix_update: {
    type: 'matrix_update',
    nodeIds: ['A', 'B'],
    matrix: [
      [0, 3],
      [null, 0],
    ],
    waypointNodeId: 'A',
    changed: [[0, 1]],
  },
  add_to_mst: { type: 'add_to_mst', edgeId: 'e1', source: 'A', target: 'B', weight: 2 },
  reject_edge: { type: 'reject_edge', edgeId: 'e3', source: 'A', target: 'C', weight: 5, reason: 'would_form_cycle' },
  scc_found: { type: 'scc_found', nodeIds: ['A', 'B'] },
  bridge_found: { type: 'bridge_found', edgeId: 'e1', source: 'A', target: 'B' },
  articulation_point_found: { type: 'articulation_point_found', nodeId: 'A' },
  flow_update: { type: 'flow_update', edgeId: 'e1', source: 'A', target: 'B', flow: 3, previousFlow: 0, capacity: 5 },
  augment_path: { type: 'augment_path', path: ['A', 'B', 'C'], bottleneck: 3, totalFlow: 3 },
  min_cut_found: { type: 'min_cut_found', sourceSide: ['A'], cutEdgeIds: ['e1'], capacity: 5 },
  trail_edge: { type: 'trail_edge', edgeId: 'e2', source: 'B', target: 'C', position: 2, length: 3 },
  color_node: { type: 'color_node', nodeId: 'B', color: 2, previousColor: null },
  rank_update: { type: 'rank_update', iteration: 0, nodeIds: ['A', 'B'], ranks: [0.5, 0.5], change: null, settled: false },
  assign_community: { type: 'assign_community', nodeId: 'B', community: 2, previousCommunity: null },
  subset_layer: { type: 'subset_layer', size: 2, of: 4, subsets: 6, cheapest: 17 },
  finish: { type: 'finish', result: { hasCycle: false, order: ['A', 'B'], nested: { ok: true } } },
}

describe('algorithm events', () => {
  it('starts at schema version 1', () => {
    expect(EVENT_SCHEMA_VERSION).toBe(1)
  })

  it('lists every event type, derived from the union', () => {
    expect([...EVENT_TYPES].sort()).toEqual(
      [
        'add_to_mst',
        'dequeue',
        'enqueue',
        'finish',
        'mark_visited',
        'matrix_update',
        'negative_cycle_detected',
        'reject_edge',
        'scc_found',
        'bridge_found',
        'articulation_point_found',
        'flow_update',
        'augment_path',
        'min_cut_found',
        'trail_edge',
        'color_node',
        'rank_update',
        'assign_community',
        'subset_layer',
        'relax_edge',
        'update_distance',
        'visit_node',
      ].sort(),
    )
  })

  it('has a sample for every event type, and each sample matches its key', () => {
    for (const type of EVENT_TYPES) {
      expect(SAMPLES[type].type).toBe(type)
    }
  })

  it('every event survives a JSON round trip unchanged (traces must be exportable)', () => {
    for (const type of EVENT_TYPES) {
      const event = SAMPLES[type]
      expect(JSON.parse(JSON.stringify(event))).toEqual(event)
    }
  })
})
