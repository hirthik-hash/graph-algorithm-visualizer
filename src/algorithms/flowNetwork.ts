/**
 * Network flow engine (v2, Day 6): the residual graph and the augmenting-path
 * loop shared by every max-flow algorithm (Ford-Fulkerson and Edmonds-Karp
 * today, Dinic's later). An algorithm only chooses HOW to look for an
 * augmenting path; everything else lives here.
 *
 * Model: each edge's WEIGHT is its capacity (graphs without weights give every
 * edge capacity 1), the start node is the source and the goal node is the
 * sink. For every edge u -> v there are two "arcs" in the residual graph: a
 * forward arc u -> v with the spare capacity, and a backward arc v -> u whose
 * size is the flow currently on the edge (sending flow along it cancels flow).
 * Arcs are stored in twin pairs (index 2k is forward, 2k + 1 backward).
 * Self-loops never carry useful flow and get no arcs; negative capacities are
 * treated as 0.
 *
 * The loop: search for a path of arcs with spare capacity from source to
 * sink; if there is none the flow is maximum, otherwise push the bottleneck
 * (smallest spare capacity on the path) along it and repeat.
 *
 * Events: the path search uses the standard events (BFS shapes with structure
 * 'queue', DFS shapes with structure 'stack'). Only arcs that EXTEND the
 * search are narrated (relax_edge, then enqueue): arcs with no spare capacity
 * and arcs into nodes the search already reached are skipped silently, which
 * keeps one search to O(V) events instead of O(E) (a depth-first search on a
 * dense graph can need thousands of searches). relax_edge source/target are in
 * the direction the arc is walked, so a backward arc shows source and target
 * swapped relative to the stored edge (same convention as Kosaraju's pass 2
 * and Bidirectional Search). A found path is announced with augment_path and
 * then one flow_update per edge on it. The search stops the moment it reaches
 * the sink, so frontier highlighting can keep nodes from the last search. At
 * the end, min_cut_found reports the cut and finish carries
 * { maxFlow, augmentations, flows, minCut }. The last (failed) search reaches
 * exactly the nodes on the source side of a minimum cut.
 */
import type { AlgorithmRequirements } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import type { Graph } from '../model/graph'
import type { AlgorithmOptions } from '../engine/algorithm'

/** Shared by every max-flow algorithm: a directed graph with non-negative capacities, a source and a sink. */
export const MAX_FLOW_REQUIREMENTS: AlgorithmRequirements = {
  graphType: 'directed',
  weighted: true,
  nonNegativeWeights: true,
  startNode: true,
  goalNode: true,
}

export interface FlowArc {
  edgeId: string
  from: string
  to: string
  /** Spare capacity of this arc in the residual graph. */
  residual: number
  /** true for the arc that follows the edge as stored, false for its reverse. */
  forward: boolean
  /** Index of the edge in FlowNetwork.edges. */
  edge: number
}

export interface FlowEdge {
  id: string
  source: string
  target: string
  capacity: number
  /** Index of the forward arc, or -1 for a self-loop (no arcs). */
  forwardArc: number
}

export interface FlowNetwork {
  /** arcs[2k] and arcs[2k + 1] are the forward and backward arc of one edge. */
  arcs: FlowArc[]
  /** Node id -> indices of the arcs leaving it, in edge order. */
  outgoing: Map<string, number[]>
  edges: FlowEdge[]
}

export function buildFlowNetwork(graph: Graph): FlowNetwork {
  const arcs: FlowArc[] = []
  const outgoing = new Map<string, number[]>(graph.nodes.map((n) => [n.id, []]))
  const edges: FlowEdge[] = graph.edges.map((e, index) => {
    const capacity = Math.max(0, graph.weighted ? (e.weight ?? 1) : 1)
    let forwardArc = -1
    if (e.source !== e.target) {
      forwardArc = arcs.length
      arcs.push({ edgeId: e.id, from: e.source, to: e.target, residual: capacity, forward: true, edge: index })
      arcs.push({ edgeId: e.id, from: e.target, to: e.source, residual: 0, forward: false, edge: index })
      outgoing.get(e.source)?.push(forwardArc)
      outgoing.get(e.target)?.push(forwardArc + 1)
    }
    return { id: e.id, source: e.source, target: e.target, capacity, forwardArc }
  })
  return { arcs, outgoing, edges }
}

