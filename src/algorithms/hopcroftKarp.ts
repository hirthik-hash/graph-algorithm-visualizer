/**
 * Hopcroft-Karp maximum bipartite matching (v2, Day 9): pair up the nodes of
 * two sides (students and projects, workers and jobs) so that as many pairs as
 * possible are formed and no node is used twice.
 *
 * The two sides come from bipartiteColoring (the analyzer's 2-colouring): the
 * first node of each connected piece is on the "left", and direction and
 * weights are ignored. The picker greys the algorithm out for a graph that is
 * not bipartite (the `bipartite` requirement); run() throws a clear error if
 * called on one anyway.
 *
 * Work in PHASES, like Dinic's on a unit-capacity network:
 *   1. A breadth-first search from every unmatched left node over ALTERNATING
 *      steps (left -> right along an unmatched edge, right -> left along its
 *      matched edge) gives every node a level, and stops at the first level
 *      that contains an unmatched right node.
 *   2. A depth-first search from each unmatched left node follows only
 *      level-to-level steps, with a current-arc pointer per node, and every
 *      augmenting path it finds is flipped at once (matched edges become
 *      unmatched and the reverse). Paths in one phase share no nodes.
 * Each phase uses shortest augmenting paths and the next phase's are strictly
 * longer, so there are O(sqrt(V)) phases.
 *
 * Events are the standard ones plus the flow events, because a matching is a
 * flow of 0 or 1 on each edge. The level search shows levels as distances
 * (update_distance, so nodes are labelled d=1, d=2, ...), then the search for
 * paths uses the depth-first shapes (structure 'stack'). Each flipped path is
 * an augment_path (bottleneck 1, totalFlow = the matching size so far) followed
 * by one flow_update per edge: 0 -> 1 for an edge that becomes matched, 1 -> 0
 * for one that becomes unmatched, so on the canvas a matched edge is drawn as
 * a full edge. Only steps that extend a search are narrated. finish.result is
 * { size, matching: [{ edgeId, left, right }], phases }.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { bipartiteColoring } from '../model/analyzer'

interface Link {
  edgeId: string
  to: string
}

interface Match {
  partner: string
  edgeId: string
}

interface PathStep {
  edgeId: string
  /** true when this step walks a matched edge from the right side back to the left. */
  matched: boolean
}

