/**
 * Louvain community detection (v2, Day 14): find communities by directly
 * improving modularity, the score for how much denser the links inside groups
 * are than chance would make them (see communityGraph.ts).
 *
 * Two phases repeat. Phase 1, local moving: every node starts in a community of
 * its own; nodes are visited in graph order and each moves to the neighboring
 * community that raises modularity the most, if any raises it at all; passes
 * repeat until no node moves. Phase 2, aggregation: each community becomes a
 * single "supernode" (links between communities add up), and phase 1 runs again
 * on that smaller graph, so whole groups can merge. It stops when a level makes
 * no move. Unlike label propagation, every single move provably increases
 * modularity, so it cannot get stuck merging two clusters joined by one edge.
 *
 * The change in modularity from moving node s out of its own community into
 * community c is (2m * k_in - tot_c * k_s) / (2 m^2), where m is the number of
 * edges, k_in the number of edges from s to the nodes already in c, tot_c the
 * total degree of c without s, and k_s the degree of s. Only the integer
 * numerator matters for comparing choices, so the comparisons are exact: no
 * tolerance is needed. A node moves only for a strictly better score than
 * staying (a tie keeps it where it is, otherwise the smallest community label
 * wins), which is what makes termination certain.
 *
 * Edge direction and weights are ignored, parallel edges count as repeated
 * ties, self-loops count toward degree but never pull a node anywhere, and a
 * node with no neighbors stays in its own community. Visiting order is fixed,
 * so every run is the same.
 *
 * Display: communities are named by the original label of a node (node i starts
 * as community i + 1). When a supernode moves, each node inside it gets its own
 * assign_community event, one after another. When the process settles the
 * communities are renumbered 1, 2, 3, ... in increasing order of the old labels,
 * one whole community at a time, so palette colors stay distinct.
 *
 * finish.result is { communities, groups, communityCount, modularity, moves,
 * moveSizes, levels, converged }: moves counts the moves, moveSizes lists how many
 * events each move took (so the events after the n starting ones can be split
 * back into moves), and levels counts the levels (rounds of both phases) that
 * moved something.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { buildCommunityGraph, modularityOf } from './communityGraph'

const MAX_PASSES_PER_LEVEL = 100
const MAX_LEVELS = 50

interface Level {
  /** members[s]: the original nodes inside supernode s, in graph order. */
  members: number[][]
  /** weights[s]: for each other supernode t, how many edges join s and t. */
  weights: Map<number, number>[]
  /** strength[s]: the total degree of the nodes inside s. */
  strength: number[]
}

