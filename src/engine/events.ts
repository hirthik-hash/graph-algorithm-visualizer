/**
 * Algorithm events (Day 5).
 *
 * An algorithm does not draw anything. It runs to completion on a graph and
 * returns an ordered list of AlgorithmEvents describing what it did. Everything
 * else (playback, highlighting, plain-English explanations, comparison tables,
 * quizzes) is derived from that list. That is what makes each new algorithm
 * cheap: it only has to emit events.
 *
 * Rules for events:
 *  - Plain JSON only (no Map/Set/Infinity/undefined-as-value). Traces will be
 *    exported and shared later, and Infinity does not survive JSON, so
 *    "distance not known yet / infinite" is written as null.
 *  - Ids only (node ids, edge ids). Never object references into the graph.
 *  - Describe what HAPPENED, not how to draw it. Rendering lives in the UI.
 */

/**
 * Bump when an existing event's shape changes in a breaking way. Saved or
 * shared traces (Day 22 export) can then be recognised as old or unsupported.
 * Adding a NEW event type is not breaking.
 */
export const EVENT_SCHEMA_VERSION = 1 as const

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue }

/** The frontier data structure an algorithm is using. Lets one explainer say "queue" or "stack" without knowing which algorithm ran. */
export type FrontierStructure = 'queue' | 'stack' | 'priority_queue'

/** The algorithm starts processing this node (e.g. the node just taken off the frontier). */
export interface VisitNodeEvent {
  type: 'visit_node'
  nodeId: string
}

/** A node was added to the frontier. */
export interface EnqueueEvent {
  type: 'enqueue'
  nodeId: string
  structure: FrontierStructure
  /** The node whose neighbour this is, when there is one (the start node has none). */
  fromNodeId?: string
  /** Priority used by a priority queue (a distance, or distance + heuristic). */
  priority?: number
}

/** A node was taken off the frontier. */
export interface DequeueEvent {
  type: 'dequeue'
  nodeId: string
  structure: FrontierStructure
}

/**
 * An edge is being examined. `source`/`target` are in the direction the
 * algorithm traversed it, which for an undirected edge may be the reverse of
 * how it is stored.
 */
export interface RelaxEdgeEvent {
  type: 'relax_edge'
  edgeId: string
  source: string
  target: string
  weight?: number
}

/** A node's best-known distance changed. null means "infinite / not reached yet". */
export interface UpdateDistanceEvent {
  type: 'update_distance'
  nodeId: string
  distance: number
  previousDistance: number | null
  /** The node we arrived from, when the algorithm tracks predecessors. */
  viaNodeId?: string
}

/** A node is finished: the algorithm will not process it again. */
export interface MarkVisitedEvent {
  type: 'mark_visited'
  nodeId: string
}

/** A negative-weight cycle was found; `edgeId` is an edge that could still be relaxed. */
export interface NegativeCycleDetectedEvent {
  type: 'negative_cycle_detected'
  edgeId: string
}

/** An edge was accepted into the spanning tree / forest (Prim's, Kruskal's). */
export interface AddToMstEvent {
  type: 'add_to_mst'
  edgeId: string
  source: string
  target: string
  weight?: number
}

/** Why an edge was refused. Only one reason so far; new reasons extend this union. */
export type RejectReason = 'would_form_cycle'

/** An edge was considered and refused (Kruskal's shows every rejection, with its reason). */
export interface RejectEdgeEvent {
  type: 'reject_edge'
  edgeId: string
  source: string
  target: string
  weight?: number
  reason: RejectReason
}

/** A group of nodes forming one strongly connected component (Tarjan's SCC), reported the moment it's fully identified. */
export interface SccFoundEvent {
  type: 'scc_found'
  nodeIds: string[]
}

/** An edge whose removal would disconnect the graph (a bridge), found during a bridges/articulation-points DFS. */
export interface BridgeFoundEvent {
  type: 'bridge_found'
  edgeId: string
  source: string
  target: string
}

/** A node whose removal would disconnect the graph (an articulation point / cut vertex). */
export interface ArticulationPointFoundEvent {
  type: 'articulation_point_found'
  nodeId: string
}

/**
 * A snapshot of an all-pairs distance matrix (Floyd-Warshall). One event per
 * waypoint node, NOT one per cell: a per-cell event would be O(n^3) events.
 * `null` in the matrix means "no path" (infinity). `nodeIds` gives the row and
 * column order, so the event is self-contained. `waypointNodeId` is the node
 * just allowed as an intermediate stop (absent on the initial matrix), and
 * `changed` lists the [row, column] cells that improved in this snapshot.
 */
export interface MatrixUpdateEvent {
  type: 'matrix_update'
  nodeIds: string[]
  matrix: (number | null)[][]
  waypointNodeId?: string
  changed: [number, number][]
}

/**
 * An edge's flow changed (network flow algorithms). flow is the flow on the
 * edge after the change and previousFlow the flow before it; a LOWER flow
 * means the augmenting path went through the edge in reverse and pulled flow
 * back. source/target are the edge as stored. The capacity is the edge's
 * weight, which flow algorithms treat as its capacity.
 */
export interface FlowUpdateEvent {
  type: 'flow_update'
  edgeId: string
  source: string
  target: string
  flow: number
  previousFlow: number
  capacity: number
}

