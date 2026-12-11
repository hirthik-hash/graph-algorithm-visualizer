import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import WorkspaceTabs from './WorkspaceTabs'

const tabs = [
  { id: 'graph', label: 'Graph', content: <p>graph panel</p> },
  { id: 'run', label: 'Run', content: <p>run panel</p> },
  { id: 'tools', label: 'Tools', content: <p>tools panel</p> },
]

describe('WorkspaceTabs', () => {
  it('shows one tab per entry in a labelled tab list, with only the first-shown tab selected and in the Tab order', () => {
    const html = renderToStaticMarkup(<WorkspaceTabs tabs={tabs} initialId="run" label="Workspace sections" />)
    expect(html).toContain('role="tablist"')
    expect(html).toContain('aria-label="Workspace sections"')
    expect((html.match(/role="tab"/g) ?? []).length).toBe(3)
    expect(html).toMatch(/id="tab-run"[^>]*aria-selected="true"[^>]*tabindex="0"/)
    expect(html).toMatch(/id="tab-graph"[^>]*aria-selected="false"[^>]*tabindex="-1"/)
    expect(html).toMatch(/id="tab-tools"[^>]*aria-selected="false"[^>]*tabindex="-1"/)
  })

  it('builds only the panel that is showing (the others wait until they are first opened), and links it to its tab', () => {
    const html = renderToStaticMarkup(<WorkspaceTabs tabs={tabs} initialId="run" label="Workspace sections" />)
    expect(html).toContain('run panel')
    expect(html).not.toContain('graph panel')
    expect(html).not.toContain('tools panel')
    expect((html.match(/role="tabpanel"/g) ?? []).length).toBe(1)
    expect(html).toContain('id="panel-run"')
    expect(html).toContain('aria-labelledby="tab-run"')
    expect(html).not.toMatch(/id="panel-run"[^>]*hidden/) // the showing panel is not hidden
  })

  it('falls back to the first tab when the requested first tab does not exist', () => {
    const html = renderToStaticMarkup(<WorkspaceTabs tabs={tabs} initialId="nope" label="Workspace sections" />)
    expect(html).toMatch(/id="tab-graph"[^>]*aria-selected="true"/)
    expect(html).toContain('graph panel')
    expect(html).not.toContain('run panel')
  })
})
