/**
 * Exact graph coloring by DSATUR backtracking (v2, Day 11): find the FEWEST
 * colors that give adjacent nodes different colors (the chromatic number), for
 * small graphs. The problem is NP-hard, so the search has a step limit and
 * says plainly when it stops before it can prove its answer is the best.
 *
 * Search: repeatedly pick the uncolored node whose neighbors already show the
 * most different colors (its "saturation"; ties go to the node with more
 * neighbors, then graph order) and try colors for it in order, never using a
 * color number more than one above the largest in use (that removes the
 * pointless symmetric orderings of the same coloring). The first complete
 * coloring is an upper bound; the search then backs up and tries to beat it,
 * refusing any branch that already needs as many colors as the best so far.
 * It stops early when the best reaches a LOWER BOUND, the size of a clique
 * found greedily (nodes that are all adjacent must all differ), and otherwise
 * when every possibility has been ruled out. Iterative, with an explicit
 * stack, so deep searches cannot overflow the call stack.
 *
 * The graph is treated as a simple undirected graph (direction and weights
 * ignored, parallel edges once); a node with an edge to itself makes a proper
 * coloring impossible, and the run only reports why (finish.reason).
 *
 * Events: color_node only. A node gets a color, is recolored when the search
 * tries its next choice, and has its color taken back off (color null) when
 * nothing works. At the end the best coloring found is put back on the graph.
 * finish.result is { found, colorCount, colors, optimal, steps, lowerBound }.
 * When the step limit stops the search, optimal is false and finish.reason says
 * so, but the coloring is still a valid one.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { buildColoringGraph, selfLoopReason } from './coloringGraph'

/** Color assignments allowed beyond the first full coloring, so a huge hard graph cannot run without end. */
const STEP_ALLOWANCE = 20000

interface Frame {
  node: number
  /** The color this node has right now (0 = none yet). */
  color: number
  /** The largest color in use before this node was colored. */
  usedBefore: number
}

export const exactColoringAlgorithm: Algorithm = {
  id: 'exact-coloring',
  name: 'Exact Coloring (DSATUR backtracking)',
  category: 'coloring',
  requirements: {},

  run(graph) {
    const g = buildColoringGraph(graph)
    const events: AlgorithmEvent[] = []

    if (g.selfLoopNode !== null) {
      events.push({
        type: 'finish',
        result: { found: false, colorCount: null, colors: null, optimal: false, steps: 0, lowerBound: 0, reason: selfLoopReason(g.selfLoopNode) },
      })
      return events
    }

    const n = g.nodeIds.length
    if (n === 0) {
      events.push({ type: 'finish', result: { found: true, colorCount: 0, colors: {}, optimal: true, steps: 0, lowerBound: 0 } })
      return events
    }

    const degree = g.neighbors.map((list) => list.length)
    const neighborSets = g.neighbors.map((list) => new Set(list))

    // Lower bound: a clique built greedily, most connected nodes first.
    const byDegree = Array.from({ length: n }, (_, i) => i).sort((a, b) => degree[b] - degree[a] || a - b)
    const clique: number[] = []
    for (const i of byDegree) {
      if (clique.every((member) => neighborSets[i].has(member))) clique.push(i)
    }
    const lowerBound = clique.length

    const color = new Array<number>(n).fill(0)
    const around: Map<number, number>[] = Array.from({ length: n }, () => new Map<number, number>()) // color -> how many neighbors have it
    const blocked = (i: number, c: number) => (around[i].get(c) ?? 0) > 0
    const assign = (i: number, c: number) => {
      color[i] = c
      for (const j of g.neighbors[i]) around[j].set(c, (around[j].get(c) ?? 0) + 1)
    }
    const unassign = (i: number) => {
      const c = color[i]
      color[i] = 0
      for (const j of g.neighbors[i]) {
        const left = (around[j].get(c) ?? 1) - 1
        if (left <= 0) around[j].delete(c)
        else around[j].set(c, left)
      }
    }
    const pick = (): number => {
      let chosen = -1
      for (let i = 0; i < n; i++) {
        if (color[i] !== 0) continue
        if (
          chosen === -1 ||
          around[i].size > around[chosen].size ||
          (around[i].size === around[chosen].size && degree[i] > degree[chosen])
        ) {
          chosen = i
        }
      }
      return chosen
    }

    const stack: Frame[] = []
    let used = 0 // the largest color in use right now
    let bestCount = Infinity
    let best: number[] | null = null
    let steps = 0
    let capped = false
    const stepLimit = n + STEP_ALLOWANCE

    /** Gives the frame's node its next acceptable color, or takes its color off for good and returns false. */
    const advance = (frame: Frame): boolean => {
      const previous = frame.color
      if (previous > 0) {
        unassign(frame.node)
        used = frame.usedBefore
      }
      const limit = Math.min(used + 1, bestCount - 1)
      for (let c = previous + 1; c <= limit; c++) {
        if (blocked(frame.node, c)) continue
        assign(frame.node, c)
        frame.color = c
        used = Math.max(used, c)
        steps++
        events.push({ type: 'color_node', nodeId: g.nodeIds[frame.node], color: c, previousColor: previous > 0 ? previous : null })
        return true
      }
      frame.color = 0
      if (previous > 0) events.push({ type: 'color_node', nodeId: g.nodeIds[frame.node], color: null, previousColor: previous })
      return false
    }

    for (;;) {
      if (steps >= stepLimit) {
        capped = true
        break
      }
      if (stack.length === n) {
        if (used < bestCount) {
          bestCount = used
          best = [...color]
          if (bestCount <= lowerBound) break // as few colors as any coloring can use
        }
      } else {
        stack.push({ node: pick(), color: 0, usedBefore: used })
      }
      while (stack.length > 0 && !advance(stack[stack.length - 1])) stack.pop()
      if (stack.length === 0) break // every possibility has been ruled out
    }

    // Put the best coloring found back on the graph (it may have been backed out of).
    const bestColors = best ?? [...color]
    bestColors.forEach((c, i) => {
      if (color[i] !== c) events.push({ type: 'color_node', nodeId: g.nodeIds[i], color: c, previousColor: color[i] > 0 ? color[i] : null })
    })

    const colors: Record<string, number> = {}
    g.nodeIds.forEach((id, i) => {
      colors[id] = bestColors[i]
    })
    const colorCount = Math.max(0, ...bestColors)
    events.push({
      type: 'finish',
      result: {
        found: true,
        colorCount,
        colors,
        optimal: !capped,
        steps,
        lowerBound,
        ...(capped ? { reason: `stopped after ${steps} steps without proving that ${colorCount} colors is the fewest` } : {}),
      },
    })
    return events
  },
}
