# Changelog

All notable changes to this project. Format loosely follows
[Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added
- **v2.1 Day 17 - Workspace shell.** The page is now a workspace: the graph canvas
  stays in view on the left (sticky on wide screens) and everything else sits in
  tabs on the right: Graph (generator, editing, import/export), Run, Compare,
  Analyze, Learn and Tools, with the same panels as before. A tab's panel is built
  the first time it is opened and then kept, so typed text survives switching
  tabs, and panels you never open are never built. The Graph tab opens first on an
  empty graph and the Run tab otherwise; the tabs work with the arrow keys, Home
  and End; narrow screens stack the canvas above the tabs.
  6 new tests (663 total).
- **v2.1 Day 18 - Algorithm dock.** Choosing and driving a run now sits under the
  canvas in one bar that stays in view with the graph: the algorithm picker, the
  start and goal selectors (named Source and Sink for the flow algorithms), the
  notices that belong with them (why an algorithm cannot run, size warnings, a run
  cleared by a graph edit), the play and step buttons, the speed and the scrubber.
  The step explanation, the Why breakdown and the event log moved to a new Explain
  tab, with a hint before a run starts. The keyboard shortcuts (arrows, Space,
  Home, End) now work from every tab, and no longer also fire when the arrow keys
  move between tabs (a Day 17 bug). The picker's group order and labels are tested
  code, and a test fails if an algorithm's category has no group.
  6 new tests (669 total).
- **v2.1 Day 19 - Searchable algorithm picker.** The algorithm dropdown is now a
  search box with a list under it: type a name, a topic or a kind of graph and the
  best matches come first (every word must match; case and punctuation are
  ignored, so "bellman ford" finds Bellman-Ford). With the box empty the list is
  grouped like the old dropdown. Each row shows the algorithm family, a one-line
  description, what graph it needs and its time complexity, and an algorithm that
  cannot run on the current graph is greyed out with the reason. Up and Down skip
  the greyed-out rows, Enter chooses and Escape closes; the chosen algorithm keeps
  its description, needs and complexity under the box, with a Clear button. The
  "needs" text is generated from each algorithm declared requirements, so it cannot
  disagree with what the picker enforces, and a test fails if a registered
  algorithm has no info entry. Count Reachable has no complexity row yet and shows
  "not listed".
  51 new tests (720 total).
- **v2.1 Day 20 - Graphs for the chosen algorithm.** The graph generator can now build a
  graph that suits the algorithm chosen in the dock: a flow network whose source reaches
  the sink, a graph with an Euler circuit, a directed graph with several strongly
  connected components, a graph with negative edges but no negative cycle, a bipartite
  graph for matching, a small complete graph for Held-Karp, and so on (14 recipes for the
  28 algorithms). "For the chosen algorithm" is the first entry of the shape list and the
  default while an algorithm is chosen; the algorithm sets direction, weights and size,
  and a node count outside what the recipe supports (for example above 8 for Held-Karp)
  is moved to the nearest limit. A "Generate a graph for this algorithm" button sits under
  the chosen algorithm in the dock. Every guarantee holds by construction for any seed,
  and a test fails if an algorithm has no recipe, if a generated graph does not meet the
  requirements the algorithm declares, or if a real run on it ends without an answer.
  The generator form is split from its store wiring so it can be tested.
  27 new tests (747 total).
- **Count Reachable Nodes complexity.** The comparison table and the picker now show
  O(V + E) time and O(V) space for Count Reachable Nodes (the same breadth-first walk
  as BFS), so every registered algorithm has a complexity row; the picker shows "not
  listed" only for an id with no row. No tests added (747 total).
- **v2.1 Day 21 - Empty-canvas prompt.** While the graph has no nodes, a card over the canvas
  offers to start one: "Generate a graph for" the chosen algorithm (the Day 20 graphs) when an
  algorithm with a recipe is chosen, and "Generate a random graph" always, plus a hint that
  clicking the canvas adds a node. Only the card takes clicks, so drawing a first node works
  as before, and the card returns after Clear or Undo to an empty graph. It is shown from
  App.tsx, so GraphCanvas.tsx is unchanged. The curated Example button comes with the
  example graphs.
  3 new tests (750 total).
- **Fixes after the first browser check.** The "Start a graph" card sits under the canvas, so it
  no longer blocks the click that adds a first node. An algorithm that cannot run on the current
  graph is still greyed out with its reason but can be chosen, so a graph can be generated for it.
  The generator starts at 6 nodes. No tests added (750 total).
- **v2.1 Day 22 - Hand-built example graphs.** Every algorithm has an example chosen to show what
  it does (14 graphs, one per graph recipe): a weighted graph where the cheapest route is not the
  shortest, the textbook flow network with maximum flow 23, a tour where nearest-neighbour loses,
  and so on. "Load an example" is on the "Start a graph" card and under the chosen algorithm,
  with a line on what to watch for. Flow, spanning-tree weight and tour cost are checked by
  brute force in the tests.
  14 new tests (764 total).
- **UI phase 1 - layout fixes.** New graphs have 6 nodes wherever they are made. The canvas no
  longer causes a sideways scrollbar, the adjacency matrix is more compact, and the generator
  label and box stay together.
  1 new test (765 total).
- **UI phase 2 - the first minute.** Random graphs are weighted by default, the empty canvas offers
  "Try Dijkstra", a subtitle says what the app does, rename, edit-edge and import/export start
  collapsed, and the canvas is shorter on wide screens so the controls fit. A start or goal node
  left over from an earlier graph no longer stops a run.
  3 new tests (768 total).
- **UI phase 3 - watching a run.** The sentence for the current step and a colour key sit under
  the canvas, "Next key step" jumps over queue traffic to the next change in the result, and the
  Explain log shows only the steps reached (with "Show all steps") and follows the current one.
  5 new tests (773 total).
- **UI phase 4a - share links and autosave.** A share link now opens its graph whichever tab is
  showing (it only worked after opening Tools). The graph is saved in the browser and restored on
  the next visit; a share link wins, and Ctrl+Z brings your own graph back.
  3 new tests (776 total).

## [2.0.0] - 2026-12-08

Version 2.0 turns the visualizer into a graph algorithms laboratory: 28
algorithms in 13 picker groups (up from 13 algorithms) and 657 tests (up
from 425).

- New families: network flow (Ford-Fulkerson, Edmonds-Karp, Dinic), bipartite
  matching (Hopcroft-Karp), Euler trails (Hierholzer), graph coloring (greedy
  and exact), PageRank, community detection (Label Propagation, Louvain) and
  exact TSP (Held-Karp), plus Kosaraju's SCC, Bidirectional Search, Boruvka's
  MST and Johnson's all-pairs algorithm.
- New ways to see a run: flow on the edges with the minimum cut, numbered
  trails and tours, node colors and communities, and rank shading, each driven
  by its own event type and explained in plain English.
- A run that cannot produce an answer now says why in the log (for example "no
  Euler trail exists because ..."), and size warnings cover Exact Coloring and
  Held-Karp as well as Floyd-Warshall.
- docs/v2-smoke-test.md lists the browser checks to run before a release.

The day-by-day entries follow.

### Added
- **v2.0 Day 1 - Kosaraju's Strongly Connected Components.** The two-pass
  counterpart to Tarjan's (a DFS, then a DFS on the transposed graph), so the
  two can be compared directly in the comparison table: same components,
  different route, about 1.9x the events on the classic two-cycles example.
  Iterative, so a 20,000-node chain can't overflow the call stack.
  Cross-checked against a brute-force reachability reference and against
  Tarjan's, each on 60 random directed graphs. 12 new tests (437 total).
- **v2.0 Day 2 - Bidirectional Search.** Two breadth-first searches, one from
  the start and one from the goal, that meet in the middle and return the path
  with the fewest edges (edge weights are ignored). On a 1,093-node branching
  tree it visits 12 nodes where a one-sided BFS visits 1,093. On directed
  graphs the backward search walks edges in reverse, so its edge events appear
  swapped. It uses only the standard queue events (no new event type), so the
  two frontiers share the canvas colors. Checked against plain BFS distances
  on 120 random graphs. 14 new tests (451 total).
- **v2.0 Day 3 - Boruvka's Minimum Spanning Tree.** The third MST algorithm,
  alongside Prim's and Kruskal's: every component picks its own cheapest
  outgoing edge in parallel rounds and the chosen edges are added together,
  finishing in at most about log2(V) rounds. Picks exactly the edges
  Kruskal's picks (checked on 120 random graphs, ties included) and matches a
  brute-force minimum on 40 small ones. Standard events only. 13 new tests
  (464 total).
- **v2.0 Day 4 - Johnson's All-Pairs Shortest Paths.** The sparse-graph
  counterpart to Floyd-Warshall that still allows negative edges:
  Bellman-Ford gives every node a potential, edges are reweighted so none is
  negative, Dijkstra runs from every node, and the reweighting is undone.
  Gives exactly Floyd-Warshall's distance matrix and the same negative-cycle
  verdict (checked on 140 random graphs, directed and undirected), agrees
  with Bellman-Ford from every source, and verifies that the potentials make
  every reweighted edge non-negative. Each source is shown as one summary
  step rather than a full Dijkstra replay, and no matrix grid is drawn yet
  (the matrix is in the finish result). 13 new tests (477 total).
- **v2.0 Day 5 - Network flow foundation.** The groundwork for the flow
  algorithms, with no algorithm yet: three new event types (a flow change on
  an edge, an augmenting path with its bottleneck, and the final minimum
  cut), plain-English explanations for each, and a new "Network Flow" group
  in the algorithm picker (hidden until the first flow algorithm exists).
  Flow algorithms will read an edge's weight as its capacity, so the graph
  model, save format and sharing links do not change. 1 new test (478 total).
- **v2.0 Day 6 - Ford-Fulkerson and Edmonds-Karp maximum flow.** The first two
  flow algorithms, on one shared residual-graph engine: edge weights are
  capacities, the start node is the source and the goal node is the sink.
  Each finds augmenting paths (depth-first, then breadth-first, which always
  takes the fewest edges), pushes the bottleneck along them, pulls flow back
  along reverse arcs when needed, and ends by reporting the minimum cut.
  Checked against a brute-force minimum cut on 120 random networks, with flow
  validity and the max-flow min-cut equality checked on 80 more, and
  Edmonds-Karp's non-decreasing path lengths confirmed. A search narrates
  only the arcs that extend it, and a run stops with a clear error after
  20,000 augmenting paths. 31 new tests (509 total).
- **v2.0 Day 7 - Network flow on the canvas.** A flow run now shows on the graph
  itself: edges a run has touched read "flow/capacity" instead of the plain
  weight, edges that carry flow are drawn in blue and full edges in orange,
  the edge just changed is highlighted, the running total appears in the
  corner, and at the end the minimum cut is drawn as red dashed edges with its
  source side outlined. Everything is still derived from the event stream: the
  highlights now track the latest flow per edge, the total and the cut. 8 new
  tests (517 total).
- **v2.0 Day 8 - Dinic's maximum flow.** The third flow algorithm, on the same
  engine. Each phase gives every node a level with a breadth-first search (shown
  as the node's distance label), then pushes a blocking flow along arcs that go
  exactly one level deeper, with a current-arc pointer so a dead end is never
  retried. Phases are bounded by V - 1 whatever the capacities. It finds the
  same maximum flow as Edmonds-Karp and Ford-Fulkerson and needs far fewer
  events (about 4,000 on an 80-node complete graph, against 1.9 million for
  Ford-Fulkerson with large capacities). It also runs through the shared
  max-flow test suite. 18 new tests (535 total).
- **v2.0 Day 9 - Hopcroft-Karp bipartite matching.** Pairs up the two sides of a
  bipartite graph (students and projects, workers and jobs) as fully as
  possible: a level search over alternating steps, then a depth-first search
  that flips shortest augmenting paths, in about sqrt(V) phases. The two sides
  come from the analyzer's 2-colouring, direction and weights are ignored, and
  the picker greys the algorithm out for a graph that is not bipartite (a new
  bipartite requirement), under a new "Bipartite Matching" group. A matching is
  a flow of 0 or 1, so it reuses the flow events: matched edges are drawn as
  full edges and the corner total counts matched pairs. Checked against a
  brute-force search on 60 small graphs and against Edmonds-Karp's maximum flow
  on 40 larger ones. 11 new tests (546 total).
- **v2.0 Day 10 - Hierholzer's Euler paths and circuits.** Finds a walk that uses
  every edge exactly once, on directed and undirected graphs (parallel edges and
  self-loops included). Whether one exists is decided first by degree counting
  and connectivity, and when none does the run says why (for example "4 nodes
  have an odd number of edges"), through a general rule that a finish event
  carrying a text reason is explained with it. The walk and its splices are
  narrated, and each edge is announced at its final position in the trail as
  the walk unwinds (a new trail_edge event); the canvas draws trail edges in
  violet with their step numbers. A circuit starts at the chosen node, a path
  at the node the degrees dictate. Checked against a brute-force search over
  all walks on 160 random multigraphs. 16 new tests (562 total).
- **v2.0 Day 11 - Graph coloring.** Two ways to give adjacent nodes different
  colors: greedy (Welsh-Powell: most connected first, smallest free color, at
  most max-degree + 1 colors but not always optimal) and an exact DSATUR
  backtracking search that finds the chromatic number for small graphs. The
  exact search stops early at a clique lower bound, and at a step limit on large
  hard graphs, where it says so and still returns a valid coloring. Nodes are
  filled from a 10-color palette and print their color number, and backtracking
  shows colors being taken back off (a new color_node event carries the
  display). Direction and weights are ignored, and a self-loop is reported as
  impossible. The exact results are checked against brute force on 60 random
  graphs, Petersen (3 colors) and the triangle-free Groetzsch graph (4 colors).
  23 new tests (585 total).
- **v2.0 Day 12 - PageRank.** Scores every node by the attention that flows to it,
  repeating one pass until the scores stop changing (damping 0.85; a node with
  no outgoing links spreads its score evenly; the scores add up to 1). Every
  pass is an event (a new rank_update event), and the canvas shades nodes from
  pale to strong blue as their score rises and prints the score underneath.
  Undirected edges link both ways, parallel edges count separately and weights
  are ignored. Checked against a direct solution of the PageRank equations on 60
  random multigraphs, a hand-derived value, and the property that each pass
  shrinks the change by at least the damping factor. Exact coloring also gets a
  scale warning above 40 nodes, where its search can reach its step limit.
  21 new tests (606 total).
- **v2.0 Day 13 - Label Propagation community detection.** Every node starts in a
  community of its own and repeatedly adopts the label most common among its
  neighbors until nothing changes; communities show in the same palette as graph
  coloring, with their number printed (a new assign_community event). The usual
  random tie-breaks are replaced by fixed ones so every run is identical, and a
  node keeps its label on a tie, which makes each switch strictly increase the
  edges whose ends agree, so it always settles. A new modularity score is
  reported with the result, checked against an independent matrix formula,
  hand-worked values (two 4-cliques joined by an edge score 0.4231) and the
  karate club. A known weakness is recorded in a test: two cliques joined by a
  single edge can merge into one community (it depends where the edge attaches),
  which Louvain avoids.
  19 new tests (625 total).
- **v2.0 Day 14 - Louvain community detection.** Finds communities by directly
  improving modularity: every node starts alone and moves to the neighboring
  community that raises modularity most, then each community collapses into one
  supernode and the process repeats on the smaller graph, so whole groups merge
  (shown as consecutive per-node events). Each move uses an exact integer score
  and strictly raises modularity, so it always settles and, unlike label
  propagation, keeps two cliques joined by one edge apart (modularity 0.4231).
  On the karate club it reaches 0.4188, against 0.188 for label propagation and
  a best possible 0.4198. Every move is checked against an independent
  matrix-form modularity.
  13 new tests (638 total).
- **v2.0 Day 15 - Held-Karp exact TSP.** Finds the cheapest cycle that visits every
  node once using the graph's own edges, by remembering the best route for every
  subset of nodes (about n^2 * 2^n steps instead of (n - 1)!). Directed edges are
  used in their own direction, parallel edges use the cheapest, unweighted graphs
  count 1 per edge, negative weights work, and when no such cycle exists it says
  so. The subset table is reported one layer at a time (a new subset_layer event)
  and the final tour is drawn and numbered with the trail_edge event from the
  Euler trails. It refuses graphs above 16 nodes, with a scale warning before the
  run. Checked against trying every ordering on 160 random graphs, the classic
  four-city example (cost 80) and a 16-node ring.
  19 new tests (657 total).

## [1.1.0] — v1.0 → v2.0 evolution, Milestones 1–6

The `v1.0.0` baseline reviewed as an actual product, then improved
deliberately rather than by adding features on impulse — an audit first,
fixes chosen from it, then depth, performance, and new algorithm families.

### Added
- **Milestone 1 — Baseline audit.** `docs/audit-v1.md`, a section-by-section
  product audit grounded in the real v1.0 code (not a generic checklist), and
  `docs/roadmap-v2.md`, the milestone plan that followed from it. One
  regression test closing a real coverage gap found while auditing: undo/redo
  correctly invalidates a loaded algorithm run.
- **Milestone 2 — Targeted fixes.** The algorithm picker now groups by
  category and greys out (with the specific reason) any algorithm that can't
  run on the current graph. A hint in the edge-editing panel points to the
  newer canvas-inline weight editor. A floating "weight: N" badge appears
  above the pending source node while a connection is in progress, so the
  weight the next edge will use is visible right where you're about to click.
- **Milestone 3 — Navigation.** Everything below the always-visible canvas is
  now grouped into five collapsible sections (Graph, Algorithms, Analysis,
  Learning, Tools) instead of fourteen panels in one long scroll.
- **Milestone 4 — Step reasoning.** A deeper "Why" breakdown under the
  existing one-line step explanation, for Dijkstra, Bellman-Ford, and A*:
  the predecessor's distance, the edge weight, the resulting candidate, and
  the comparison against what was already known — reconstructed from the
  event stream itself, not hardcoded per algorithm.
- **Milestone 5 — Performance pass.** A non-blocking warning when
  Floyd-Warshall's memory footprint could matter for the current graph,
  computed live rather than a generic disclaimer. Real scale tests: a
  120-node Floyd-Warshall run, every registered algorithm across all 7
  generator shapes (weighted/unweighted, directed/undirected) at 80 nodes,
  hand-built self-loop/parallel-edge and disconnected graphs at real scale
  (the generator can't produce the first two by construction), and a 500-row
  CSV import.
- **Milestone 6 — Connectivity algorithms.** Tarjan's Strongly Connected
  Components and Bridges & Articulation Points, both iterative (no recursion,
  so a 20,000-node graph can't overflow the call stack), both cross-checked
  against an independent brute-force reference on dozens of random graphs.
  Three new event types (`scc_found`, `bridge_found`,
  `articulation_point_found`) and a new `connectivity` algorithm category,
  both wired in wherever the type system could enforce it.

### Fixed
- CSV import silently failed to recognize a valid header when it carried a
  leading UTF-8 byte-order mark or quoted cells (both common when exporting
  from Excel).
- Adjacency-matrix, adjacency-list, and CSV imports placed every node at
  `(0, 0)`, stacking them in the canvas's corner instead of spreading them
  out (JSON import was unaffected, since it carries real positions).
- The random generator's node-count field could turn "delete 1, type 8" into
  "18": it clamped to a minimum value on every keystroke, including while
  temporarily empty, forcing a stray digit back in before a new one could be
  typed.
- Kruskal's and Bellman-Ford briefly disagreed with the model's own "hidden
  weights are ignored on an unweighted graph" rule (an unweighted-graph run
  could use leftover stored weights). Caught while building Day 9.
- A blocked pop-up for "Export trace as PDF" now falls back to downloading
  the report as an `.html` file instead of just failing silently.

### Investigated, no code change needed
- A reported "entering 2 gives 4" edge-weight bug was traced end to end
  (input → store → model → render) with no arithmetic fault found anywhere
  in the chain; the likely cause was the pending-weight field being easy to
  lose track of, which Milestone 2's floating badge addresses directly.

## [1.0.0] — Complete 23-day plan + post-plan additions

The original master plan, executed day by day (19 delivery days once a few
were split or pulled forward), plus everything added immediately after it
was finished.

### The 23-day plan
Repo/model scaffolding; the SVG canvas with click/drag/connect/delete
gestures; derived adjacency matrix/list/edge-list views; a structural
analyzer (degrees, components, cycles, DAG check, bipartite check); the
`AlgorithmEvent` schema and step engine; BFS, DFS, Dijkstra, Bellman-Ford,
Floyd-Warshall, Prim's, Kruskal's, Kahn's and DFS topological sort, and A*;
a generic `explainEvent`; the algorithm registry (proven with a deliberately
trivial 11th algorithm, `countReachable`); shared test fixtures; an algorithm
comparison table; a random graph generator (7 shapes); Code↔Graph Sync
pseudocode for 4 algorithms; Quiz Mode (live-generated questions, 3 types);
JSON/adjacency-matrix/adjacency-list/CSV import and export; URL-based sharing
with no backend; trace export and canvas PNG export; keyboard step-through;
an accessibility and mobile pass; and README/CONTRIBUTING/deployment docs
plus a GitHub Pages Actions workflow and an algorithm-request issue template.

### Post-plan additions
Inline edge-weight editing directly on the canvas; Undo/Redo for every graph
edit, with a capped whole-graph-snapshot history and correct redo-branch
clearing.

**329 tests** at the close of the 23-day plan; **361 tests** once undo/redo
landed.
