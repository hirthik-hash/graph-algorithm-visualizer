# Graph Algorithm Visualizer - v2 plan

Direction: grow v1.1.0 into a Graph Algorithms Laboratory (learn, compare,
experiment), then a Routing Lab / network simulator. Work is staged; each
day ends in a tested, building, committed state.

## Status

- v1.1.0 released: Milestones 1-7 complete, 425 tests.
- v2.0 Day 1 DONE: Kosaraju's SCC, commit 524abbf, 437 tests (44 files).
- v2.0 Day 2 DONE: Bidirectional Search, 451 tests (45 files).
- v2.0 Day 3 DONE: Boruvka's MST, 464 tests (46 files).
- v2.0 Day 4 DONE: Johnson's, 477 tests (47 files).
- v2.0 Day 5 DONE: flow foundation (events, category, explanations), 478 tests
  (47 files).
- v2.0 Day 6 DONE: Ford-Fulkerson and Edmonds-Karp, 509 tests (48 files).
- v2.0 Day 7 DONE: network flow shown on the canvas, 517 tests (49 files).
- v2.0 Day 8 DONE: Dinic's algorithm, 535 tests (50 files).
- v2.0 Day 9 DONE: Hopcroft-Karp bipartite matching, 546 tests (51 files).
- v2.0 Day 10 DONE: Hierholzer's Euler paths and circuits (with the trail display), 562
  tests (52 files).
- v2.0 Day 11 DONE: graph coloring (greedy and exact), 585 tests (54 files).
- v2.0 Day 12 DONE: PageRank (with the rank display and an exact-coloring scale warning),
  606 tests (57 files).
- v2.0 Day 13 DONE: Label Propagation community detection (with the community display and
  a modularity score), 625 tests (59 files).
- v2.0 Day 14 DONE: Louvain community detection, 638 tests (60 files).
- v2.0 Day 15 DONE: Held-Karp exact TSP (with a scale warning above 16 nodes), 657 tests
  (62 files). Item 7 of the order list is complete.
- Next: decide the V2.0 wrap-up from the order list.

## Stages

- V2.0 Core Algorithm Expansion: finish the major algorithm families.
- V2.1 Algorithm Intelligence: searchable grouped algorithm picker, richer
  comparison, challenge mode, presets, graph generators, benchmarking.
- V2.2 Routing Lab: routers and links (cost, latency, bandwidth, loss,
  status), routing tables, link/router failures, dynamic recalculation,
  packet visualization.
- V2.3 Network Simulation: traffic, congestion, failures and recovery over
  time, as experiments.

## V2.0 order (by dependency; adjust as needed)

1. Kosaraju's SCC - DONE (pairs with Tarjan's for comparison).
2. Bidirectional Search - DONE (standard queue events only, no new event type;
   a "frontiers met" event is a possible later follow-up).
3. Boruvka's MST - DONE (reuses union-find and add_to_mst).
4. Johnson's - DONE (Bellman-Ford potentials, Dijkstra per source; summary
   events, no matrix grid yet).
5. Flow foundation - DONE: edge weight is reused as capacity, plus flow events
   and a flow category. (The graph model had weight but no capacity/flow, so
   this was an architecture day before any flow algorithm.)
6. Ford-Fulkerson and Edmonds-Karp DONE (Day 6), Dinic DONE (Day 8), Hopcroft-Karp
   matching DONE (Day 9).
7. Euler path/circuit (DONE, Day 10), graph coloring (DONE, Day 11), PageRank (DONE, Day 12; first iterative numeric
   algorithm), community detection (DONE, Days 13-14), TSP / Held-Karp (DONE, Day 15; small graphs only,
   reuse the scale-warning system).

## Graph builder from a description (planned, V2.1)

Type what you want instead of drawing it: say what kind of graph it is
(directed or undirected, weighted or not) and give the edges with their
weights, for example "S -> A 3, A -> T 2, S -> B 2", and the app builds the
nodes and edges and lays them out. Notes for when it is built:
- First check what the existing CSV import and the random generator already
  cover, and reuse their parsing and layout code instead of adding a third path.
- Parse strictly and report problems line by line (unknown arrow, a missing
  weight in a weighted graph, a repeated edge id).
- Build through the existing graph model functions so every invariant still
  holds, as a single undoable step.
- Later idea: also accept a plain sentence such as "a directed weighted graph
  with these edges" by mapping it onto the same fields with simple rules (the
  project is client-side only, so no external service). The strict format
  stays the source of truth.

## Architecture rule

Algorithm -> events -> step engine -> highlights -> explanation ->
playback -> comparison -> learning / benchmark / routing.
Algorithms only emit structured events; features consume events. A new
event type is a compile error until it is wired into explainEvent,
highlights and the category dropdown (by design).

## Working agreements

- Each day is delivered as small PowerShell here-string chunks, each safe
  to apply on its own, ending in a check command; final chunk has npm test,
  npx eslint src, npm run build, the expected test count, and a git commit.
- README.md and CHANGELOG.md are updated at the end of every day.
- Keep new files ASCII-only. Never rewrite a file containing non-ASCII
  characters (for example compare.ts) from a paste; edit it in place with
  a byte-safe UTF-8 script. Read files into chat with -Encoding UTF8.
- Do not claim code is verified unless it ran against the real repo.