export const hopcroftKarpAlgorithm: Algorithm = {
  id: 'hopcroft-karp',
  name: 'Hopcroft-Karp (Bipartite Matching)',
  category: 'matching',
  requirements: { bipartite: true },

  run(graph) {
    const coloring = bipartiteColoring(graph)
    if (coloring === null) throw new Error('Hopcroft-Karp needs a bipartite graph (one with no odd cycles)')
    const isLeft = (id: string) => coloring[id] === 0
    const events: AlgorithmEvent[] = []

    const edgeById = new Map(graph.edges.map((e) => [e.id, e]))
    const linksOf = new Map<string, Link[]>(graph.nodes.map((n) => [n.id, []])) // left node -> its incident edges
    for (const e of graph.edges) {
      const [left, right] = isLeft(e.source) ? [e.source, e.target] : [e.target, e.source]
      linksOf.get(left)?.push({ edgeId: e.id, to: right })
    }
    const leftNodes = graph.nodes.filter((n) => isLeft(n.id)).map((n) => n.id)
    const matchL = new Map<string, Match>()
    const matchR = new Map<string, Match>()
    let size = 0
    let phases = 0

    const flowUpdate = (edgeId: string, previousFlow: number, flow: number) => {
      const edge = edgeById.get(edgeId)
      if (edge === undefined) return
      events.push({ type: 'flow_update', edgeId, source: edge.source, target: edge.target, flow, previousFlow, capacity: 1 })
    }

    for (;;) {
      const free = leftNodes.filter((u) => !matchL.has(u))
      if (free.length === 0) break // every left node is matched: the matching cannot grow

      // Level search over alternating steps.
      const level = new Map<string, number>()
      const queue: string[] = []
      for (const u of free) {
        level.set(u, 0)
        queue.push(u)
        events.push({ type: 'enqueue', nodeId: u, structure: 'queue' })
        events.push({ type: 'update_distance', nodeId: u, distance: 0, previousDistance: null })
      }
      let freeLevel: number | undefined // the level of the nearest unmatched right node
      for (let head = 0; head < queue.length; head++) {
        const x = queue[head]
        const levelOfX = level.get(x) ?? 0
        if (freeLevel !== undefined && levelOfX >= freeLevel) break // everything below that level is expanded
        events.push({ type: 'dequeue', nodeId: x, structure: 'queue' })
        events.push({ type: 'visit_node', nodeId: x })
        if (isLeft(x)) {
          for (const link of linksOf.get(x) ?? []) {
            if (matchL.get(x)?.edgeId === link.edgeId || level.has(link.to)) continue
            level.set(link.to, levelOfX + 1)
            queue.push(link.to)
            events.push({ type: 'relax_edge', edgeId: link.edgeId, source: x, target: link.to })
            events.push({ type: 'enqueue', nodeId: link.to, structure: 'queue', fromNodeId: x })
            events.push({ type: 'update_distance', nodeId: link.to, distance: levelOfX + 1, previousDistance: null, viaNodeId: x })
            if (!matchR.has(link.to) && freeLevel === undefined) freeLevel = levelOfX + 1
          }
        } else {
          const matched = matchR.get(x)
          if (matched !== undefined && !level.has(matched.partner)) {
            level.set(matched.partner, levelOfX + 1)
            queue.push(matched.partner)
            events.push({ type: 'relax_edge', edgeId: matched.edgeId, source: x, target: matched.partner })
            events.push({ type: 'enqueue', nodeId: matched.partner, structure: 'queue', fromNodeId: x })
            events.push({ type: 'update_distance', nodeId: matched.partner, distance: levelOfX + 1, previousDistance: null, viaNodeId: x })
          }
        }
        events.push({ type: 'mark_visited', nodeId: x })
      }
      if (freeLevel === undefined) break // no augmenting path exists: the matching is maximum
      phases++

      // Paths: depth-first over level-to-level steps; each path found is flipped at once.
      const pointer = new Map<string, number>() // left node -> index of its current edge
      const spent = new Set<string>() // nodes on a path already flipped in this phase
      const dead = new Set<string>() // nodes proven to lead nowhere in this phase
      const usable = (nodeId: string) => !spent.has(nodeId) && !dead.has(nodeId)
      let augmentedInPhase = 0

      const tryAugment = (root: string): boolean => {
        const frames: string[] = [root]
        const steps: PathStep[] = []
        events.push({ type: 'enqueue', nodeId: root, structure: 'stack' })
        events.push({ type: 'visit_node', nodeId: root })
        while (frames.length > 0) {
          const x = frames[frames.length - 1]
          const levelOfX = level.get(x) ?? 0
          let next: { to: string; step: PathStep } | null = null
          if (isLeft(x)) {
            const links = linksOf.get(x) ?? []
            for (let p = pointer.get(x) ?? 0; p < links.length; p++) {
              const link = links[p]
              if (matchL.get(x)?.edgeId === link.edgeId) continue
              if (level.get(link.to) === levelOfX + 1 && usable(link.to)) {
                pointer.set(x, p) // keep this edge as the current one
                next = { to: link.to, step: { edgeId: link.edgeId, matched: false } }
                break
              }
            }
          } else {
            const matched = matchR.get(x)
            if (matched !== undefined && level.get(matched.partner) === levelOfX + 1 && usable(matched.partner)) {
              next = { to: matched.partner, step: { edgeId: matched.edgeId, matched: true } }
            }
          }

          if (next !== null) {
            events.push({ type: 'relax_edge', edgeId: next.step.edgeId, source: x, target: next.to })
            events.push({ type: 'enqueue', nodeId: next.to, structure: 'stack', fromNodeId: x })
            events.push({ type: 'visit_node', nodeId: next.to })
            steps.push(next.step)
            frames.push(next.to)
            if (!isLeft(next.to) && !matchR.has(next.to)) {
              // Reached an unmatched right node: flip the whole path.
              size++
              events.push({ type: 'augment_path', path: [...frames], bottleneck: 1, totalFlow: size })
              steps.forEach((step, i) => {
                if (step.matched) flowUpdate(step.edgeId, 1, 0)
                else flowUpdate(step.edgeId, 0, 1)
                if (step.matched) {
                  matchR.delete(frames[i]) // the right end of this matched edge is about to be re-matched
                  matchL.delete(frames[i + 1])
                }
              })
              steps.forEach((step, i) => {
                if (step.matched) return
                matchL.set(frames[i], { partner: frames[i + 1], edgeId: step.edgeId })
                matchR.set(frames[i + 1], { partner: frames[i], edgeId: step.edgeId })
              })
              for (const nodeId of frames) spent.add(nodeId)
              return true
            }
            continue
          }

          // Dead end: nothing from x leads to an unmatched right node in this phase.
          dead.add(x)
          frames.pop()
          events.push({ type: 'dequeue', nodeId: x, structure: 'stack' })
          events.push({ type: 'mark_visited', nodeId: x })
          if (steps.length > 0) {
            steps.pop()
            const parent = frames[frames.length - 1]
            if (parent !== undefined && isLeft(parent)) pointer.set(parent, (pointer.get(parent) ?? 0) + 1) // step past the edge that led here
          }
        }
        return false
      }

      for (const root of free) {
        if (tryAugment(root)) augmentedInPhase++
      }
      if (augmentedInPhase === 0) throw new Error('Hopcroft-Karp made no progress in a phase') // cannot happen: a level search that reaches an unmatched right node guarantees a path
    }

    const matching = leftNodes.flatMap((left) => {
      const match = matchL.get(left)
      return match === undefined ? [] : [{ edgeId: match.edgeId, left, right: match.partner }]
    })
    events.push({ type: 'finish', result: { size, matching, phases } })
    return events
  },
}
