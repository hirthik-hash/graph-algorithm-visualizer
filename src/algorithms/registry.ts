/**
 * The algorithm registry (pulled forward to Day 12).
 *
 * Two consumers now need "the list of algorithms" (the playback picker and the
 * comparison table), which is exactly the moment to stop hardcoding it in each.
 * ADDING an algorithm means writing its file and adding ONE import and ONE
 * array entry here. Nothing else needs to change.
 *
 * Day 15 proves this: countReachableAlgorithm was added with exactly the two
 * lines below and nothing else, anywhere. See countReachable.test.ts.
 */
import type { Algorithm } from '../engine/algorithm'
import { aStarAlgorithm } from './aStar'
import { bellmanFordAlgorithm } from './bellmanFord'
import { bfsAlgorithm } from './bfs'
import { bidirectionalSearchAlgorithm } from './bidirectionalSearch'
import { boruvkaAlgorithm } from './boruvka'
import { bridgesArticulationAlgorithm } from './bridgesArticulation'
import { countReachableAlgorithm } from './countReachable'
import { dfsAlgorithm } from './dfs'
import { dfsTopoSortAlgorithm } from './dfsTopoSort'
import { dijkstraAlgorithm } from './dijkstra'
import { dinicAlgorithm } from './dinic'
import { edmondsKarpAlgorithm } from './edmondsKarp'
import { exactColoringAlgorithm } from './exactColoring'
import { floydWarshallAlgorithm } from './floydWarshall'
import { fordFulkersonAlgorithm } from './fordFulkerson'
import { greedyColoringAlgorithm } from './greedyColoring'
import { heldKarpAlgorithm } from './heldKarp'
import { hierholzerAlgorithm } from './hierholzer'
import { hopcroftKarpAlgorithm } from './hopcroftKarp'
import { johnsonAlgorithm } from './johnson'
import { kahnsTopoSortAlgorithm } from './kahnsTopoSort'
import { kosarajuSccAlgorithm } from './kosarajuScc'
import { kruskalAlgorithm } from './kruskal'
import { labelPropagationAlgorithm } from './labelPropagation'
import { louvainAlgorithm } from './louvain'
import { pageRankAlgorithm } from './pageRank'
import { primAlgorithm } from './prim'
import { tarjanSccAlgorithm } from './tarjanScc'

export const ALGORITHM_REGISTRY: readonly Algorithm[] = [
  bfsAlgorithm,
  dfsAlgorithm,
  dijkstraAlgorithm,
  bellmanFordAlgorithm,
  aStarAlgorithm,
  bidirectionalSearchAlgorithm,
  floydWarshallAlgorithm,
  johnsonAlgorithm,
  fordFulkersonAlgorithm,
  edmondsKarpAlgorithm,
  dinicAlgorithm,
  hopcroftKarpAlgorithm,
  hierholzerAlgorithm,
  greedyColoringAlgorithm,
  exactColoringAlgorithm,
  pageRankAlgorithm,
  labelPropagationAlgorithm,
  louvainAlgorithm,
  heldKarpAlgorithm,
  primAlgorithm,
  kruskalAlgorithm,
  boruvkaAlgorithm,
  kahnsTopoSortAlgorithm,
  dfsTopoSortAlgorithm,
  countReachableAlgorithm,
  tarjanSccAlgorithm,
  kosarajuSccAlgorithm,
  bridgesArticulationAlgorithm,
]

export function getAlgorithmById(id: string): Algorithm | undefined {
  return ALGORITHM_REGISTRY.find((a) => a.id === id)
}
