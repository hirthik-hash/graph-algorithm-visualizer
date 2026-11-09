/**
 * Dinic's maximum flow (v2, Day 8): Edmonds-Karp's idea taken further. Work in
 * PHASES. Each phase first runs a breadth-first search over the residual
 * graph that gives every node a LEVEL (its fewest arcs from the source), then
 * pushes flow along the shortest paths only: a depth-first search that may
 * use an arc only if it goes from one level to the next. A "current arc"
 * pointer per node means an arc that could not lead anywhere is never tried
 * again in the same phase, so a phase ends with a BLOCKING flow (no shortest
 * path is left). The next phase's shortest paths are strictly longer, so there
 * are at most V - 1 phases, whatever the capacities are.
 *
 * Edge weights are capacities, the start node is the source, the goal node is
 * the sink. See flowNetwork.ts for the residual graph, the augmenting-path
 * loop, the flow events and the finish result.
 *
 * Events: the level search shows the levels as distances (update_distance, so
 * the canvas labels each node with its level, d=1, d=2, ...), then the
 * blocking-flow search uses the depth-first shapes (structure 'stack'). Only
 * arcs that extend a search are narrated, and the level search stops once it
 * has expanded every node below the sink's level. A phase ends when the
 * depth-first search has nothing left to try; the failed level search at the
 * very end reaches exactly the source side of a minimum cut.
 */
import type { Algorithm } from '../engine/algorithm'
import { MAX_FLOW_REQUIREMENTS, runMaxFlow } from './flowNetwork'
import type { PathSearch } from './flowNetwork'

/** A fresh search per run: it remembers the current phase's levels and each node's current arc. */
function createDinicSearch(): PathSearch {
  let levels: Map<string, number> | null = null
  let pointer = new Map<string, number>() // node -> index of its current arc in network.outgoing

  return (network, source, sink, events) => {
    for (;;) {
      if (levels === null) {
        // New phase: a breadth-first search assigns levels.
        const found = new Map<string, number>([[source, 0]])
        const queue: string[] = [source]
        let sinkLevel: number | undefined
        events.push({ type: 'enqueue', nodeId: source, structure: 'queue' })
        events.push({ type: 'update_distance', nodeId: source, distance: 0, previousDistance: null })
        for (let head = 0; head < queue.length; head++) {
          const u = queue[head]
          const levelOfU = found.get(u) ?? 0
          if (sinkLevel !== undefined && levelOfU >= sinkLevel) break // every node below the sink's level is expanded
          events.push({ type: 'dequeue', nodeId: u, structure: 'queue' })
          events.push({ type: 'visit_node', nodeId: u })
          for (const arcIndex of network.outgoing.get(u) ?? []) {
            const arc = network.arcs[arcIndex]
            if (arc.residual <= 0 || found.has(arc.to)) continue
            found.set(arc.to, levelOfU + 1)
            queue.push(arc.to)
            events.push({ type: 'relax_edge', edgeId: arc.edgeId, source: arc.from, target: arc.to })
            events.push({ type: 'enqueue', nodeId: arc.to, structure: 'queue', fromNodeId: u })
            events.push({ type: 'update_distance', nodeId: arc.to, distance: levelOfU + 1, previousDistance: null, viaNodeId: u })
            if (arc.to === sink) sinkLevel = levelOfU + 1
          }
          events.push({ type: 'mark_visited', nodeId: u })
        }
        if (sinkLevel === undefined) return { path: null, reached: new Set(found.keys()) } // no augmenting path at all: done
        levels = found
        pointer = new Map()
      }

      // Blocking flow: depth-first search over arcs that go exactly one level deeper.
      const level = levels
      const alive = (nodeId: string) => nodeId === sink || (pointer.get(nodeId) ?? 0) < (network.outgoing.get(nodeId)?.length ?? 0)
      const frames: string[] = [source]
      const pathArcs: number[] = []
      events.push({ type: 'enqueue', nodeId: source, structure: 'stack' })
      events.push({ type: 'visit_node', nodeId: source })
      while (frames.length > 0) {
        const u = frames[frames.length - 1]
        const arcIndices = network.outgoing.get(u) ?? []
        const levelOfU = level.get(u) ?? 0
        let descended = false
        for (let p = pointer.get(u) ?? 0; p < arcIndices.length; p++) {
          const arc = network.arcs[arcIndices[p]]
          if (arc.residual > 0 && level.get(arc.to) === levelOfU + 1 && alive(arc.to)) {
            pointer.set(u, p) // keep this arc as the current one: it may still have room after a push
            events.push({ type: 'relax_edge', edgeId: arc.edgeId, source: arc.from, target: arc.to })
            events.push({ type: 'enqueue', nodeId: arc.to, structure: 'stack', fromNodeId: u })
            events.push({ type: 'visit_node', nodeId: arc.to })
            pathArcs.push(arcIndices[p])
            frames.push(arc.to)
            descended = true
            break
          }
        }
        if (descended) {
          if (frames[frames.length - 1] === sink) return { path: pathArcs, reached: new Set([source]) }
          continue
        }
        // Dead end: no arc out of u leads anywhere in this phase any more.
        pointer.set(u, arcIndices.length)
        frames.pop()
        events.push({ type: 'dequeue', nodeId: u, structure: 'stack' })
        events.push({ type: 'mark_visited', nodeId: u })
        if (pathArcs.length > 0) {
          pathArcs.pop()
          const parent = frames[frames.length - 1]
          if (parent !== undefined) pointer.set(parent, (pointer.get(parent) ?? 0) + 1) // step past the arc that led here
        }
      }
      levels = null // the source is exhausted: the blocking flow is complete, so start the next phase
    }
  }
}

export const dinicAlgorithm: Algorithm = {
  id: 'dinic',
  name: "Dinic's Algorithm (Max Flow)",
  category: 'flow',
  requirements: { ...MAX_FLOW_REQUIREMENTS },

  run(graph, options = {}) {
    return runMaxFlow(graph, options, createDinicSearch(), "Dinic's")
  },
}
