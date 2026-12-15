import { toggleItem } from '../../lib/samples'

// A checklist for choosing which metadata columns are shown on the map.
// selected is a Set of column names; onChange receives the new Set.
export default function ColumnChecklist({ columns, selected, onChange, note, listHeight = 'max-h-56' }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs text-slate-400 font-medium">
          Shown on the map ({selected.size} of {columns.length} metadata columns)
        </label>
        <div className="flex gap-2 text-[11px]">
          <button onClick={() => onChange(new Set(columns))} className="text-ocean-400 hover:text-ocean-300">
            Select all
          </button>
          <button onClick={() => onChange(new Set())} className="text-slate-400 hover:text-slate-200">
            None
          </button>
        </div>
      </div>
      {note}
      <div className={`${listHeight} overflow-y-auto border border-slate-700 rounded bg-slate-900/40 p-2 space-y-0.5`}>
        {columns.map((column) => (
          <label
            key={column}
            className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer hover:bg-slate-700/40 rounded px-1 py-0.5"
          >
            <input
              type="checkbox"
              checked={selected.has(column)}
              onChange={() => onChange(toggleItem(selected, column))}
              className="rounded accent-ocean-500"
            />
            <span className="truncate" title={column}>
              {column}
            </span>
          </label>
        ))}
      </div>
    </div>
  )
}
