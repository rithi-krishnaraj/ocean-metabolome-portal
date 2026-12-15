import { useState } from 'react'
import { ChevronDown, ChevronRight, X } from 'lucide-react'

const INPUT_STYLE =
  'w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-ocean-500'

// The "Sample Filtering" panel. Everything it lists (datasets, samples, metadata values and
// their counts) comes from the server's answer to the current sample query (result);
// each change here makes the map ask the server again.
// filters maps a metadata column to { values } | { min, max } | { contains }.
export default function SampleFilterPanel({
  open,
  onClose,
  result,
  datasetSummaries,
  selectedDatasets,
  setSelectedDatasets,
  sampleSearch,
  setSampleSearch,
  filters,
  setFilters,
}) {
  const [expandedSections, setExpandedSections] = useState({ _dataset: true })

  if (!open) return null

  const datasets = result?.datasets ?? []
  const categories = result?.categories ?? []
  const sampleColumn = result?.sample_column
  const sampleCategory = categories.find((c) => c.column === sampleColumn)
  const metadataCategories = categories.filter(
    (c) => c.column !== sampleColumn && (c.kind !== 'values' || c.values.length > 1),
  )
  const selectedSamples = filters[sampleColumn]?.values ?? []

  function toggleSection(name) {
    setExpandedSections({ ...expandedSections, [name]: !expandedSections[name] })
  }

  function toggleDataset(name) {
    setSelectedDatasets(selectedDatasets.includes(name) ? selectedDatasets.filter((d) => d !== name) : [...selectedDatasets, name])
  }

  // Sets one column's filter; an empty filter is removed.
  function setFilter(column, filter) {
    setFilters((current) => {
      const next = { ...current }
      const empty = !filter || Object.values(filter).every((v) => v === undefined || v === '' || v.length === 0)
      if (empty) {
        delete next[column]
      } else {
        next[column] = filter
      }
      return next
    })
  }

  function toggleValue(column, value) {
    const values = filters[column]?.values ?? []
    setFilter(column, { values: values.includes(value) ? values.filter((v) => v !== value) : [...values, value] })
  }

  function setRange(column, end, text) {
    const number = text.trim() === '' ? undefined : Number(text)
    setFilter(column, { ...filters[column], [end]: Number.isFinite(number) ? number : undefined })
  }

  function clearAll() {
    setSelectedDatasets([])
    setSampleSearch('')
    setFilters({})
  }

  let columnsNote = 'Columns for this dataset'
  if (selectedDatasets.length > 0) {
    columnsNote = `Common columns across ${selectedDatasets.length} selected dataset${selectedDatasets.length !== 1 ? 's' : ''}`
  } else if (datasets.length > 1) {
    columnsNote = `Common columns across all ${datasets.length} datasets`
  }

  // The samples left by the other filters, plus any already checked.
  const listedSamples = (sampleCategory?.values ?? []).filter((v) => v.count > 0 || selectedSamples.includes(v.value))

  return (
    <div className="absolute top-12 right-3 z-10 w-72 bg-slate-900/95 border border-slate-700 rounded-xl p-4 space-y-4 max-h-[80vh] overflow-y-auto shadow-xl">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-200 text-sm">Sample Filtering</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
          <X size={16} />
        </button>
      </div>
      {datasets.length > 1 && <p className="text-[10px] text-slate-500 -mt-2">{columnsNote}</p>}

      <FilterSection
        title="Dataset"
        className="space-y-1"
        expanded={!!expandedSections._dataset}
        onToggle={() => toggleSection('_dataset')}
        selectedCount={selectedDatasets.length}
        onClear={() => setSelectedDatasets([])}
      >
        <div className="max-h-32 overflow-y-auto space-y-0.5">
          {datasets.map((dataset) => {
            const summary = datasetSummaries.find((d) => d.name === dataset.dataset_name)
            return (
              <label
                key={dataset.dataset_name}
                className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer hover:bg-slate-800/30 p-1 rounded transition-colors"
              >
                <input
                  type="checkbox"
                  checked={selectedDatasets.includes(dataset.dataset_name)}
                  onChange={() => toggleDataset(dataset.dataset_name)}
                  className="rounded mt-0.5"
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="truncate font-medium text-slate-200" title={dataset.dataset_name}>
                    {dataset.dataset_name}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {dataset.samples.toLocaleString()} samples • {(summary?.n_features ?? 0).toLocaleString()} features
                  </span>
                </div>
              </label>
            )
          })}
        </div>
      </FilterSection>

      {sampleCategory && (
        <FilterSection
          title="Individual Samples"
          className="space-y-2 border-t border-slate-800 pt-3"
          expanded={!!expandedSections._samples}
          onToggle={() => toggleSection('_samples')}
          selectedCount={selectedSamples.length + (sampleSearch ? 1 : 0)}
          onClear={() => {
            setFilter(sampleColumn, null)
            setSampleSearch('')
          }}
        >
          <input
            type="text"
            value={sampleSearch}
            onChange={(event) => setSampleSearch(event.target.value)}
            placeholder="Sample filename contains..."
            className={INPUT_STYLE}
          />
          <div className="max-h-40 overflow-y-auto space-y-1 pr-1 border border-slate-800 rounded p-1.5 bg-slate-950/20">
            {listedSamples.length === 0 && <p className="text-[10px] text-slate-500 py-1 italic">No samples match search.</p>}
            {listedSamples.map(({ value }) => (
              <div key={value} className="flex items-center gap-1 text-xs text-slate-300 py-0.5 border-b border-slate-800/40 last:border-0">
                <label className="flex items-center gap-2 cursor-pointer truncate min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={selectedSamples.includes(value)}
                    onChange={() => toggleValue(sampleColumn, value)}
                    className="rounded shrink-0"
                  />
                  <span className="truncate" title={value}>
                    {value}
                  </span>
                </label>
              </div>
            ))}
          </div>
        </FilterSection>
      )}

      {metadataCategories.map((category) => {
        const { column } = category
        const filter = filters[column] ?? {}
        const active = filter.values?.length ?? (filter.min != null || filter.max != null || filter.contains ? 1 : 0)
        return (
          <FilterSection
            key={column}
            title={column}
            className="space-y-1 border-t border-slate-800 pt-3"
            expanded={!!expandedSections[column]}
            onToggle={() => toggleSection(column)}
            selectedCount={active}
            onClear={() => setFilter(column, null)}
          >
            {category.kind === 'values' && (
              <div className="max-h-32 overflow-y-auto space-y-0.5">
                {category.values.map(({ value, count }) => (
                  <label key={value} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filter.values?.includes(value) ?? false}
                      onChange={() => toggleValue(column, value)}
                      className="rounded"
                    />
                    <span className={`truncate flex-1 ${count === 0 ? 'text-slate-500' : ''}`}>{value || 'N/A'}</span>
                    <span className="text-[10px] text-slate-500 tabular-nums">{count.toLocaleString()}</span>
                  </label>
                ))}
              </div>
            )}
            {category.kind === 'range' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={filter.min ?? ''}
                  onChange={(event) => setRange(column, 'min', event.target.value)}
                  placeholder={`min ${category.min}`}
                  className={INPUT_STYLE}
                />
                <input
                  type="number"
                  value={filter.max ?? ''}
                  onChange={(event) => setRange(column, 'max', event.target.value)}
                  placeholder={`max ${category.max}`}
                  className={INPUT_STYLE}
                />
              </div>
            )}
            {category.kind === 'text' && (
              <input
                type="text"
                value={filter.contains ?? ''}
                onChange={(event) => setFilter(column, { contains: event.target.value })}
                placeholder="contains..."
                className={INPUT_STYLE}
              />
            )}
          </FilterSection>
        )
      })}

      <button
        onClick={clearAll}
        className="w-full text-xs text-slate-400 hover:text-slate-200 py-1 border border-slate-700 rounded"
      >
        Clear All Filters
      </button>
    </div>
  )
}

function FilterSection({ title, className, expanded, onToggle, selectedCount, onClear, children }) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between">
        <button
          onClick={onToggle}
          className="flex items-center gap-1 text-xs text-slate-400 font-medium hover:text-slate-200 transition-colors"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {title}
        </button>
        {selectedCount > 0 && (
          <span className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500">{selectedCount} selected</span>
            <button onClick={onClear} className="text-xs text-ocean-400 hover:text-ocean-300">
              Clear
            </button>
          </span>
        )}
      </div>
      {expanded && children}
    </div>
  )
}
