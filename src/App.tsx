import { useState } from 'react'
import './App.css'
import AnalysisPanel from './ui/AnalysisPanel'
import CodeSyncPanel from './ui/CodeSyncPanel'
import ComparisonPanel from './ui/ComparisonPanel'
import FloydWarshallView from './ui/FloydWarshallView'
import GeneratorPanel from './ui/GeneratorPanel'
import GraphCanvas from './ui/GraphCanvas'
import GraphControls from './ui/GraphControls'
import ImportExportPanel from './ui/ImportExportPanel'
import PlaybackControls from './ui/PlaybackControls'
import QuizPanel from './ui/QuizPanel'
import RepresentationPanels from './ui/RepresentationPanels'
import ShareLinkPanel from './ui/ShareLinkPanel'
import TraceExportPanel from './ui/TraceExportPanel'
import UnionFindDemo from './ui/UnionFindDemo'
import WorkspaceTabs from './ui/WorkspaceTabs'
import type { WorkspaceTab } from './ui/WorkspaceTabs'
import { useGraphStore } from './ui/graphStore'
import { initialTab } from './ui/tabs'

/**
 * v2.1 Day 17: the workspace shell. The canvas stays in view on the left (it is
 * sticky on wide screens) while everything else lives in tabs on the right, so
 * you can watch the graph while you step through a run or edit it. Narrow
 * screens stack the two. The tabs hold the same panels as before, unchanged:
 * Graph (generator, editing, import/export), Run (picker and playback),
 * Compare, Analyze, Learn and Tools. The Graph tab opens first on an empty
 * graph, since that is where the generator is, and the Run tab otherwise.
 */
export default function App() {
  const notice = useGraphStore((s) => s.notice)
  const dismissNotice = useGraphStore((s) => s.dismissNotice)
  const nodeCount = useGraphStore((s) => s.graph.nodes.length)
  const edgeCount = useGraphStore((s) => s.graph.edges.length)
  const [firstTab] = useState(() => initialTab(nodeCount))

  const tabs: WorkspaceTab[] = [
    {
      id: 'graph',
      label: 'Graph',
      content: (
        <>
          <GeneratorPanel />
          <GraphControls />
          <ImportExportPanel />
        </>
      ),
    },
    {
      id: 'run',
      label: 'Run',
      content: (
        <>
          <PlaybackControls />
          <FloydWarshallView />
        </>
      ),
    },
    { id: 'compare', label: 'Compare', content: <ComparisonPanel /> },
    {
      id: 'analyze',
      label: 'Analyze',
      content: (
        <>
          <AnalysisPanel />
          <RepresentationPanels />
          <CodeSyncPanel />
        </>
      ),
    },
    {
      id: 'learn',
      label: 'Learn',
      content: (
        <>
          <QuizPanel />
          <UnionFindDemo />
        </>
      ),
    },
    {
      id: 'tools',
      label: 'Tools',
      content: (
        <>
          <ShareLinkPanel />
          <TraceExportPanel />
        </>
      ),
    },
  ]

  return (
    <main className="app">
      <h1>Graph Algorithm Visualizer</h1>

      {notice && (
        <p role="alert" className="notice">
          {notice}{' '}
          <button onClick={dismissNotice} aria-label="Dismiss message">
            &times;
          </button>
        </p>
      )}

      <div className="workspace">
        <div className="workspace-main">
          <GraphCanvas />
          <p className="hint">
            Click empty space to add a node &middot; drag a node to move it &middot; click a node, then another, to connect
            them &middot; click a node twice quickly to delete it &middot; {nodeCount} nodes, {edgeCount} edges
          </p>
        </div>
        <aside className="workspace-side" aria-label="Controls">
          <WorkspaceTabs tabs={tabs} initialId={firstTab} label="Workspace sections" />
        </aside>
      </div>
    </main>
  )
}
