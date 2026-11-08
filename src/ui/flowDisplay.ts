/**
 * Flow display helpers (v2, Day 7): turn the flow that computeHighlights
 * tracked for an edge into the text and the style the canvas shows. They are
 * pure functions so they can be unit-tested without a browser.
 *
 * An edge a flow run has touched shows "flow/capacity" (for example 2/3)
 * instead of its plain weight, so the weight you edit and the capacity the
 * run used stay the same number. An edge that carries flow is drawn in a
 * "flowing" style, and a full edge (flow equal to capacity) in a "saturated"
 * style. An edge that was pushed and then pulled back to 0 still shows 0/c but
 * is drawn plainly.
 */
import type { EdgeFlow } from '../engine/highlights'

export type FlowEdgeState = 'none' | 'flowing' | 'saturated'

/** Whole numbers print bare; anything else keeps two decimal places (capacities are normally integers). */
function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2)
}

/** "flow/capacity" for an edge a flow run has touched, or undefined to keep showing the plain weight. */
export function flowLabel(edgeFlow: EdgeFlow | undefined): string | undefined {
  return edgeFlow === undefined ? undefined : `${fmt(edgeFlow.flow)}/${fmt(edgeFlow.capacity)}`
}

/** 'saturated' when the edge is full, 'flowing' when it carries some flow, otherwise 'none'. */
export function flowEdgeState(edgeFlow: EdgeFlow | undefined): FlowEdgeState {
  if (edgeFlow === undefined || edgeFlow.flow <= 0) return 'none'
  return edgeFlow.flow >= edgeFlow.capacity ? 'saturated' : 'flowing'
}
