/**
 * Random graph generator panel (Day 12): connects the generator form to the
 * stores. The form itself, and "for the chosen algorithm" (Day 20), are in
 * GeneratorForm.tsx.
 */
import GeneratorForm from './GeneratorForm'
import { useGraphStore } from './graphStore'
import { usePlaybackStore } from './playbackStore'

export default function GeneratorPanel() {
  const replaceGraph = useGraphStore((s) => s.replaceGraph)
  const algorithm = usePlaybackStore((s) => s.algorithm)
  return <GeneratorForm algorithm={algorithm} onGenerate={replaceGraph} />
}
