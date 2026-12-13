/**
 * The workspace tabs (v2.1 Day 17): the side panel next to the canvas. Each tab
 * holds the panels that used to be stacked below the canvas, unchanged.
 *
 * A tab's panel is mounted the first time the tab is opened and then kept (just
 * hidden when another tab is showing), so what you typed or chose in a panel
 * survives switching tabs, while panels you never open are never built at all.
 * The tab buttons follow the usual tabs pattern: arrow keys, Home and End move
 * between tabs, and only the open tab is in the Tab order.
 */
import { useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { nextTabIndex } from './tabs'

export interface WorkspaceTab {
  id: string
  label: string
  content: ReactNode
}

interface WorkspaceTabsProps {
  tabs: WorkspaceTab[]
  /** The tab shown first; the first tab is used when this id is not one of the tabs. */
  initialId: string
  /** The accessible name of the tab list. */
  label: string
}

export default function WorkspaceTabs({ tabs, initialId, label }: WorkspaceTabsProps) {
  const [activeId, setActiveId] = useState(() => (tabs.some((t) => t.id === initialId) ? initialId : (tabs[0]?.id ?? '')))
  const [opened, setOpened] = useState<string[]>(() => [activeId])
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  const open = (id: string) => {
    setActiveId(id)
    setOpened((previous) => (previous.includes(id) ? previous : [...previous, id]))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = nextTabIndex(index, tabs.length, event.key)
    if (next === null) return
    event.preventDefault()
    event.stopPropagation() // these keys belong to the tabs; the window-level step shortcuts must not react too
    open(tabs[next].id)
    buttons.current[next]?.focus()
  }

  return (
    <div className="workspace-tabs">
      <div role="tablist" aria-label={label} className="tab-list">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[i] = element
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={tab.id === activeId}
            aria-controls={`panel-${tab.id}`}
            tabIndex={tab.id === activeId ? 0 : -1}
            className={tab.id === activeId ? 'tab tab--active' : 'tab'}
            onClick={() => open(tab.id)}
            onKeyDown={(event) => onKeyDown(event, i)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) =>
        opened.includes(tab.id) ? (
          <div
            key={tab.id}
            role="tabpanel"
            id={`panel-${tab.id}`}
            aria-labelledby={`tab-${tab.id}`}
            hidden={tab.id !== activeId}
            className="collapsible-content tab-panel"
          >
            {tab.content}
          </div>
        ) : null,
      )}
    </div>
  )
}