export const louvainAlgorithm: Algorithm = {
  id: 'louvain',
  name: 'Louvain (modularity)',
  category: 'community',
  requirements: {},

  run(graph) {
    const g = buildCommunityGraph(graph)
    const n = g.nodeIds.length
    const events: AlgorithmEvent[] = []

    if (n === 0) {
      events.push({
        type: 'finish',
        result: { communities: {}, groups: [], communityCount: 0, modularity: 0, moves: 0, moveSizes: [], levels: 0, converged: true },
      })
      return events
    }

    const m = g.edgeCount
    const nodeLabel = Array.from({ length: n }, (_, i) => i + 1)
    for (let i = 0; i < n; i++) {
      events.push({ type: 'assign_community', nodeId: g.nodeIds[i], community: nodeLabel[i], previousCommunity: null })
    }

    // Level 0: every node is its own supernode.
    let level: Level = {
      members: Array.from({ length: n }, (_, i) => [i]),
      weights: g.neighbors.map((list) => {
        const counts = new Map<number, number>()
        for (const j of list) counts.set(j, (counts.get(j) ?? 0) + 1)
        return counts
      }),
      strength: [...g.degree],
    }

    const moveSizes: number[] = []
    let levels = 0
    let converged = true
    let reason: string | undefined

    for (let depth = 0; depth < MAX_LEVELS; depth++) {
      const size = level.members.length
      const label = level.members.map((members) => nodeLabel[members[0]]) // each supernode starts as the community it already is
      const total = new Map<number, number>() // community label -> total degree
      for (let s = 0; s < size; s++) total.set(label[s], (total.get(label[s]) ?? 0) + level.strength[s])

      let movedAtThisLevel = false
      let settled = false
      for (let pass = 0; pass < MAX_PASSES_PER_LEVEL; pass++) {
        let movedInPass = false
        for (let s = 0; s < size; s++) {
          if (level.weights[s].size === 0) continue
          const own = label[s]
          total.set(own, (total.get(own) ?? 0) - level.strength[s]) // take s out of its community while judging where it fits

          const edgesTo = new Map<number, number>() // community label -> edges from s into it
          for (const [t, w] of level.weights[s]) edgesTo.set(label[t], (edgesTo.get(label[t]) ?? 0) + w)
          // the integer numerator of the modularity change: 2m * (edges into the community) - (its total degree) * (degree of s)
          const score = (community: number) => 2 * m * (edgesTo.get(community) ?? 0) - (total.get(community) ?? 0) * level.strength[s]

          let best = -1
          for (const community of edgesTo.keys()) {
            if (community === own) continue
            if (best === -1 || score(community) > score(best) || (score(community) === score(best) && community < best)) best = community
          }
          if (best !== -1 && score(best) > score(own)) {
            total.set(best, (total.get(best) ?? 0) + level.strength[s])
            for (const member of level.members[s]) {
              events.push({ type: 'assign_community', nodeId: g.nodeIds[member], community: best, previousCommunity: nodeLabel[member] })
              nodeLabel[member] = best
            }
            label[s] = best
            moveSizes.push(level.members[s].length)
            movedInPass = true
            movedAtThisLevel = true
          } else {
            total.set(own, (total.get(own) ?? 0) + level.strength[s])
          }
        }
        if (!movedInPass) {
          settled = true
          break
        }
      }
      if (!settled) {
        converged = false
        reason = `stopped after ${MAX_PASSES_PER_LEVEL} passes at one level before the moves settled`
        break
      }
      if (!movedAtThisLevel) break
      levels++

      // Phase 2: every community becomes one supernode; links between communities add up.
      const communityLabels = [...new Set(label)].sort((a, b) => a - b)
      const position = new Map(communityLabels.map((community, c) => [community, c]))
      const members: number[][] = communityLabels.map(() => [])
      const strength: number[] = communityLabels.map(() => 0)
      const weights: Map<number, number>[] = communityLabels.map(() => new Map<number, number>())
      for (let s = 0; s < size; s++) {
        const c = position.get(label[s]) ?? 0
        members[c].push(...level.members[s])
        strength[c] += level.strength[s]
        for (const [t, w] of level.weights[s]) {
          if (t < s) continue // each pair is listed from both ends; count it once
          const d = position.get(label[t]) ?? 0
          if (d === c) continue // a link inside a community stays inside the supernode
          weights[c].set(d, (weights[c].get(d) ?? 0) + w)
          weights[d].set(c, (weights[d].get(c) ?? 0) + w)
        }
      }
      members.forEach((list) => list.sort((a, b) => a - b))
      level = { members, weights, strength }
      if (depth === MAX_LEVELS - 1) {
        converged = false
        reason = `stopped after ${MAX_LEVELS} levels`
      }
    }

    // Renumber 1..k in increasing order of the old labels, one whole community at a time.
    const oldLabels = [...new Set(nodeLabel)].sort((a, b) => a - b)
    const number = new Map(oldLabels.map((old, k) => [old, k + 1]))
    for (const old of oldLabels) {
      for (let i = 0; i < n; i++) {
        if (nodeLabel[i] !== old) continue
        const next = number.get(old) ?? old
        if (next !== old) events.push({ type: 'assign_community', nodeId: g.nodeIds[i], community: next, previousCommunity: old })
      }
    }
    const final = nodeLabel.map((old) => number.get(old) ?? old)

    const communities: Record<string, number> = {}
    const groups: string[][] = oldLabels.map(() => [])
    g.nodeIds.forEach((id, i) => {
      communities[id] = final[i]
      groups[final[i] - 1].push(id)
    })
    events.push({
      type: 'finish',
      result: {
        communities,
        groups,
        communityCount: oldLabels.length,
        modularity: modularityOf(g, final),
        moves: moveSizes.length,
        moveSizes,
        levels,
        converged,
        ...(reason === undefined ? {} : { reason }),
      },
    })
    return events
  },
}
