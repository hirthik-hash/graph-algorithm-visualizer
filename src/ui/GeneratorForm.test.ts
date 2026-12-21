import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import { RECIPE_SUMMARY } from '../engine/algorithmGraphs'
import GeneratorForm from './GeneratorForm'

const render = (id: string | null = null) => {
  const algorithm = id === null ? null : (getAlgorithmById(id) ?? null)
  return renderToStaticMarkup(createElement(GeneratorForm, { algorithm, onGenerate: () => undefined }))
}

/** The opening tag of the shape option with this value. */
function optionTag(html: string, value: string): string {
  const match = new RegExp(`<option[^>]*value="${value}"[^>]*>`).exec(html)
  if (match === null) throw new Error(`no option with value ${value}`)
  return match[0]
}

describe('GeneratorForm', () => {
  it('with no algorithm chosen, offers "for the chosen algorithm" greyed out, selects Random and shows Directed and Weighted', () => {
    const html = render()
    expect(optionTag(html, 'algorithm')).toContain('disabled')
    expect(html).toContain('For the chosen algorithm (choose one first)')
    expect(optionTag(html, 'random')).toContain('selected')
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(2)
    expect(html).not.toContain('Direction, weights and size are set')
  })

  it('with an algorithm chosen, selects "for the chosen algorithm", hides the two boxes and says what it will build', () => {
    const html = render('dinic')
    expect(optionTag(html, 'algorithm')).toContain('selected')
    expect(optionTag(html, 'algorithm')).not.toContain('disabled')
    expect(optionTag(html, 'random')).not.toContain('selected')
    expect(html).not.toContain('type="checkbox"')
    expect(html).toContain(RECIPE_SUMMARY.flow)
    expect(html).toContain('3 to 12 nodes')
  })

  it('treats a chosen algorithm that has no recipe like no algorithm at all', () => {
    const dinic = getAlgorithmById('dinic')
    if (dinic === undefined) throw new Error('dinic is not registered')
    const html = renderToStaticMarkup(
      createElement(GeneratorForm, { algorithm: { ...dinic, id: 'no-such-algorithm' }, onGenerate: () => undefined }),
    )
    expect(optionTag(html, 'algorithm')).toContain('disabled')
    expect(optionTag(html, 'random')).toContain('selected')
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(2)
  })
})
