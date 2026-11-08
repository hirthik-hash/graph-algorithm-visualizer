/**
 * Edmonds-Karp maximum flow (v2, Day 6): Ford-Fulkerson where every
 * augmenting path is found by breadth-first search, so it is always a path
 * with the FEWEST edges. That one choice bounds the work: path lengths never
 * shrink, and the number of augmentations is at most about V * E whatever the
 * capacities are (plain Ford-Fulkerson can need as many as the flow value).
 *
 * Edge weights are capacities, the start node is the source, the goal node is
 * the sink. See flowNetwork.ts for the residual graph, the events and the
 * finish result.
 */
import type { Algorithm } from '../engine/algorithm'
import { MAX_FLOW_REQUIREMENTS, breadthFirstPath, runMaxFlow } from './flowNetwork'

export const edmondsKarpAlgorithm: Algorithm = {
  id: 'edmonds-karp',
  name: 'Edmonds-Karp (Max Flow)',
  category: 'flow',
  requirements: { ...MAX_FLOW_REQUIREMENTS },

  run(graph, options = {}) {
    return runMaxFlow(graph, options, breadthFirstPath, 'Edmonds-Karp')
  },
}
