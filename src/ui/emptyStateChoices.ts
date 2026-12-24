/**
 * What the empty-canvas prompt offers (v2.1 Day 21), kept apart from React so it
 * can be unit-tested. With an algorithm chosen that has a graph recipe the first
 * button builds a graph that suits it (Day 20); otherwise, and as the second
 * button, the prompt offers a random graph.
 */
import type { Algorithm } from '../engine/algorithm'
import { DEFAULT_NODE_COUNT, effectiveShape } from './generatorChoice'
import type { ShapeChoice } from './generatorChoice'

/** The size of the graph these buttons make (an algorithm's recipe moves it into its own limits). */
export const EMPTY_STATE_NODE_COUNT = DEFAULT_NODE_COUNT

export interface EmptyStateAction {
  shape: ShapeChoice
  label: string
}

export function emptyStateActions(algorithm: Pick<Algorithm, 'id' | 'name'> | null): EmptyStateAction[] {
  const random: EmptyStateAction = { shape: 'random', label: 'Generate a random graph' }
  if (algorithm === null || effectiveShape(null, algorithm.id) !== 'algorithm') return [random]
  return [{ shape: 'algorithm', label: `Generate a graph for ${algorithm.name}` }, random]
}
