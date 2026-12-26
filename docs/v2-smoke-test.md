# v2.0 browser smoke test

The automated tests prove each algorithm's events and results, but not how the
page looks and behaves in a browser. Run through this list once before tagging
v2.0.0 and note anything that fails: the algorithm, what you did, what you saw.

Setup: `npm run dev`, then open http://localhost:5173. Tick a box when it
behaves as described. "Generate" means the random graph generator with the shape
named; about 8-12 nodes is enough unless a line says otherwise. Use the Start
and Goal selectors when an algorithm needs them.

## 1. The picker
- [ ] Clicking the algorithm box opens a list of all 28 algorithms, grouped in this order of
      families: Traversal, Shortest Path, All-Pairs Shortest Path, Minimum Spanning Tree,
      Ordering, Connectivity, Network Flow, Bipartite Matching, Eulerian Trails, Graph
      Coloring, Ranking, Community Detection, Tours (TSP). Each row shows its family, a
      one-line description, what graph it needs and its time complexity.
- [ ] Typing narrows the list (try dinic, "shortest path", flow, bipartite): every word must
      match, the best match is first and highlighted, and a search with no match says so.
- [ ] Up and Down move over all rows (greyed-out ones can be chosen too), Enter chooses and Escape closes
      the list. In the box, Space types a space and Left/Right move the caret; neither
      plays nor steps.
- [ ] After choosing, the box loses focus, a details card shows the description, a "Needs:"
      line and the time and space complexity, and Space plays the run. Clear empties the
      choice.
- [ ] Graph tab: choose Dinic in the dock. The shape list switches to "For the chosen algorithm", the
      Directed and Weighted boxes disappear, and a hint says it uses 3 to 12 nodes. Generate builds a
      directed flow network from A, and Play ends in a max-flow result. Ctrl+Z restores the old graph.
- [ ] The same for Bellman-Ford (some negative weights), Hierholzer, Hopcroft-Karp, Tarjan, Held-Karp and
      Louvain: every Play ends with an answer, never a "Finished: ..." line.
- [ ] Picking Dense by hand keeps Dense while an algorithm is chosen, and the two boxes return. With
      Held-Karp chosen, 40 in Nodes still gives 8 nodes.
- [ ] The "Generate a graph for this algorithm" button in the details card builds the same kind of graph,
      replaces the graph in one undoable step, and clears the old run.
- [ ] Empty graph: a "Start a graph" card sits under the canvas. With no algorithm chosen it offers
      "Generate a random graph" and says to choose an algorithm; with Dinic chosen it also offers a graph
      for Dinic. Clicking an empty part of the canvas still adds a node, and the card goes away with the
      first node. Clear and Ctrl+Z back to an empty graph both bring it back. Dark mode and a narrow
      window both look right.
- [ ] "Load an example" (on the empty card and under the chosen algorithm) loads a tidy graph, says what
      to watch for, runs to an answer, and Ctrl+Z restores the old graph.
- [ ] No sideways scrollbar under the canvas, a 10-node adjacency matrix shows every column, and the
      Nodes label sits beside its box.
- [ ] Fresh load: "Try Dijkstra" then Play runs at once, and the canvas, algorithm box and Play button are
      visible without scrolling.
- [ ] During a run the step sentence and colour key are under the canvas, "Next key step" advances to a
      change in the result, and the Explain log stops at the current step until "Show all steps".
- [ ] Draw a graph and reload: it is still there. Open a share link in a new tab: the shared graph shows at once
      (without opening Tools), and Ctrl+Z brings your own graph back.
- [ ] An algorithm that cannot run on the current graph is greyed out with the
      reason beside it (for example Hopcroft-Karp on a triangle says it
      requires a bipartite graph).

## 2. Older families (a quick look; these predate v2)
- [ ] Traversal: generate "random", run BFS, DFS and Count Reachable Nodes from a
      start node; nodes light up in order and the log explains each step.
- [ ] Shortest path: generate "random" weighted; run Dijkstra, Bellman-Ford, A*
      and Bidirectional Search with a start and a goal; distances appear on nodes.
- [ ] Spanning tree: generate undirected weighted; Prim, Kruskal and Boruvka end
      with highlighted tree edges and the same total weight.
- [ ] Ordering: generate "dag"; Kahn's and DFS topological sort both finish.
- [ ] Connectivity: Tarjan's and Kosaraju's SCC on a directed graph with two
      cycles; Bridges and Articulation Points on an undirected graph.
- [ ] All-pairs: Floyd-Warshall and Johnson's on a small directed weighted graph
      finish. Generate 55 nodes and pick Floyd-Warshall: a memory warning shows.

## 3. v2 families
- [ ] Network flow: a directed weighted graph with a source and a sink. Pick the
      source as Start and the sink as Goal; run Ford-Fulkerson, Edmonds-Karp and
      Dinic. Edges read flow/capacity, flowing edges are blue, full ones orange,
      "Flow: N" shows in the corner, and the end shows the minimum cut as red
      dashed edges. All three report the same maximum flow.
- [ ] Bipartite matching: generate "bipartite", run Hopcroft-Karp. Matched edges
      turn orange and "Flow: N" is the number of matched pairs.
- [ ] Euler trails: on a triangle, Hierholzer's finds a circuit; the walk goes
      forward in amber, then edges turn violet with step numbers counting down.
      On a path of 4 nodes it finds a path. On a star with 4 leaves the log ends
      with "Finished: no Euler trail exists because ... odd number of edges".
- [ ] Graph coloring: on a 5-cycle, Greedy ends with 3 colors; Exact Coloring
      shows colors being put on, taken back off, and settling on 3. Each node
      prints "color N". Add a self-loop: "no proper coloring exists ...".
- [ ] PageRank: generate a directed graph. Nodes shade from pale to strong blue and
      print "rank 0.xxx"; the last pass says the scores have settled.
- [ ] Community detection: draw two groups of 4 nodes, fully connected inside each,
      plus one edge between the groups. Louvain ends with 2 communities. Label
      Propagation may end with 1 (a known weakness). Nodes print "community N".
- [ ] Tours: on 5 or 6 nodes with weighted edges forming a cycle through all of
      them, Held-Karp logs a few "Solved every route through k of the m other
      nodes" lines, then draws the tour in violet with numbered steps. Delete one
      edge so no cycle exists: the log ends with "no tour exists".

## 4. Scale warnings
- [ ] Generate about 45 nodes and pick Exact Coloring: a warning about its search
      limit shows before you run it.
- [ ] Generate about 20 nodes and pick Held-Karp: a warning says it accepts at most
      16 nodes and the run stops without a tour.

## 5. Across the app
- [ ] Step forward and back, drag the scrubber, and press Reset during a run from
      each new family; highlights follow the step you are on.
- [ ] Switching to another algorithm after a run clears the old highlights.
- [ ] Undoing a graph edit after a run works and does not leave stale colors.
- [ ] The comparison table lists all 28 algorithms, shows reasons for the ones
      that cannot run on the current graph, and has no blank complexity cells.
- [ ] Export a trace report for one new algorithm (for example Louvain) and it
      opens as a printable page.
- [ ] A share link round-trips a graph you drew.

## Reporting
Reply with "all pass", or list each failure as: algorithm - what you did - what
you saw instead. A rough description is enough.
