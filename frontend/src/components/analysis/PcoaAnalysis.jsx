import { useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { getMetadataSchema, runPcoa } from '../../api'
import { toggleItem } from '../../lib/samples'
import PcoaResults from './PcoaResults'
import { ColumnSelect, DatasetSelect, Field, SELECT_STYLE } from './controls'

const DISTANCE_METRICS = [
  'braycurtis',
  'canberra',
  'chebyshev',
  'cityblock',
  'correlation',
  'cosine',
  'euclidean',
  'hamming',
  'jaccard',
  'matching',
  'minkowski',
  'seuclidean',
  'sqeuclidean',
]

// Principal coordinates analysis (PCoA) with a PERMANOVA test.
export default function PcoaAnalysis({ visible, datasets, fetchOnce }) {
  const [datasetId, setDatasetId] = useState('')
  const [distanceMetric, setDistanceMetric] = useState('braycurtis')
  const [metadataColumns, setMetadataColumns] = useState([])
  const [attribute, setAttribute] = useState('')
  const [allCategories, setAllCategories] = useState([])
  const [selectedCategories, setSelectedCategories] = useState([])
  const [allSamples, setAllSamples] = useState([])
  const [selectedSamples, setSelectedSamples] = useState(new Set())
  const [colorBy, setColorBy] = useState('')
  const [xAxis, setXAxis] = useState('PC1')
  const [yAxis, setYAxis] = useState('PC2')
  const [expandedCategories, setExpandedCategories] = useState({})
  const [categorySearch, setCategorySearch] = useState({})
  const [result, setResult] = useState(null)
  const [resultTab, setResultTab] = useState('plot')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadSchema = (id) => fetchOnce(`schema|${id}`, () => getMetadataSchema(id))

  const samplesByCategory = useMemo(() => {
    const groups = {}
    if (!attribute) return groups
    for (const sample of allSamples) {
      const category = sample[attribute] || 'N/A'
      groups[category] = groups[category] ?? []
      groups[category].push(sample)
    }
    return groups
  }, [allSamples, attribute])

  useEffect(() => {
    if (!datasetId && datasets.length > 0) {
      setDatasetId(datasets[0].safe_name)
    }
  }, [datasets, datasetId])

  // A new dataset starts with its first metadata column and everything selected.
  useEffect(() => {
    if (!datasetId) return
    setLoading(true)
    setResult(null)
    setError('')
    loadSchema(datasetId)
      .then((schema) => {
        const columns = schema?.columns ?? []
        const firstColumn = columns[0] ?? ''
        const categories = schema?.categories?.[firstColumn] ?? []
        const samples = columns.length > 0 ? schema.samples ?? [] : []
        setMetadataColumns(columns)
        setAttribute(firstColumn)
        setColorBy(firstColumn)
        setAllCategories(categories)
        setSelectedCategories(categories)
        setAllSamples(samples)
        setSelectedSamples(new Set(samples.map((sample) => sample.sample_id)))
      })
      .catch((e) => setError(e.message || 'Failed to initialize PCoA configuration.'))
      .finally(() => setLoading(false))
  }, [datasetId])

  if (!visible) return null

  async function changeAttribute(column) {
    setAttribute(column)
    setSelectedCategories([])
    if (!column) {
      setAllCategories([])
      return
    }
    try {
      const schema = await loadSchema(datasetId)
      const categories = schema?.categories?.[column]
      const samples = categories ? schema.samples ?? [] : []
      setAllCategories(categories ?? [])
      setSelectedCategories(categories ?? [])
      setAllSamples(samples)
      setSelectedSamples(new Set(samples.map((sample) => sample.sample_id)))
    } catch (e) {
      console.error(e)
    }
  }

  async function calculatePcoa() {
    if (!datasetId) return
    setLoading(true)
    setError('')
    try {
      const data = await runPcoa({
        dataset: datasetId,
        distance_metric: distanceMetric,
        attribute: attribute || undefined,
        categories: selectedCategories.length > 0 ? selectedCategories : undefined,
        samples: selectedSamples.size > 0 ? [...selectedSamples] : undefined,
        color_by: colorBy || undefined,
        x_axis: xAxis,
        y_axis: yAxis,
      })
      if (data.error) {
        setError(data.error)
        setResult(null)
        return
      }
      setResult(data)
      const firstColumn = data.metadata_columns?.[0]
      if (!attribute && firstColumn) setAttribute(firstColumn)
      if (!colorBy && firstColumn) setColorBy(firstColumn)
    } catch (e) {
      setError(e.message || 'Failed to run PCoA filtering.')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  // Checking a category selects all of its samples; unchecking it removes them.
  function toggleCategory(category, checked) {
    const categorySamples = samplesByCategory[category] ?? []
    setSelectedCategories(checked ? [...selectedCategories, category] : selectedCategories.filter((c) => c !== category))
    setCategorySamplesSelected(categorySamples, checked)
  }

  function setCategorySamplesSelected(categorySamples, selected) {
    setSelectedSamples((current) => {
      const next = new Set(current)
      for (const sample of categorySamples) {
        if (selected) {
          next.add(sample.sample_id)
        } else {
          next.delete(sample.sample_id)
        }
      }
      return next
    })
  }

  function selectEverything() {
    setSelectedCategories(allCategories)
    setSelectedSamples(new Set(allSamples.map((sample) => sample.sample_id)))
  }

  const axisCount = Math.min(10, result?.proportion_explained?.length || 2)
  const axisNames = Array.from({ length: axisCount }, (_, i) => `PC${i + 1}`)

  return (
    <div className="grid grid-cols-12 gap-4 mt-3 pt-1">
      <div className="col-span-4 space-y-3 pr-3 border-r border-slate-800">
        <Field label="Dataset for PCoA">
          <DatasetSelect datasets={datasets} value={datasetId} onChange={setDatasetId} />
        </Field>

        <Field label="Distance matrix">
          <select value={distanceMetric} onChange={(event) => setDistanceMetric(event.target.value)} className={SELECT_STYLE}>
            {DISTANCE_METRICS.map((metric) => (
              <option key={metric} value={metric}>
                {metric}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Attribute for Filtering">
          <ColumnSelect columns={metadataColumns} value={attribute} onChange={changeAttribute} placeholder="-- Select Attribute --" />
        </Field>

        {allCategories.length > 0 && (
          <div className="space-y-1">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800">
              <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                Group Filtering & Sample Removal
              </label>
              <button onClick={selectEverything} className="text-[9px] text-ocean-400 hover:text-ocean-300">
                Reset All Selection
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto border border-slate-800 rounded bg-slate-950/40 p-1.5 space-y-2">
              {allCategories.map((category) => (
                <CategoryGroup
                  key={category}
                  name={category}
                  samples={samplesByCategory[category] ?? []}
                  checked={selectedCategories.includes(category)}
                  onCheck={(checked) => toggleCategory(category, checked)}
                  selectedSamples={selectedSamples}
                  onToggleSample={(sampleId) => setSelectedSamples((current) => toggleItem(current, sampleId))}
                  onSelectAllSamples={(selected) => setCategorySamplesSelected(samplesByCategory[category] ?? [], selected)}
                  expanded={!!expandedCategories[category]}
                  onToggleExpanded={() => setExpandedCategories({ ...expandedCategories, [category]: !expandedCategories[category] })}
                  search={categorySearch[category] ?? ''}
                  onSearchChange={(text) => setCategorySearch({ ...categorySearch, [category]: text })}
                />
              ))}
            </div>
          </div>
        )}

        <Field label="Color By (PERMANOVA grouping)">
          <ColumnSelect columns={metadataColumns} value={colorBy} onChange={setColorBy} placeholder="-- Select Color By --" />
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="X-Axis">
            <AxisSelect names={axisNames} value={xAxis} onChange={setXAxis} />
          </Field>
          <Field label="Y-Axis">
            <AxisSelect names={axisNames} value={yAxis} onChange={setYAxis} />
          </Field>
        </div>

        <button
          onClick={calculatePcoa}
          disabled={loading}
          className="w-full bg-ocean-700 hover:bg-ocean-600 text-white rounded py-1.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
        >
          {loading && <RefreshCw size={12} className="animate-spin" />}
          Calculate PCoA
        </button>
      </div>

      <div className="col-span-8 space-y-3 pl-1">
        <PcoaResults result={result} loading={loading} error={error} tab={resultTab} onTabChange={setResultTab} />
      </div>
    </div>
  )
}

function AxisSelect({ names, value, onChange }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={SELECT_STYLE}>
      {names.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  )
}

// One category of the filtering attribute, with a list of its samples that can be opened.
function CategoryGroup({
  name,
  samples,
  checked,
  onCheck,
  selectedSamples,
  onToggleSample,
  onSelectAllSamples,
  expanded,
  onToggleExpanded,
  search,
  onSearchChange,
}) {
  const selectedCount = samples.filter((sample) => selectedSamples.has(sample.sample_id)).length
  const matchingSamples = samples.filter((sample) => !search || sample.sample_id.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="border border-slate-850 rounded p-1.5 bg-slate-900/20 space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none min-w-0 flex-1">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => onCheck(event.target.checked)}
            className="rounded accent-ocean-500"
          />
          <span className="font-medium truncate text-[11px]" title={name}>
            {name}
          </span>
          <span className="text-[10px] text-slate-500 shrink-0">
            ({selectedCount}/{samples.length})
          </span>
        </label>
        <button
          onClick={onToggleExpanded}
          className="text-[10px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700/60 ml-2"
        >
          {expanded ? 'Hide Samples' : 'Show Samples'}
        </button>
      </div>

      {expanded && (
        <div className="pl-4 pt-1 border-l border-slate-800 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              placeholder="Search samples in group..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="flex-1 rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200 focus:outline-none placeholder:text-slate-500"
            />
            <button
              onClick={() => onSelectAllSamples(true)}
              className="text-[9px] bg-slate-800 hover:bg-slate-700 px-1 py-0.5 rounded text-slate-400 hover:text-slate-200"
            >
              All
            </button>
            <button
              onClick={() => onSelectAllSamples(false)}
              className="text-[9px] bg-slate-800 hover:bg-slate-700 px-1 py-0.5 rounded text-slate-400 hover:text-slate-200"
            >
              None
            </button>
          </div>

          <div className="max-h-24 overflow-y-auto space-y-0.5 border border-slate-800/50 rounded bg-slate-950/40 p-1">
            {matchingSamples.length === 0 && <span className="text-[10px] text-slate-500 italic block py-0.5">No matching samples</span>}
            {matchingSamples.map((sample) => (
              <label
                key={sample.sample_id}
                className="flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer select-none hover:bg-slate-800/20 py-0.5 px-1 rounded truncate"
              >
                <input
                  type="checkbox"
                  checked={selectedSamples.has(sample.sample_id)}
                  onChange={() => onToggleSample(sample.sample_id)}
                  className="rounded scale-75 accent-ocean-500"
                />
                <span className="font-mono truncate" title={sample.sample_id}>
                  {sample.sample_id}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
