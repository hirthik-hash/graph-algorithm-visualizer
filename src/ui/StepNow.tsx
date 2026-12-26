/** Connects StepNowView to the stores (UI phase 3). Shows nothing until a run exists. */
import StepNowView from './StepNowView'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'

export default function StepNow() {
  const graph = useGraphStore((s) => s.graph)
  const engine = usePlaybackStore((s) => s.engine)
  if (engine === null) return null
  const labelOf = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id
  return <StepNowView events={engine.events} position={engine.position} labelOf={labelOf} />
}
