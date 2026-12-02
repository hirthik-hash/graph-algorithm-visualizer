/**
 * Hierholzer's Euler trails (v2, Day 10): find a walk that uses EVERY edge
 * exactly once (not every vertex: that would be a Hamiltonian path). If it
 * ends where it began it is an Euler CIRCUIT, otherwise an Euler PATH.
 *
 * Whether one exists is decided first, by degree counting plus connectivity:
 *   - undirected: 0 nodes with an odd number of edges gives a circuit, exactly
 *     2 gives a path (it must run between those two nodes), anything else
 *     gives none (a self-loop counts twice at its node);
 *   - directed: every node must have as many edges leaving as arriving for a
 *     circuit; for a path exactly one node may have one more leaving (where it
 *     starts) and exactly one one more arriving (where it ends);
 *   - either way all the edges must lie in one connected piece (direction is
 *     ignored for that check).
 * When there is none, the run only reports why: finish.result.reason.
 *
 * Start node: a path has its start decided by the degrees (an undirected path
 * may start at either odd node; options.startNodeId picks one). A circuit may
 * start anywhere: options.startNodeId if that node has edges, else the first
 * node that does.
 *
 * The algorithm (iterative, so a long trail cannot overflow the call stack):
 * keep a stack of the walk so far. Repeatedly follow any unused edge from the
 * node on top and push where it leads. When the node on top has no unused edge
 * left it is stuck: pop it and finalize the edge it was reached by. Stuck
 * points are always where a sub-circuit closes, and the pops come out in
 * REVERSE trail order, which is why the answer is read backwards.
 *
 * Events: the walk uses the depth-first shapes (structure 'stack'): relax_edge
 * then enqueue and visit_node for each step forward, dequeue and mark_visited
 * for each pop. Each pop also emits trail_edge for the edge it finalizes, with
 * that edge's final position in the trail (so positions count down from the
 * last edge) and the direction the trail walks it. finish.result is
 * { found, kind, start, end, trail, edgeIds, length } with trail the node
 * sequence and edgeIds the edges in order, or { found: false, reason, ... }.
 * A graph with no edges has nothing to walk: found, an empty circuit.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import type { Graph } from '../model/graph'
import { toAdjacencyList } from '../model/representations'

type Kind = 'circuit' | 'path'

interface Plan {
  kind: Kind
  start: string | null
  end: string | null
}

interface Failure {
  reason: string
}

/** Decides whether an Euler trail exists, and where it must start and end. */
function planTrail(graph: Graph, preferredStart: string | undefined): Plan | Failure {
  if (graph.edges.length === 0) return { kind: 'circuit', start: null, end: null }

  const nodeIds = graph.nodes.map((n) => n.id)
  let kind: Kind = 'circuit'
  let forcedStart: string | undefined
  let forcedEnd: string | undefined
  let startChoices: string[] = []

  if (graph.directed) {
    const out = new Map<string, number>(nodeIds.map((id) => [id, 0]))
    const inn = new Map<string, number>(nodeIds.map((id) => [id, 0]))
    for (const e of graph.edges) {
      out.set(e.source, (out.get(e.source) ?? 0) + 1)
      inn.set(e.target, (inn.get(e.target) ?? 0) + 1)
    }
    const starts: string[] = []
    const ends: string[] = []
    for (const id of nodeIds) {
      const leaving = out.get(id) ?? 0
      const arriving = inn.get(id) ?? 0
      if (leaving - arriving === 1) starts.push(id)
      else if (arriving - leaving === 1) ends.push(id)
      else if (leaving !== arriving) {
        return { reason: `no Euler trail exists because node ${id} has ${leaving} edges leaving it but ${arriving} arriving` }
      }
    }
    if (starts.length > 1) {
      const unbalanced = [...starts, ...ends].join(', ')
      return { reason: `no Euler trail exists because ${starts.length + ends.length} nodes have unequal edges leaving and arriving (at most one start and one end are allowed): ${unbalanced}` }
    }
    if (starts.length === 1) {
      kind = 'path'
      forcedStart = starts[0]
      forcedEnd = ends[0]
    }
  } else {
    const degree = new Map<string, number>(nodeIds.map((id) => [id, 0]))
    for (const e of graph.edges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1)
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1) // a self-loop touches its node at both ends: +2
    }
    const odd = nodeIds.filter((id) => (degree.get(id) ?? 0) % 2 === 1)
    if (odd.length === 2) {
      kind = 'path'
      startChoices = odd
    } else if (odd.length !== 0) {
      return { reason: `no Euler trail exists because ${odd.length} nodes have an odd number of edges (it needs 0 or 2): ${odd.join(', ')}` }
    }
  }

  // All the edges must lie in one connected piece (direction ignored).
  const parent = new Map<string, string>(nodeIds.map((id) => [id, id]))
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root) ?? root
    for (let cursor = id; cursor !== root; ) {
      const next = parent.get(cursor) ?? root
      parent.set(cursor, root)
      cursor = next
    }
    return root
  }
  const touched = new Set<string>()
  for (const e of graph.edges) {
    touched.add(e.source)
    touched.add(e.target)
    parent.set(find(e.source), find(e.target))
  }
  const pieces = new Set([...touched].map(find)).size
  if (pieces > 1) return { reason: `no Euler trail exists because the edges are split across ${pieces} separate connected pieces` }

  if (kind === 'circuit') {
    const firstWithEdges = nodeIds.find((id) => touched.has(id)) ?? null
    const start = preferredStart !== undefined && touched.has(preferredStart) ? preferredStart : firstWithEdges
    return { kind, start, end: start }
  }
  if (forcedStart !== undefined) return { kind, start: forcedStart, end: forcedEnd ?? null }
  const start = preferredStart !== undefined && startChoices.includes(preferredStart) ? preferredStart : startChoices[0]
  return { kind, start, end: startChoices.find((id) => id !== start) ?? null }
}

