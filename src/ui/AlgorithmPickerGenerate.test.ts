import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import AlgorithmPicker from './AlgorithmPicker'

const render = (selectedId: string | null, onGenerate?: () => void) =>
  renderToStaticMarkup(
    createElement(AlgorithmPicker, {
      selected: selectedId === null ? null : (getAlgorithmById(selectedId) ?? null),
      problemsFor: () => [],
      onChoose: () => undefined,
      onGenerate,
    }),
  )

describe('AlgorithmPicker generate button', () => {
  it('shows "Generate a graph for this algorithm" in the details card when it is given a way to generate', () => {
    const html = render('dinic', () => undefined)
    expect(html).toContain('>Generate a graph for this algorithm</button>')
    expect(html).toContain('algo-details-actions')
  })

  it('shows no such button without a way to generate, or when no algorithm is chosen', () => {
    expect(render('dinic')).not.toContain('Generate a graph')
    expect(render(null, () => undefined)).not.toContain('Generate a graph')
  })
})
