/**
 * Label propagation (v2, Day 13): find communities by letting labels spread.
 * Every node starts in a community of its own, then nodes repeatedly adopt the
 * label that most of their neighbors have, until no node wants to change. Dense
 * clusters agree on one label quickly because their nodes keep reinforcing
 * each other, while the few links between clusters are outvoted.
 *
 * It is fast (every pass is linear in the edges) and needs no idea of how many
 * communities there are, but it only finds a stable labeling, not the best one:
 * two dense clusters joined by a single edge can end up merged into one
 * community, which the Louvain algorithm (modularity-based) avoids.
 *
 * The usual random choices are replaced by fixed ones so every run is the same:
 * nodes are visited in graph order, using the labels as already updated this
 * pass; a node keeps its label when it is among the most common among its
 * neighbors, and otherwise takes the smallest of the most common labels. Each
 * switch strictly increases the number of edges whose two ends agree, so the
 * process always reaches a stable labeling (the pass limit is only a guard).
 * Edge direction and weights are ignored, parallel edges count as repeated
 * votes, self-loops do not vote, and a node with no neighbors keeps its own
 * community.
 *
 * When the labels settle they are renumbered 1, 2, 3, ... in increasing order
 * of the old labels, one whole community at a time (so two communities never
 * share a number part-way through), which keeps the palette colors distinct.
 *
 * Events: assign_community for every node at the start (its own community), for
 * each node that moves, and for the final renumbering. finish.result is
 * { communities, groups, communityCount, modularity, moves, rounds, converged }
 * where moves is how many label changes the spreading took (the events for them
 * follow the n starting events), communities maps each node to its number and
 * groups lists the nodes of each community.
 */
import type { Algorithm } from '../engine/algorithm'
import type { AlgorithmEvent } from '../engine/events'
import { buildCommunityGraph, modularityOf } from './communityGraph'

const MAX_ROUNDS = 100

export const labelPropagationAlgorithm: Algorithm = {
  id: 'label-propagation',
  name: 'Label Propagation',
  category: 'community',
  requirements: {},

  run(graph) {
    const g = buildCommunityGraph(graph)
    const n = g.nodeIds.length
    const events: AlgorithmEvent[] = []

    if (n === 0) {
      events.push({
        type: 'finish',
        result: { communities: {}, groups: [], communityCount: 0, modularity: 0, moves: 0, rounds: 0, converged: true },
      })
      return events
    }

    const label = Array.from({ length: n }, (_, i) => i + 1)
    for (let i = 0; i < n; i++) {
      events.push({ type: 'assign_community', nodeId: g.nodeIds[i], community: label[i], previousCommunity: null })
    }

    let moves = 0
    let rounds = 0
    let converged = false
    for (let round = 1; round <= MAX_ROUNDS; round++) {
      let changed = false
      for (let i = 0; i < n; i++) {
        if (g.neighbors[i].length === 0) continue
        const votes = new Map<number, number>()
        for (const j of g.neighbors[i]) votes.set(label[j], (votes.get(label[j]) ?? 0) + 1)
        let most = 0
        for (const count of votes.values()) most = Math.max(most, count)
        let choice = label[i]
        if ((votes.get(label[i]) ?? 0) !== most) {
          choice = Infinity
          for (const [candidate, count] of votes) if (count === most && candidate < choice) choice = candidate
        }
        if (choice !== label[i]) {
          events.push({ type: 'assign_community', nodeId: g.nodeIds[i], community: choice, previousCommunity: label[i] })
          label[i] = choice
          moves++
          changed = true
        }
      }
      rounds = round
      if (!changed) {
        converged = true
        break
      }
    }

    // Renumber 1..k in increasing order of the old labels, one whole community at a time.
    const oldLabels = [...new Set(label)].sort((a, b) => a - b)
    const number = new Map(oldLabels.map((old, k) => [old, k + 1]))
    for (const old of oldLabels) {
      for (let i = 0; i < n; i++) {
        if (label[i] !== old) continue
        const next = number.get(old) ?? old
        if (next !== old) events.push({ type: 'assign_community', nodeId: g.nodeIds[i], community: next, previousCommunity: old })
      }
    }
    const final = label.map((old) => number.get(old) ?? old)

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
        moves,
        rounds,
        converged,
        ...(converged ? {} : { reason: `stopped after ${MAX_ROUNDS} passes before the labels settled` }),
      },
    })
    return events
  },
}
