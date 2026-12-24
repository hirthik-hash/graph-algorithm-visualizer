/**
 * The choices behind the generator panel (v2.1 Day 20), kept apart from React so
 * they can be unit-tested: which shape is in force, what the panel says about it,
 * and how a graph is built from the choice.
 *
 * "algorithm" is a shape of its own: a graph made for the algorithm chosen in the
 * dock (engine/algorithmGraphs.ts), where the algorithm decides direction, weights
 * and size. It is the default while such an algorithm is chosen and the person has
 * not picked a shape by hand.
 */
import { RECIPE_SUMMARY, generateGraphFor, graphSizeLimits, recipeFor } from '../engine/algorithmGraphs'
import type { Algorithm } from '../engine/algorithm'
import { generateGraph } from '../model/generator'
import type { GraphShape } from '../model/generator'
import type { Graph } from '../model/graph'

export type ShapeChoice = GraphShape | 'algorithm'

/** How many nodes a new graph has, wherever it is made from: the panel, the empty canvas or the picker card. */
export const DEFAULT_NODE_COUNT = 6

/**
 * The shape in force. null means the person has not picked one: use the
 * algorithm's graph when an algorithm with a recipe is chosen, else "random".
 * A pick of "algorithm" falls back to "random" when no such algorithm is chosen.
 */
export function effectiveShape(picked: ShapeChoice | null, algorithmId: string | null): ShapeChoice {
  const hasRecipe = algorithmId !== null && recipeFor(algorithmId) !== undefined
  if (picked === null) return hasRecipe ? 'algorithm' : 'random'
  if (picked === 'algorithm' && !hasRecipe) return 'random'
  return picked
}

/** What "for the chosen algorithm" will build, or null when the algorithm has no recipe. */
export function algorithmModeHint(algorithmId: string, algorithmName: string): string | null {
  const recipe = recipeFor(algorithmId)
  const limits = graphSizeLimits(algorithmId)
  if (recipe === undefined || limits === undefined) return null
  return `${RECIPE_SUMMARY[recipe]} Direction, weights and size are set for ${algorithmName}, which uses ${limits.min} to ${limits.max} nodes.`
}

/** The graph for a shape choice. "algorithm" without a chosen algorithm builds a random graph instead. */
export function generateForChoice(
  shape: ShapeChoice,
  algorithm: Pick<Algorithm, 'id'> | null,
  options: { nodeCount: number; directed: boolean; weighted: boolean; seed: number },
): Graph {
  if (shape === 'algorithm') {
    if (algorithm !== null) return generateGraphFor(algorithm, { nodeCount: options.nodeCount, seed: options.seed })
    return generateGraph({ shape: 'random', ...options })
  }
  return generateGraph({ shape, ...options })
}
