/**
 * Ford-Fulkerson maximum flow (v2, Day 6): keep finding ANY path from the
 * source to the sink that still has spare capacity (here by depth-first
 * search), push as much flow as its bottleneck allows, and repeat until no
 * such path exists. The flow found is then maximum, and the nodes still
 * reachable from the source mark a minimum cut (max-flow min-cut theorem).
 *
 * Edge weights are capacities, the start node is the source, the goal node is
 * the sink. See flowNetwork.ts for the residual graph, the events and the
 * finish result. Depth-first search can pick long, winding paths with tiny
 * bottlenecks, so with large capacities it may take many augmentations; each
 * one adds at least 1 unit of flow when capacities are whole numbers, so it
 * always finishes. Edmonds-Karp (breadth-first) bounds the number of
 * augmentations independently of the capacities.
 */
import type { Algorithm } from '../engine/algorithm'
import { MAX_FLOW_REQUIREMENTS, depthFirstPath, runMaxFlow } from './flowNetwork'

export const fordFulkersonAlgorithm: Algorithm = {
  id: 'ford-fulkerson',
  name: 'Ford-Fulkerson (Max Flow)',
  category: 'flow',
  requirements: { ...MAX_FLOW_REQUIREMENTS },

  run(graph, options = {}) {
    return runMaxFlow(graph, options, depthFirstPath, 'Ford-Fulkerson')
  },
}
