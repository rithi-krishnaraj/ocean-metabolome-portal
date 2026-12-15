// Form controls shared by the analysis panels.

export const SELECT_STYLE =
  'w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-200 focus:outline-none'

export const TALL_SELECT_STYLE =
  'w-full rounded bg-slate-800 border border-slate-700 px-2 py-1.5 text-xs text-slate-200 focus:outline-none'

export function Field({ label, children }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">{label}</label>
      {children}
    </div>
  )
}

export function DatasetSelect({ datasets, value, onChange, className = SELECT_STYLE }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={className}>
      <option value="">-- Select a Dataset --</option>
      {datasets.map((dataset) => (
        <option key={dataset.safe_name} value={dataset.safe_name}>
          {dataset.name}
        </option>
      ))}
    </select>
  )
}

export function ColumnSelect({ columns, value, onChange, placeholder }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={SELECT_STYLE}>
      <option value="">{placeholder}</option>
      {columns.map((column) => (
        <option key={column} value={column}>
          {column}
        </option>
      ))}
    </select>
  )
}

// The compound classification fields that the formula plots can filter and color by.
export function ClassificationSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={TALL_SELECT_STYLE}>
      <optgroup label="SIRIUS / CANOPUS Classifications">
        <option value="superclass">CANOPUS Superclass</option>
        <option value="class">CANOPUS Class</option>
        <option value="subclass">CANOPUS Subclass</option>
      </optgroup>
      <optgroup label="NPClassifier Classifications">
        <option value="npclassifier_superclass">NPClassifier Superclass</option>
        <option value="npclassifier_class">NPClassifier Class</option>
        <option value="npclassifier_pathway">NPClassifier Pathway</option>
      </optgroup>
    </select>
  )
}

export function ErrorMessage({ children }) {
  return <p className="text-[10px] text-red-400 bg-red-950/20 border border-red-900/40 p-2 rounded">{children}</p>
}