/**
 * An augmenting path from the source to the sink was found and flow was pushed
 * along it. path lists the node ids in order, bottleneck is the amount pushed
 * (the smallest spare capacity along the path) and totalFlow is the flow from
 * source to sink after this push. Its flow_update events follow it.
 */
export interface AugmentPathEvent {
  type: 'augment_path'
  path: string[]
  bottleneck: number
  totalFlow: number
}

/**
 * The maximum flow is final, and so is the minimum cut: sourceSide is every
 * node still reachable from the source in the residual graph, cutEdgeIds are
 * the edges leading out of that side (all full), and capacity is their total,
 * which equals the maximum flow.
 */
export interface MinCutFoundEvent {
  type: 'min_cut_found'
  sourceSide: string[]
  cutEdgeIds: string[]
  capacity: number
}

/**
 * An edge was placed into the trail (or tour) being built, for example an
 * Euler trail. position is the edge's 1-based place in the FINAL trail and
 * length is how many edges the final trail has, so edges can be announced in
 * the order an algorithm finishes them even when that is not the order they
 * are walked. source/target are in the direction the trail walks the edge,
 * which may be the reverse of how it is stored.
 */
export interface TrailEdgeEvent {
  type: 'trail_edge'
  edgeId: string
  source: string
  target: string
  position: number
  length: number
}

/**
 * A node's color changed (graph coloring). color is the node's new color
 * number (1, 2, 3, ...), or null when its color was taken back off while
 * backtracking; previousColor is the color it had before (null if it had
 * none). Colors are just numbers: the canvas maps them to a palette and also
 * prints the number, so the meaning never depends on the palette.
 */
export interface ColorNodeEvent {
  type: 'color_node'
  nodeId: string
  color: number | null
  previousColor: number | null
}

/**
 * One pass of an iterative scoring algorithm such as PageRank. iteration 0 is
 * the starting guess (every node equal) and 1, 2, ... are the passes after it.
 * nodeIds and ranks line up (ranks[i] belongs to nodeIds[i]) and the scores add
 * up to 1. change is how much the scores moved in this pass (the sum of the
 * absolute differences from the pass before), or null for the starting guess;
 * settled is true on the pass whose change fell below the stopping tolerance,
 * the last one.
 */
export interface RankUpdateEvent {
  type: 'rank_update'
  iteration: number
  nodeIds: string[]
  ranks: number[]
  change: number | null
  settled: boolean
}

/**
 * A node was placed in a community (community detection), or moved to another
 * one. community is the community's number (1, 2, 3, ...); previousCommunity is
 * the one the node was in before (null the first time it is placed). The canvas
 * colors communities from the same palette as graph coloring and always prints
 * the number too, so the meaning never depends on the colors.
 */
export interface AssignCommunityEvent {
  type: 'assign_community'
  nodeId: string
  community: number
  previousCommunity: number | null
}

/**
 * One layer of a subset dynamic program finished (Held-Karp). The table is far
 * too large to narrate cell by cell, so each layer is reported as a whole:
 * size is how many of the other nodes the routes in this layer have visited,
 * of is how many other nodes there are in all, subsets is how many different
 * combinations of that size were solved, and cheapest is the cost of the
 * cheapest partial route among them (null when none can be built from the
 * available edges).
 */
export interface SubsetLayerEvent {
  type: 'subset_layer'
  size: number
  of: number
  subsets: number
  cheapest: number | null
}

/** The algorithm is done. `result` carries algorithm-specific outputs (JSON only). */
export interface FinishEvent {
  type: 'finish'
  result: { [key: string]: JsonValue }
}

export type AlgorithmEvent =
  | VisitNodeEvent
  | EnqueueEvent
  | DequeueEvent
  | RelaxEdgeEvent
  | UpdateDistanceEvent
  | MarkVisitedEvent
  | NegativeCycleDetectedEvent
  | MatrixUpdateEvent
  | AddToMstEvent
  | RejectEdgeEvent
  | SccFoundEvent
  | BridgeFoundEvent
  | ArticulationPointFoundEvent
  | FlowUpdateEvent
  | AugmentPathEvent
  | MinCutFoundEvent
  | TrailEdgeEvent
  | ColorNodeEvent
  | RankUpdateEvent
  | AssignCommunityEvent
  | SubsetLayerEvent
  | FinishEvent

export type AlgorithmEventType = AlgorithmEvent['type']

/**
 * Typed as a Record so that adding a new event type to the union above without
 * listing it here is a COMPILE error. EVENT_TYPES is derived from it, so any
 * code that needs "every event type" (tests, explainers, exhaustive UI maps)
 * can never silently miss a new one.
 */
const EVENT_TYPE_SET: Record<AlgorithmEventType, true> = {
  visit_node: true,
  enqueue: true,
  dequeue: true,
  relax_edge: true,
  update_distance: true,
  mark_visited: true,
  negative_cycle_detected: true,
  matrix_update: true,
  add_to_mst: true,
  reject_edge: true,
  scc_found: true,
  bridge_found: true,
  articulation_point_found: true,
  flow_update: true,
  augment_path: true,
  min_cut_found: true,
  trail_edge: true,
  color_node: true,
  rank_update: true,
  assign_community: true,
  subset_layer: true,
  finish: true,
}

export const EVENT_TYPES = Object.keys(EVENT_TYPE_SET) as AlgorithmEventType[]
