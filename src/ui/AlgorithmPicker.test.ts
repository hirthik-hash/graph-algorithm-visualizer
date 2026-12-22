import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { getAlgorithmById } from '../algorithms/registry'
import AlgorithmPicker from './AlgorithmPicker'
import AlgorithmPickerList from './AlgorithmPickerList'
import { describeAlgorithm } from './algorithmInfo'
import { buildPickerRows } from './pickerRows'

const noProblems = () => [] as string[]

/** The opening tag of the element with this id, so attributes can be checked whatever their order. */
function openTag(html: string, tag: string, id: string): string {
  const match = new RegExp(`<${tag}[^>]*id="${id}"[^>]*>`).exec(html)
  if (match === null) throw new Error(`no <${tag}> with id ${id}`)
  return match[0]
}

const renderList = (rows: ReturnType<typeof buildPickerRows>, highlighted: number) =>
  renderToStaticMarkup(createElement(AlgorithmPickerList, { rows, highlighted, onChoose: () => undefined }))

const renderPicker = (selectedId: string | null) =>
  renderToStaticMarkup(
    createElement(AlgorithmPicker, {
      selected: selectedId === null ? null : (getAlgorithmById(selectedId) ?? null),
      problemsFor: noProblems,
      onChoose: () => undefined,
    }),
  )

describe('AlgorithmPickerList', () => {
  it('shows one option per row in a labelled listbox, with only the highlighted one selected', () => {
    const rows = buildPickerRows('flow', noProblems)
    const html = renderList(rows, 1)
    expect(rows.length).toBeGreaterThan(1)
    expect(html).toContain('role="listbox"')
    expect(html).toContain('aria-label="Algorithms"')
    expect(html).toContain('id="algorithm-picker-list"')
    expect((html.match(/role="option"/g) ?? []).length).toBe(rows.length)
    rows.forEach((row, i) => {
      expect(openTag(html, 'li', `algorithm-option-${row.view.id}`)).toContain(`aria-selected="${i === 1}"`)
      expect(html).toContain(row.view.summary)
    })
  })

  it('dims a row that cannot run and says why, but leaves it choosable', () => {
    const rows = buildPickerRows('flow', (a) => (a.id === 'edmonds-karp' ? ['Requires a directed graph.'] : []))
    const html = renderList(rows, 0)
    expect(openTag(html, 'li', 'algorithm-option-edmonds-karp')).toContain('algo-option--disabled')
    expect(html).toContain('Cannot run on this graph: Requires a directed graph.')
    expect(html).not.toContain('aria-disabled')
    expect((html.match(/algo-option--disabled/g) ?? []).length).toBe(1)
    expect((html.match(/Cannot run on this graph/g) ?? []).length).toBe(1)
  })

  it('shows a message instead of a list when there are no rows', () => {
    const html = renderList([], -1)
    expect(html).toContain('role="status"')
    expect(html).toContain('No algorithm matches that search.')
    expect(html).not.toContain('role="listbox"')
  })
})

describe('AlgorithmPicker', () => {
  it('starts closed: a labelled combobox with no list and no details', () => {
    const html = renderPicker(null)
    const input = /<input[^>]*role="combobox"[^>]*>/.exec(html)?.[0] ?? ''
    expect(input).toContain('aria-label="Algorithm"')
    expect(input).toContain('aria-expanded="false"')
    expect(input).toContain('aria-autocomplete="list"')
    expect(input).toContain('placeholder="Search algorithms: name, topic or graph type"')
    expect(html).not.toContain('role="listbox"')
    expect(html).not.toContain('algo-details')
    expect(html).not.toContain('Clear')
  })

  it('shows the chosen algorithm with its description, what it needs and its complexity, and a Clear button', () => {
    const html = renderPicker('dijkstra')
    const view = describeAlgorithm(getAlgorithmById('dijkstra')!)
    expect(html).toContain(view.summary)
    expect(html).toContain('Needs: A weighted graph with non-negative weights; a start node.')
    expect(html).toContain('Time O((V + E) log V)')
    expect(html).toContain('Space O(V)')
    expect(html).toContain('>Clear</button>')
    expect(html).toContain('placeholder="Search to change the algorithm"')
  })
})
