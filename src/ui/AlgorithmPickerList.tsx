/**
 * The result list of the searchable algorithm picker (v2.1 Day 19), without any
 * state of its own: the rows, which one is highlighted, and what to do when one
 * is clicked all come in as props. A row that cannot run on the current graph is
 * greyed out and says why; clicking it does nothing.
 */
import { LIST_DOM_ID, optionDomId } from './pickerRows'
import type { PickerRow } from './pickerRows'

interface AlgorithmPickerListProps {
  rows: readonly PickerRow[]
  /** Index of the highlighted row, or -1 for none. */
  highlighted: number
  onChoose: (row: PickerRow) => void
}

export default function AlgorithmPickerList({ rows, highlighted, onChoose }: AlgorithmPickerListProps) {
  if (rows.length === 0) {
    return (
      <p className="algo-empty" role="status">
        No algorithm matches that search.
      </p>
    )
  }
  return (
    <ul
      id={LIST_DOM_ID}
      role="listbox"
      aria-label="Algorithms"
      className="algo-list"
      onMouseDown={(event) => event.preventDefault()} // keep the focus in the text box while a row is clicked
    >
      {rows.map((row, index) => {
        const disabled = row.unmet.length > 0
        const classes = ['algo-option', index === highlighted ? 'algo-option--active' : '', disabled ? 'algo-option--disabled' : '']
          .filter((c) => c !== '')
          .join(' ')
        return (
          <li
            key={row.view.id}
            id={optionDomId(row.view.id)}
            role="option"
            aria-selected={index === highlighted}
            aria-disabled={disabled ? true : undefined}
            className={classes}
            onClick={() => onChoose(row)}
          >
            <span className="algo-option-head">
              <span className="algo-option-name">{row.view.name}</span>
              <span className="algo-option-family">{row.view.family}</span>
            </span>
            <span className="algo-option-summary">{row.view.summary}</span>
            <span className="algo-option-meta">{`Needs: ${row.view.needs} Time: ${row.view.time}`}</span>
            {disabled && <span className="algo-option-reason">{`Cannot run on this graph: ${row.unmet[0]}`}</span>}
          </li>
        )
      })}
    </ul>
  )
}
