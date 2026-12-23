import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import EmptyCanvasView from './EmptyCanvasView'

const render = (id: string | null) =>
  renderToStaticMarkup(
    createElement(EmptyCanvasView, { algorithm: id === null ? null : (getAlgorithmById(id) ?? null), onGenerate: () => undefined }),
  )

const buttons = (html: string) => (html.match(/<button/g) ?? []).length

describe('EmptyCanvasView', () => {
  it('with no algorithm chosen, offers one random-graph button, the drawing hint and a nudge to choose an algorithm', () => {
    const html = render(null)
    expect(html).toContain('aria-label="Start a graph"')
    expect(buttons(html)).toBe(1)
    expect(html).toContain('Generate a random graph')
    expect(html).toContain('click anywhere on the canvas')
    expect(html).toContain('Choose an algorithm first')
  })

  it('with an algorithm chosen, offers a graph for it and a random graph, and drops the nudge', () => {
    const html = render('dinic')
    expect(buttons(html)).toBe(3)
    expect(html).toContain('Load an example')
    expect(html).toContain('Generate a graph for ')
    expect(html).toContain('Generate a random graph')
    expect(html).toContain('click anywhere on the canvas')
    expect(html).not.toContain('Choose an algorithm first')
  })
})