/** The flow currently on an edge: whatever has built up on its backward arc. */
export function flowOnEdge(network: FlowNetwork, edgeIndex: number): number {
  const edge = network.edges[edgeIndex]
  return edge.forwardArc < 0 ? 0 : network.arcs[edge.forwardArc + 1].residual
}

export interface PathSearchResult {
  /** Arc indices from source to sink, or null when no augmenting path exists. */
  path: number[] | null
  /** Every node the search reached (when path is null: the source side of a minimum cut). */
  reached: Set<string>
}

export type PathSearch = (network: FlowNetwork, source: string, sink: string, events: AlgorithmEvent[]) => PathSearchResult

function pathTo(network: FlowNetwork, parentArc: Map<string, number>, source: string, sink: string): number[] {
  const path: number[] = []
  for (let node = sink; node !== source; ) {
    const arcIndex = parentArc.get(node)
    if (arcIndex === undefined) break // cannot happen: every discovered node has a parent
    path.push(arcIndex)
    node = network.arcs[arcIndex].from
  }
  return path.reverse()
}

/** Breadth-first search for an augmenting path (fewest arcs first): Edmonds-Karp. */
export const breadthFirstPath: PathSearch = (network, source, sink, events) => {
  const discovered = new Set<string>([source])
  const parentArc = new Map<string, number>()
  const queue: string[] = [source]
  events.push({ type: 'enqueue', nodeId: source, structure: 'queue' })

  for (let head = 0; head < queue.length; head++) {
    const u = queue[head]
    events.push({ type: 'dequeue', nodeId: u, structure: 'queue' })
    events.push({ type: 'visit_node', nodeId: u })
    for (const arcIndex of network.outgoing.get(u) ?? []) {
      const arc = network.arcs[arcIndex]
      if (arc.residual <= 0 || discovered.has(arc.to)) continue
      events.push({ type: 'relax_edge', edgeId: arc.edgeId, source: arc.from, target: arc.to })
      discovered.add(arc.to)
      parentArc.set(arc.to, arcIndex)
      queue.push(arc.to)
      events.push({ type: 'enqueue', nodeId: arc.to, structure: 'queue', fromNodeId: u })
      if (arc.to === sink) return { path: pathTo(network, parentArc, source, sink), reached: discovered }
    }
    events.push({ type: 'mark_visited', nodeId: u })
  }
  return { path: null, reached: discovered }
}

interface Frame {
  nodeId: string
  next: number
}

/** Depth-first search for an augmenting path (iterative): Ford-Fulkerson. */
export const depthFirstPath: PathSearch = (network, source, sink, events) => {
  const visited = new Set<string>([source])
  const parentArc = new Map<string, number>()
  const frames: Frame[] = [{ nodeId: source, next: 0 }]
  events.push({ type: 'enqueue', nodeId: source, structure: 'stack' })
  events.push({ type: 'visit_node', nodeId: source })

  while (frames.length > 0) {
    const frame = frames[frames.length - 1]
    const arcIndices = network.outgoing.get(frame.nodeId) ?? []
    if (frame.next < arcIndices.length) {
      const arcIndex = arcIndices[frame.next++]
      const arc = network.arcs[arcIndex]
      if (arc.residual <= 0 || visited.has(arc.to)) continue
      events.push({ type: 'relax_edge', edgeId: arc.edgeId, source: arc.from, target: arc.to })
      visited.add(arc.to)
      parentArc.set(arc.to, arcIndex)
      events.push({ type: 'enqueue', nodeId: arc.to, structure: 'stack', fromNodeId: frame.nodeId })
      events.push({ type: 'visit_node', nodeId: arc.to })
      if (arc.to === sink) return { path: pathTo(network, parentArc, source, sink), reached: visited }
      frames.push({ nodeId: arc.to, next: 0 })
    } else {
      frames.pop()
      events.push({ type: 'dequeue', nodeId: frame.nodeId, structure: 'stack' })
      events.push({ type: 'mark_visited', nodeId: frame.nodeId })
    }
  }
  return { path: null, reached: visited }
}

