# Handoff: working on this project with an AI assistant

Read this first in a new chat. It holds what does not change from day to day.
What is done and what comes next lives in docs/roadmap-v2-plan.md (the Status
list and the V2.1 plan); `git log --oneline -10` shows the latest commits.

## The project

Graph Algorithm Visualizer: React 19 + TypeScript (strict, pinned to exactly
6.0.3) + Vite + Vitest + ESLint + Zustand, with a raw SVG canvas and no backend.
Repo: D:\graph-algorithm-visualizer, GitHub hirthik-hash/graph-algorithm-visualizer,
branch main, released as v2.0.0 (28 algorithms in 13 picker groups). The owner
works in Windows PowerShell 5.1.

## How the assistant delivers work

- Small PowerShell chunks, each safe to apply on its own and ending in a check
  command (a file-exists listing, tsc, eslint, a focused test run). The last chunk
  of a day is npm test, npx eslint src, npm run build, the exact expected test
  count, and a git add plus commit. If a reply would be long, split it into parts
  and wait for "next": one very long reply once cost days.
- New files go in with here-strings: @'...'@ | Set-Content -Path "..." -Encoding utf8.
  A script that edits several files is all-or-nothing: check every anchor first,
  write only if every check passes, and refuse to run twice (a marker guard).
- README.md and CHANGELOG.md are updated at the end of every day (entries go
  under [Unreleased]), and so is the status list in docs/roadmap-v2-plan.md.
- Always state the exact expected test count and file count.
- Say what was and was not run. The assistant's own sandbox cannot see this repo:
  it builds a scratch project with stand-ins and tests edit scripts on mock
  copies of the files, so only the owner's own npm test, build and browser are
  proof. Never call something verified that only ran against stand-ins, and never
  describe how the page looks without having seen it.
- Tests are checked by breaking the code on purpose (mutation checking): a test
  that still passes with the code broken gets rewritten. Algorithms are checked
  against an independent reference (brute force, or a different formula), not
  against themselves.

## Things that have bitten before

- Files with non-ASCII characters (accents, dashes, arrows, the multiplication
  sign, the ellipsis) must never be rewritten from a paste: Windows PowerShell 5.1
  turns them into mojibake. Edit them in place with a byte-safe script
  ([System.IO.File]::ReadAllText / WriteAllText with UTF8Encoding($false)) and
  single-line anchors, because a file may be LF or CRLF. Known ones: README.md,
  CHANGELOG.md, docs/roadmap-v2.md, src/engine/compare.ts, src/engine/explain.ts,
  src/engine/scaleWarnings.ts, src/ui/GraphCanvas.tsx.
  Check any file first: Select-String -Path FILE -Pattern '[^\x00-\x7F]' -Quiet.
  Keep every new file ASCII-only (write &middot; style entities in JSX).
- Read files into the chat with Get-Content -Encoding UTF8.
- Never put angle-bracket placeholder text in a command (PowerShell reads it as
  redirection); use a variable the owner edits.
- Vitest here only runs *.test.ts files: a *.test.tsx was silently skipped on
  Day 17 (3 tests missing from the count). Write component tests as .test.ts with
  createElement, and compare the test count from the run with the predicted one.
- Say so when an assumption about a file the assistant has not seen matters (for
  example whether the picker shows scale warnings), and ask for the file.
- A command that prints nothing proves nothing: confirm a step ran with git status --short. A build's CSS
  file name is a content hash and its module count changes when UI files change; on Day 18 an unchanged
  CSS name showed the switch-over script had not been applied.
- A safety check that refuses to continue is not a failure: read its message, then fix the check or the
  file (on Day 18 the PlaybackControls check stopped on a mention in a comment, so it was narrowed to
  real imports).
- Do not filter colored console output: a Select-String for the word Tests printed nothing,
  so a mutation check looked silent. Run vitest with --reporter=json --outputFile and read
  numFailedTests, numPassedTests and the failed titles from the file.
- A throw in a pasted multi-line block does not stop the lines after it. Wrap a guarded
  script in & { ... } so a failed check really stops it.
- A test can pass against the broken code by coincidence (Day 19: a wrap-around check on a
  list where the numbers happened to line up). Mutation checking finds it; fix it with
  inputs where a broken version must give a different answer.
- A component rendered with renderToStaticMarkup shows a zustand store initial state, not the state you set
  before rendering. Give the component its data as props and test that; keep the store wiring in a tiny wrapper.
- In generator tests assert only what holds by construction for ANY seed: a probabilistic assertion passes or
  fails depending on the random-number sequence, which differs between machines and test setups.
- A file made with a here-string has LF line endings inside and one CRLF at the end, so a check for CRLF on
  the whole file says CRLF and a multi-line anchor built with it misses (it stopped the Count Reachable edit).
  Match multi-line anchors with a pattern that accepts both, and take the newline for an insertion from the
  line it follows.

