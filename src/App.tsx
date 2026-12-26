import { useState } from 'react'
import './App.css'
import AlgorithmDock from './ui/AlgorithmDock'
import AnalysisPanel from './ui/AnalysisPanel'
import CodeSyncPanel from './ui/CodeSyncPanel'
import ComparisonPanel from './ui/ComparisonPanel'
import EmptyCanvasPrompt from './ui/EmptyCanvasPrompt'
import ExplainPanel from './ui/ExplainPanel'
import FloydWarshallView from './ui/FloydWarshallView'
import GeneratorPanel from './ui/GeneratorPanel'
import GraphCanvas from './ui/GraphCanvas'
import GraphControls from './ui/GraphControls'
import ImportExportPanel from './ui/ImportExportPanel'
import QuizPanel from './ui/QuizPanel'
import RepresentationPanels from './ui/RepresentationPanels'
import ShareLinkPanel from './ui/ShareLinkPanel'
import StepNow from './ui/StepNow'
import TraceExportPanel from './ui/TraceExportPanel'
import UnionFindDemo from './ui/UnionFindDemo'
import WorkspaceTabs from './ui/WorkspaceTabs'
import type { WorkspaceTab } from './ui/WorkspaceTabs'
import { useGraphStore } from './ui/graphStore'
import { initialTab } from './ui/tabs'

/**
 * v2.1 Days 17-18: the workspace. The canvas and the algorithm dock (picker,
 * start/goal, play and step controls, speed, scrubber) stay in view on the left
 * (sticky on wide screens), so you can watch the graph while you drive a run or
 * edit it. Everything else lives in tabs on the right: Graph (generator, editing,
 * import/export), Explain (what the current step means, the why, the event log),
 * Compare, Analyze, Learn and Tools. Narrow screens stack the two. The Graph tab
 * opens first on an empty graph, since that is where the generator is, and the
 * Explain tab otherwise. While the graph has no nodes, a prompt under the canvas
 * (Day 21) offers to generate one.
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
          <details className="advanced-panel">
            <summary>Import and export</summary>
            <ImportExportPanel />
          </details>
        </>
      ),
    },
    {
      id: 'explain',
      label: 'Explain',
      content: (
        <>
          <ExplainPanel />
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
      <p className="subtitle">Step through graph algorithms on your own graphs.</p>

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
          <div className="canvas-wrap">
            <GraphCanvas />
            {nodeCount === 0 && <EmptyCanvasPrompt />}
          </div>
          <StepNow />
          <p className="hint">
            Click empty space to add a node &middot; drag a node to move it &middot; click a node, then another, to connect
            them &middot; click a node twice quickly to delete it &middot; {nodeCount} nodes, {edgeCount} edges
          </p>
          <AlgorithmDock />
        </div>
        <aside className="workspace-side" aria-label="Controls">
          <WorkspaceTabs tabs={tabs} initialId={firstTab} label="Workspace sections" />
        </aside>
      </div>
    </main>
  )
}
