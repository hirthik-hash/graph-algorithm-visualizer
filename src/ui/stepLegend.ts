/**
 * The colour key under the canvas (UI phase 3): only the marks that the current
 * run actually uses, read from its events. The kind names the CSS swatch.
 */
import type { AlgorithmEvent, AlgorithmEventType } from '../engine/events'

export interface LegendEntry {
  kind: string
  label: string
}

const ENTRIES: { type: AlgorithmEventType; kind: string; label: string }[] = [
  { type: 'visit_node', kind: 'active', label: 'Being processed' },
  { type: 'enqueue', kind: 'frontier', label: 'Waiting in line' },
  { type: 'mark_visited', kind: 'visited', label: 'Finished' },
  { type: 'relax_edge', kind: 'examined edge', label: 'Edge being looked at' },
  { type: 'add_to_mst', kind: 'mst edge', label: 'In the spanning tree' },
  { type: 'reject_edge', kind: 'rejected edge', label: 'Rejected' },
  { type: 'matrix_update', kind: 'waypoint', label: 'Current waypoint' },
  { type: 'scc_found', kind: 'scc', label: 'In a found component' },
  { type: 'bridge_found', kind: 'bridge edge', label: 'Bridge' },
  { type: 'articulation_point_found', kind: 'articulation', label: 'Articulation point' },
  { type: 'flow_update', kind: 'flowing edge', label: 'Carrying flow' },
  { type: 'min_cut_found', kind: 'cut edge', label: 'Minimum cut' },
  { type: 'trail_edge', kind: 'trail edge', label: 'On the trail, numbered in order' },
  { type: 'color_node', kind: 'numbered', label: 'Number and fill = colour' },
  { type: 'assign_community', kind: 'numbered', label: 'Number and fill = community' },
]

export function legendFor(events: readonly AlgorithmEvent[]): LegendEntry[] {
  const used = new Set(events.map((event) => event.type))
  const legend = ENTRIES.filter((e) => used.has(e.type)).map(({ kind, label }) => ({ kind, label }))
  // A full edge has its own colour, so it gets its own line when the run fills one.
  if (events.some((e) => e.type === 'flow_update' && e.flow === e.capacity)) {
    legend.push({ kind: 'saturated edge', label: 'Full' })
  }
  return legend
}