## Architecture

Algorithm -> events -> step engine -> highlights -> explanation -> playback ->
comparison. An algorithm is a pure function (graph, options) -> event list; it is
deterministic and iterative (nothing recursive deep enough to overflow on 20,000
nodes).
- A new event type touches: src/engine/events.ts (the interface, the union and
  the EVENT_TYPE_SET record), explain.ts (a case), events.test.ts (a sample and
  the type list), explain.test.ts (a sample and a test), highlights.ts and its
  test (if it has visual state), GraphCanvas.tsx and App.css (if it is drawn).
- A new category touches AlgorithmCategory in src/engine/algorithm.ts and
  CATEGORY_ORDER / CATEGORY_LABEL in src/ui/pickerLabels.ts.
- A new algorithm: its file and test, src/algorithms/registry.ts and
  registry.test.ts, an entry in ALGORITHM_INFO (src/ui/algorithmInfo.ts; a test fails
  without it), a graph recipe in RECIPE_BY_ALGORITHM (src/engine/algorithmGraphs.ts; a test fails without
  it), a row in BIG_O in src/engine/compare.ts, a scale-warning rule
  in src/engine/scaleWarnings.ts if its cost explodes (keyed by algorithm id),
  and the docs. src/algorithms/scaleStress.test.ts runs every registered
  algorithm on generated graphs at 80 nodes, so a new one must stay fast and
  never throw.
- A finish event whose result has a text "reason" is explained as "Finished:
  <reason>."; use it when a run has no (complete) answer.
- Display vocabulary so far: flow_update, augment_path and min_cut_found (network
  flow), trail_edge (Euler trails and tours), color_node, rank_update,
  assign_community and subset_layer; the older events are in events.ts.

## The UI today (v2.1)

src/App.tsx is the workspace shell: the canvas and the algorithm dock on the left (sticky), tabs on the
right (Graph, Explain, Compare, Analyze, Learn, Tools) through src/ui/WorkspaceTabs.tsx,
with the old panels unchanged inside. src/ui/AlgorithmDock.tsx hosts the picker (below), holds the
notices and scale warnings, the play and step buttons, the speed and
the scrubber; src/ui/ExplainPanel.tsx shows the step explanation and the event log; the
keyboard shortcuts live in src/ui/usePlaybackShortcuts.ts. src/ui/CollapsibleSection.tsx is unused (its CSS classes
are reused by the tab panels). Zustand stores: src/ui/graphStore.ts (the graph
and its undo history) and src/ui/playbackStore.ts (the run).
docs/v2-smoke-test.md is the browser checklist to re-run after UI changes.

The picker (v2.1 Day 19) is src/ui/AlgorithmPicker.tsx (the text box and the details card)
with src/ui/AlgorithmPickerList.tsx (the result list). Its logic is pure and tested:
src/ui/algorithmInfo.ts (a one-sentence summary and an optional short note per algorithm id;
the "needs" text is generated from each algorithm declared requirements by describeNeeds,
never written by hand; complexity comes from BIG_O and a missing row shows "not listed"),
src/ui/algorithmSearch.ts (every word must match; name or id ranks above family above text),
src/ui/pickerNavigation.ts (arrow keys, Enter, Escape; the picker lets every row be chosen, greyed ones too) and
src/ui/pickerRows.ts (the rows, grouped by CATEGORY_ORDER). Rows are built only while the
list is open.

Graphs for the chosen algorithm (v2.1 Day 20): src/engine/algorithmGraphs.ts maps every algorithm id to one
of 14 recipes (RECIPE_BY_ALGORITHM) and builds a graph that gives that algorithm something to show; every
guarantee holds by construction for any seed, and its test checks each one with independent reference code.
The generator form (src/ui/GeneratorForm.tsx, with the pure choices in src/ui/generatorChoice.ts) offers it as
the first shape, the default while such an algorithm is chosen; src/ui/GeneratorPanel.tsx only connects the
form to the stores. The picker details card has a button that does the same (AlgorithmDock passes onGenerate).
The empty-canvas prompt (v2.1 Day 21) is src/ui/EmptyCanvasView.tsx (props, tested) with src/ui/EmptyCanvasPrompt.tsx
(the store wiring) and the pure src/ui/emptyStateChoices.ts; App.tsx shows it inside a .canvas-wrap under the canvas
while the graph has no nodes, so GraphCanvas.tsx is untouched.
Hand-built examples (Day 22): src/engine/exampleGraphs.ts, one per graph recipe; change a graph and its test values together.
Startup: src/ui/startupGraph.ts (called from main.tsx) restores the saved graph, applies a share link and saves changes.
Tab panels are built only when first opened, so nothing that must run at startup may live in one.

## Starting a new chat

Paste this file and docs/roadmap-v2-plan.md, say which day is next, and paste
the files that day needs (the assistant should ask for any it has not seen).
