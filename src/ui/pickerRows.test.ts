import { describe, expect, it } from 'vitest'
import { ALGORITHM_REGISTRY, getAlgorithmById } from '../algorithms/registry'
import { CATEGORY_ORDER } from './pickerLabels'
import { buildPickerRows, enabledOf, optionDomId } from './pickerRows'

const canRunAnything = () => [] as string[]

describe('buildPickerRows', () => {
  it('lists every registered algorithm once for a blank query, grouped in the picker category order', () => {
    const rows = buildPickerRows('', canRunAnything)
    expect(rows.map((r) => r.view.id).sort()).toEqual(ALGORITHM_REGISTRY.map((a) => a.id).sort())
    const groups = rows.map((r) => CATEGORY_ORDER.indexOf(r.algorithm.category))
    expect(groups.every((g) => g >= 0)).toBe(true)
    expect(groups).toEqual([...groups].sort((a, b) => a - b))
  })

  it('attaches the reasons an algorithm cannot run, from the function it is given', () => {
    const problemsFor = (a: { id: string }) => (a.id === 'dinic' ? ['Requires a directed graph.'] : [])
    const rows = buildPickerRows('', problemsFor)
    expect(rows.find((r) => r.view.id === 'dinic')?.unmet).toEqual(['Requires a directed graph.'])
    expect(rows.filter((r) => r.unmet.length > 0).map((r) => r.view.id)).toEqual(['dinic'])
  })

  it('puts the searched algorithm first and carries the real algorithm object', () => {
    const rows = buildPickerRows('dinic', canRunAnything)
    expect(rows[0]?.view.id).toBe('dinic')
    expect(rows[0]?.algorithm).toBe(getAlgorithmById('dinic'))
  })

  it('returns no rows when nothing matches', () => {
    expect(buildPickerRows('no such thing here', canRunAnything)).toEqual([])
  })
})

describe('enabledOf and optionDomId', () => {
  it('marks a row enabled exactly when it has no reasons', () => {
    const rows = buildPickerRows('flow', (a) => (a.id === 'edmonds-karp' ? ['Requires a directed graph.'] : []))
    expect(enabledOf(rows)).toEqual(rows.map((r) => r.view.id !== 'edmonds-karp'))
    expect(enabledOf(rows)).toContain(false)
  })

  it('gives every algorithm a distinct DOM id that is valid in HTML', () => {
    expect(optionDomId('dinic')).toBe('algorithm-option-dinic')
    const ids = ALGORITHM_REGISTRY.map((a) => optionDomId(a.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.filter((id) => !/^[A-Za-z][A-Za-z0-9_-]*$/.test(id))).toEqual([])
  })
})
