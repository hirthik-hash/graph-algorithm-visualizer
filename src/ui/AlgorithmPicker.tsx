/**
 * The searchable algorithm picker (v2.1 Day 19), which replaces the dropdown in
 * the dock: a text box that opens a list of algorithms (grouped when the box is
 * empty, ranked when you type), each with a one-line description, what graph it
 * needs and its complexity. The chosen algorithm's details stay under the box,
 * with a button to generate a graph for it when the dock provides one (Day 20).
 *
 * Click the box or press the Down arrow to browse; type to search; Up and Down
 * move over the algorithms, Enter chooses, Escape closes. A greyed-out algorithm
 * cannot run on the current graph yet and says why; it can still be chosen,
 * which is how you generate a graph for it. The focus leaves the box after a
 * choice, so Space and the arrow keys control playback again straight away.
 */
import { useEffect, useRef, useState } from 'react'
import type { Algorithm } from '../engine/algorithm'
import AlgorithmPickerList from './AlgorithmPickerList'
import { describeAlgorithm } from './algorithmInfo'
import { CLOSED_PICKER, afterTyping, handlePickerKey } from './pickerNavigation'
import type { PickerState } from './pickerNavigation'
import { LIST_DOM_ID, buildPickerRows, optionDomId } from './pickerRows'
import type { PickerRow } from './pickerRows'

/** Every row can be highlighted and chosen, including one that cannot run yet. */
const everyRow = (rows: readonly PickerRow[]) => rows.map(() => true)

interface AlgorithmPickerProps {
  /** The algorithm that is chosen now, or null. */
  selected: Algorithm | null
  /** Why an algorithm cannot run on the current graph; empty when it can. */
  problemsFor: (algorithm: Algorithm) => string[]
  /** Called with the chosen algorithm, or null when the choice is cleared. */
  onChoose: (algorithm: Algorithm | null) => void
  /** Called by the "Generate a graph for this algorithm" button; without it the button is not shown. */
  onGenerate?: (() => void) | undefined
  /** The hand-built example for the chosen algorithm; without it no example button is shown. */
  example?: { title: string; teaches: string; load: () => void } | undefined
}

export default function AlgorithmPicker({ selected, problemsFor, onChoose, onGenerate, example }: AlgorithmPickerProps) {
  const [state, setState] = useState<PickerState>(CLOSED_PICKER)
  const inputRef = useRef<HTMLInputElement | null>(null)

  // The rows are only built while the list is showing, so a run that is playing costs nothing here.
  const rows = state.open ? buildPickerRows(state.query, problemsFor) : []
  const active = state.open && state.highlighted >= 0 && state.highlighted < rows.length ? rows[state.highlighted] : undefined
  const activeId = active === undefined ? undefined : optionDomId(active.view.id)

  useEffect(() => {
    if (activeId !== undefined) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId])

  const choose = (row: PickerRow | undefined) => {
    if (row === undefined) return
    onChoose(row.algorithm)
    setState(CLOSED_PICKER)
    inputRef.current?.blur()
  }

  const openList = () => {
    if (state.open) return
    setState(afterTyping(state.query, everyRow(buildPickerRows(state.query, problemsFor))))
  }

  const view = selected === null ? null : describeAlgorithm(selected)

  return (
    <div className="algo-picker">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Algorithm"
        aria-autocomplete="list"
        aria-expanded={state.open}
        aria-controls={rows.length > 0 ? LIST_DOM_ID : undefined}
        aria-activedescendant={activeId}
        autoComplete="off"
        spellCheck={false}
        placeholder={selected === null ? 'Search algorithms: name, topic or graph type' : 'Search to change the algorithm'}
        value={state.query}
        onChange={(event) => {
          const query = event.target.value
          setState(afterTyping(query, everyRow(buildPickerRows(query, problemsFor))))
        }}
        onKeyDown={(event) => {
          const current = buildPickerRows(state.query, problemsFor)
          const outcome = handlePickerKey(state, event.key, everyRow(current))
          if (!outcome.handled) return
          event.preventDefault()
          event.stopPropagation() // these keys belong to the picker; the window-level playback shortcuts must not react too
          setState(outcome.state)
          if (outcome.choose !== null) choose(current[outcome.choose])
        }}
        onClick={openList}
        onBlur={() => setState(CLOSED_PICKER)}
      />

      {state.open && <AlgorithmPickerList rows={rows} highlighted={state.highlighted} onChoose={choose} />}

      {view !== null && (
        <div className="algo-details">
          <p className="algo-details-head">
            <strong>{view.name}</strong>
            <span className="muted">{view.family}</span>
            <button type="button" className="algo-clear" onClick={() => onChoose(null)}>
              Clear
            </button>
          </p>
          <p className="algo-details-text">{view.summary}</p>
          <p className="hint">{`Needs: ${view.needs}${view.note === null ? '' : ` ${view.note}`}`}</p>
          <p className="hint">
            Time {view.time} &middot; Space {view.space}
          </p>
          {onGenerate !== undefined && (
            <p className="algo-details-actions">
              <button type="button" onClick={onGenerate}>
                Generate a graph for this algorithm
              </button>
            </p>
          )}
          {example !== undefined && (
            <p className="algo-details-actions">
              <button type="button" onClick={example.load}>
                Load an example
              </button>
              <span className="hint">{`${example.title}: ${example.teaches}`}</span>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