export const hierholzerAlgorithm: Algorithm = {
  id: 'hierholzer',
  name: "Hierholzer's Euler Trail",
  category: 'eulerian',
  requirements: {},

  run(graph, options = {}) {
    const plan = planTrail(graph, options.startNodeId)
    const events: AlgorithmEvent[] = []

    if ('reason' in plan) {
      events.push({
        type: 'finish',
        result: { found: false, kind: null, start: null, end: null, trail: null, edgeIds: null, length: 0, reason: plan.reason },
      })
      return events
    }
    if (graph.edges.length === 0 || plan.start === null) {
      events.push({ type: 'finish', result: { found: true, kind: 'circuit', start: null, end: null, trail: [], edgeIds: [], length: 0 } })
      return events
    }

    const adjacency = new Map(toAdjacencyList(graph).map((entry) => [entry.nodeId, entry.neighbors]))
    const pointer = new Map<string, number>()
    const used = new Set<string>()
    const total = graph.edges.length

    interface Entry {
      nodeId: string
      /** The edge this node was reached by, and the node it came from (null for the start). */
      via: { edgeId: string; from: string } | null
    }
    const stack: Entry[] = [{ nodeId: plan.start, via: null }]
    const poppedNodes: string[] = []
    const poppedEdges: string[] = []
    events.push({ type: 'enqueue', nodeId: plan.start, structure: 'stack' })
    events.push({ type: 'visit_node', nodeId: plan.start })

    while (stack.length > 0) {
      const top = stack[stack.length - 1]
      const arcs = adjacency.get(top.nodeId) ?? []
      let next = pointer.get(top.nodeId) ?? 0
      while (next < arcs.length && used.has(arcs[next].edgeId)) next++
      pointer.set(top.nodeId, next)

      if (next < arcs.length) {
        const arc = arcs[next]
        used.add(arc.edgeId)
        events.push({ type: 'relax_edge', edgeId: arc.edgeId, source: top.nodeId, target: arc.nodeId })
        events.push({ type: 'enqueue', nodeId: arc.nodeId, structure: 'stack', fromNodeId: top.nodeId })
        events.push({ type: 'visit_node', nodeId: arc.nodeId })
        stack.push({ nodeId: arc.nodeId, via: { edgeId: arc.edgeId, from: top.nodeId } })
        continue
      }

      // Stuck: this node is finished, and so is the edge it was reached by.
      stack.pop()
      events.push({ type: 'dequeue', nodeId: top.nodeId, structure: 'stack' })
      events.push({ type: 'mark_visited', nodeId: top.nodeId })
      poppedNodes.push(top.nodeId)
      if (top.via !== null) {
        events.push({
          type: 'trail_edge',
          edgeId: top.via.edgeId,
          source: top.via.from,
          target: top.nodeId,
          position: total - poppedEdges.length, // pops come out last-edge-first
          length: total,
        })
        poppedEdges.push(top.via.edgeId)
      }
    }

    if (used.size !== total) throw new Error('Hierholzer did not use every edge') // cannot happen once the degree and connectivity checks pass
    events.push({
      type: 'finish',
      result: {
        found: true,
        kind: plan.kind,
        start: plan.start,
        end: plan.end,
        trail: poppedNodes.reverse(),
        edgeIds: poppedEdges.reverse(),
        length: total,
      },
    })
    return events
  },
}
