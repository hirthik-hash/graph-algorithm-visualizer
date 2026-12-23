import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import AlgorithmPicker from './AlgorithmPicker'

const render = (example?: { title: string; teaches: string; load: () => void }) =>
  renderToStaticMarkup(
    createElement(AlgorithmPicker, {
      selected: getAlgorithmById('dinic') ?? null,
      problemsFor: () => [],
      onChoose: () => undefined,
      example,
    }),
  )

describe('AlgorithmPicker example button', () => {
  it('shows "Load an example" with the title and what to watch for when there is an example', () => {
    const html = render({ title: 'Pipes', teaches: 'Watch the narrowest pipe.', load: () => undefined })
    expect(html).toContain('>Load an example</button>')
    expect(html).toContain('Pipes: Watch the narrowest pipe.')
  })

  it('shows no example button when there is no example', () => {
    expect(render()).not.toContain('Load an example')
  })
})