/** Most augmenting paths one run may use before giving up, so huge capacities cannot exhaust memory. */
export const MAX_AUGMENTATIONS = 20000

/** Runs a complete max-flow computation with the given path search and returns its events. */
export function runMaxFlow(
  graph: Graph,
  options: AlgorithmOptions,
  search: PathSearch,
  label: string,
  maxAugmentations: number = MAX_AUGMENTATIONS,
): AlgorithmEvent[] {
  const source = options.startNodeId
  const sink = options.goalNodeId
  const exists = (id: string | undefined): id is string => id !== undefined && graph.nodes.some((n) => n.id === id)
  if (!exists(source)) {
    throw new Error(`${label} needs a start (source) node that exists in the graph (got ${String(source)})`)
  }
  if (!exists(sink)) {
    throw new Error(`${label} needs a goal (sink) node that exists in the graph (got ${String(sink)})`)
  }

  const network = buildFlowNetwork(graph)
  const events: AlgorithmEvent[] = []
  const flowsOf = (): Record<string, number> => {
    const flows: Record<string, number> = {}
    network.edges.forEach((edge, index) => {
      flows[edge.id] = flowOnEdge(network, index)
    })
    return flows
  }

  if (source === sink) {
    // Nothing to send from a node to itself.
    events.push({ type: 'finish', result: { maxFlow: 0, augmentations: 0, flows: flowsOf(), minCut: null } })
    return events
  }

  let totalFlow = 0
  let augmentations = 0
  let reachable = new Set<string>([source])
  for (;;) {
    const { path, reached } = search(network, source, sink, events)
    if (path === null) {
      reachable = reached
      break
    }
    if (augmentations >= maxAugmentations) {
      throw new Error(
        `${label} stopped after ${maxAugmentations} augmenting paths without reaching the maximum flow. ` +
          'Capacities this large need a smarter path choice (try Edmonds-Karp) or a smaller graph.',
      )
    }
    const bottleneck = Math.min(...path.map((arcIndex) => network.arcs[arcIndex].residual))
    totalFlow += bottleneck
    augmentations++
    events.push({
      type: 'augment_path',
      path: [source, ...path.map((arcIndex) => network.arcs[arcIndex].to)],
      bottleneck,
      totalFlow,
    })
    for (const arcIndex of path) {
      const arc = network.arcs[arcIndex]
      const edge = network.edges[arc.edge]
      const previousFlow = flowOnEdge(network, arc.edge)
      arc.residual -= bottleneck
      network.arcs[arcIndex ^ 1].residual += bottleneck
      events.push({
        type: 'flow_update',
        edgeId: edge.id,
        source: edge.source,
        target: edge.target,
        flow: flowOnEdge(network, arc.edge),
        previousFlow,
        capacity: edge.capacity,
      })
    }
  }

  // The failed last search reached exactly the source side of a minimum cut.
  const sourceSide = graph.nodes.filter((n) => reachable.has(n.id)).map((n) => n.id)
  const cutEdges = network.edges.filter((e) => e.capacity > 0 && reachable.has(e.source) && !reachable.has(e.target))
  const minCut = {
    sourceSide,
    cutEdgeIds: cutEdges.map((e) => e.id),
    capacity: cutEdges.reduce((sum, e) => sum + e.capacity, 0),
  }
  events.push({ type: 'min_cut_found', ...minCut })
  events.push({ type: 'finish', result: { maxFlow: totalFlow, augmentations, flows: flowsOf(), minCut } })
  return events
}
