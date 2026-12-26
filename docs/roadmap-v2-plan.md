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
- v2.0.0 released (tag v2.0.0) and pushed to GitHub.
- v2.1 Day 17 DONE: workspace shell (canvas beside tabbed panels), 663 tests (64 files).
- v2.1 Day 18 DONE: algorithm dock and the Explain tab, 669 tests (66 files).
- v2.1 Day 19 DONE: algorithm info table and searchable picker, 720 tests (71 files).
- v2.1 Day 20 DONE: graphs for the chosen algorithm (14 recipes, a shape in the generator and a
  button in the picker), 747 tests (75 files).
- v2.1 Day 21 DONE: empty-canvas prompt (a graph for the chosen algorithm or a random one), 750
  tests (77 files).
- v2.1 Day 22 DONE: hand-built example graphs and the buttons to load them, 764 tests (79 files).
- Next: UI redesign from the review of the deployed app, one phase at a time, each checked before the
  next, with no change to algorithm, model or engine behaviour: 1 bugs and mismatches (clipped matrix,
  scrollbar, step counter, one default of 6 nodes, Nodes wrap) DONE; 2 first minute DONE; 3 watching a run DONE;
  4 editing modes (autosave and share links DONE); 5 mobile; 6 polish and accessibility.
- Open: tags v1.0.0 and v1.1.0 on GitHub (not checked), the full docs/v2-smoke-test.md run,
  the browser checks of the Day 19 picker, the Day 20 generator and the Day 21 prompt, and deleting the unused
  src/ui/CollapsibleSection.tsx.
- Open (layout, to do last): the Nodes label and box in the generator panel wrap onto two lines.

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

## V2.1 plan (revised after the v2.0 review)

Why the order changed: with 28 algorithms, the app's structure is now its
weakest part, not its algorithms. Findings from using the v2.0 build:
- The canvas, the playback controls and the explanation log sit in one tall
  scrolling column, so once you scroll down to "Run an algorithm" the canvas is
  off screen and you cannot watch the graph while stepping.
- Getting started is buried: the generator is at the very bottom, and an empty
  canvas offers no starting point (no examples, no prompt).
- One native dropdown holds 28 algorithms in 13 groups, with no search, no
  description and no hint of what kind of graph each one needs.
- A run's result (the max-flow value, the tour cost, modularity, the number of
  colors) only exists in the event log or the exported trace, never as a result.
- The colors, shading and numbering of the newer displays have no legend.
- Controls are cramped and unevenly styled, and the page has little visual
  hierarchy.

Order (each step ends tested, building and committed; the UI steps change no
algorithm code, and any new logic they need is pure and unit-tested):
1. Workspace shell: a two-pane layout with the canvas and playback bar sticky on
   the left and a tabbed side panel on the right (Explain, Graph, Analyze,
   Compare, Learn, Tools). Existing panels move into tabs unchanged; narrow
   screens stack.
2. Playback dock: algorithm, start/goal, play/step/speed and the scrubber in one
   bar that stays visible; the step explanation and event log live in the Explain
   tab next to the canvas; warnings and notices stay beside the picker.
3. Algorithm info and picker: an info table (one-line description, what graph it
   needs, complexity, family) with a test that every registered algorithm has
   an entry, and a searchable grouped picker that shows it, keeping the greyed-out
   reasons.
4. Examples and empty state: an example-graph library (at least one per family,
   built through the graph model), "Load an example for this algorithm", and an
   empty-state prompt on the canvas with Generate / Example / Draw choices.
5. Result card and legend: the finish result shown as a readable result (per
   algorithm, tested), and a legend for the node and edge styles in use.
6. Visual polish: design tokens (spacing, color, type), a canvas background,
   consistent controls and focus states, optional light theme.

After that, the rest of V2.1: pseudocode sync for the algorithms that lack it
(only 4 of 28 have it), challenge mode, graph layouts (circle, force-directed,
layered) and the text graph builder, and benchmarking.
