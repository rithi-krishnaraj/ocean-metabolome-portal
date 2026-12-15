import { useDeferredValue, useEffect, useState } from 'react'
import { BarChart3, RefreshCw } from 'lucide-react'
import { getBoxplotData, getMetaboliteList, getMetadataSchema } from '../../api'
import { categoryColor, rgb } from '../../lib/colors'
import { toggleItem } from '../../lib/samples'
import Chart from '../Chart'
import { ColumnSelect, DatasetSelect, ErrorMessage, Field } from './controls'

const BOX_STYLE = {
  type: 'box',
  boxpoints: 'all',
  jitter: 0.3,
  pointpos: -1.8,
  line: { width: 1.5 },
}

// Box plots of one metabolite's intensity, grouped by a metadata column.
export default function BoxplotAnalysis({ visible, datasets, fetchOnce }) {
  const [datasetId, setDatasetId] = useState('')
  const [metabolites, setMetabolites] = useState([])
  const [metaboliteId, setMetaboliteId] = useState('')
  const [metaboliteSearch, setMetaboliteSearch] = useState('')
  const [metadataColumns, setMetadataColumns] = useState([])
  const [groupBy, setGroupBy] = useState('')
  const [allSamples, setAllSamples] = useState([])
  const [selectedSamples, setSelectedSamples] = useState(new Set())
  const [sampleSearch, setSampleSearch] = useState('')
  const [expandedGroups, setExpandedGroups] = useState({})
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // The list is searched on the server, with a deferred copy of the search so typing stays smooth.
  const deferredMetaboliteSearch = useDeferredValue(metaboliteSearch)

  useEffect(() => {
    if (!datasetId) return
    setLoading(true)
    setError('')
    fetchOnce(`schema|${datasetId}`, () => getMetadataSchema(datasetId))
      .then((schema) => {
        const samples = schema.samples ?? []
        setAllSamples(samples)
        setSelectedSamples(new Set(samples.map((sample) => sample.sample_id)))
        setMetadataColumns(schema.columns ?? [])
        setGroupBy(schema.columns?.[0] ?? '')
      })
      .catch((e) => setError(e.message || 'Failed to load dataset options'))
      .finally(() => setLoading(false))
  }, [datasetId, fetchOnce])

  useEffect(() => {
    if (!datasetId) return
    let cancelled = false
    const search = deferredMetaboliteSearch
    fetchOnce(`metabolites|${datasetId}|${search.trim()}`, () => getMetaboliteList(datasetId, search))
      .then((list) => {
        if (!cancelled) setMetabolites(list)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || 'Failed to load metabolites')
      })
    return () => {
      cancelled = true
    }
  }, [datasetId, deferredMetaboliteSearch, fetchOnce])

  // A different dataset, metabolite, grouping or sample selection needs a new plot,
  // since the server groups the samples.
  useEffect(() => {
    setResult(null)
    setError('')
  }, [datasetId, metaboliteId, groupBy, selectedSamples])

  if (!visible) return null

  async function generateBoxplot() {
    if (!datasetId || !metaboliteId || selectedSamples.size === 0) {
      setError('Please select a dataset, metabolite, and at least one sample.')
      return
    }
    setLoading(true)
    setError('')
    try {
      setResult(await getBoxplotData(datasetId, metaboliteId, [...selectedSamples], groupBy))
    } catch (e) {
      setError(e.message || 'Failed to fetch boxplot data')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  function setGroupSelected(groupSamples, selected) {
    const next = new Set(selectedSamples)
    for (const sample of groupSamples) {
      if (selected) {
        next.add(sample.sample_id)
      } else {
        next.delete(sample.sample_id)
      }
    }
    setSelectedSamples(next)
  }

  function toggleGroupExpanded(group) {
    setExpandedGroups({ ...expandedGroups, [group]: !expandedGroups[group] })
  }

  const matchingSamples = allSamples.filter(
    (sample) => !sampleSearch || sample.sample_id.toLowerCase().includes(sampleSearch.toLowerCase()),
  )
  const sampleGroups = {}
  for (const sample of matchingSamples) {
    const group = groupBy ? sample[groupBy] || 'N/A' : 'All Samples'
    sampleGroups[group] = sampleGroups[group] ?? []
    sampleGroups[group].push(sample)
  }
  const groupNames = Object.keys(sampleGroups).sort()

  return (
    <div className="grid grid-cols-12 gap-4 mt-3 pt-1">
      <div className="col-span-4 space-y-4 pr-3 border-r border-slate-800">
        <Field label="1. Select Dataset">
          <DatasetSelect datasets={datasets} value={datasetId} onChange={setDatasetId} />
        </Field>

        <Field label="2. Select Metabolite (Most Detected First)">
          <input
            type="text"
            placeholder="Search row ID or annotation..."
            value={metaboliteSearch}
            onChange={(event) => setMetaboliteSearch(event.target.value)}
            className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none mb-1"
          />
          <div className="max-h-48 overflow-y-auto border border-slate-800 rounded bg-slate-950/40">
            {metabolites.length === 0 && <p className="p-2 text-[10px] text-slate-500 italic">No metabolites found</p>}
            {metabolites.map((m) => (
              <button
                key={m.id}
                onClick={() => setMetaboliteId(m.id)}
                className={`w-full text-left px-2 py-1 text-[10px] flex items-center justify-between hover:bg-slate-800/60 ${
                  metaboliteId === m.id ? 'bg-ocean-900/60 text-ocean-300 font-semibold' : 'text-slate-300'
                }`}
              >
                <span className="truncate pr-2">{m.id}</span>
                <span className="text-slate-500 text-[9px] tabular-nums shrink-0">{m.max_intensity == null ? '' : m.max_intensity.toExponential(1)}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="3. Select Metadata Category (Required)">
          <ColumnSelect columns={metadataColumns} value={groupBy} onChange={setGroupBy} placeholder="-- Select Category --" />
        </Field>

        <Field label={`4. Select Samples (Grouped by ${groupBy || 'Category'})`}>
          <div className="flex gap-1 mb-1">
            <input
              type="text"
              placeholder="Search samples..."
              value={sampleSearch}
              onChange={(event) => setSampleSearch(event.target.value)}
              className="flex-1 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              onClick={() => setSelectedSamples(new Set())}
              className="text-[9px] text-slate-400 hover:text-slate-200 bg-slate-800 px-1.5 rounded"
            >
              None
            </button>
            <button
              onClick={() => setSelectedSamples(new Set(allSamples.map((sample) => sample.sample_id)))}
              className="text-[9px] text-slate-400 hover:text-slate-200 bg-slate-800 px-1.5 rounded"
            >
              All
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto border border-slate-800 rounded bg-slate-950/40 space-y-2 p-1">
            {groupNames.length === 0 && <p className="p-2 text-[10px] text-slate-500 italic">No samples match search.</p>}
            {groupNames.map((group) => (
              <SampleGroup
                key={group}
                name={group}
                samples={sampleGroups[group]}
                selectedSamples={selectedSamples}
                expanded={!!expandedGroups[group]}
                onToggleExpanded={() => toggleGroupExpanded(group)}
                onSelectAll={(selected) => setGroupSelected(sampleGroups[group], selected)}
                onToggleSample={(sampleId) => setSelectedSamples(toggleItem(selectedSamples, sampleId))}
              />
            ))}
          </div>
          <p className="text-[9px] text-slate-500 mt-1">{selectedSamples.size} samples selected</p>
        </Field>

        <button
          onClick={generateBoxplot}
          disabled={loading || !metaboliteId || selectedSamples.size === 0 || !groupBy}
          className="w-full bg-ocean-700 hover:bg-ocean-600 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded py-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
        >
          {loading ? <RefreshCw size={12} className="animate-spin" /> : <BarChart3 size={14} />}
          Generate Boxplot
        </button>

        {error && <ErrorMessage>{error}</ErrorMessage>}
      </div>

      <div className="col-span-8 flex flex-col items-center justify-center bg-slate-950/50 border border-dashed border-slate-800 rounded-lg p-4 min-h-[400px]">
        {loading && (
          <div className="flex flex-col items-center gap-2">
            <RefreshCw size={32} className="animate-spin text-ocean-400" />
            <p className="text-xs text-slate-400">Loading intensities...</p>
          </div>
        )}

        {!loading && !result && (
          <div className="text-center space-y-2">
            <BarChart3 size={48} className="text-slate-700 mx-auto" />
            <p className="text-xs text-slate-400 font-medium">Boxplot Preview</p>
          </div>
        )}

        {!loading && result && (
          <div className="w-full h-full flex flex-col">
            <h4 className="text-xs font-semibold text-slate-200 mb-2 truncate px-2">
              Intensity Comparison: {metaboliteId} {groupBy ? `grouped by ${groupBy}` : ''}
            </h4>
            <Chart
              redrawOn={[result, groupBy, metaboliteId]}
              data={boxplotTraces(result, metaboliteId, groupBy)}
              layout={{
                autosize: true,
                paper_bgcolor: 'white',
                plot_bgcolor: 'white',
                margin: { t: 30, r: 20, b: 80, l: 70 },
                showlegend: !!groupBy,
                xaxis: {
                  tickangle: 45,
                  tickfont: { size: 10, color: '#334155' },
                  gridcolor: '#f1f5f9',
                  linecolor: '#cbd5e1',
                },
                yaxis: {
                  title: { text: 'Intensity', font: { size: 12, color: '#1e293b' }, standoff: 15 },
                  tickfont: { size: 10, color: '#334155' },
                  gridcolor: '#f1f5f9',
                  zerolinecolor: '#e2e8f0',
                },
                font: { color: '#1e293b' },
              }}
              useResizeHandler={true}
              className="w-full h-[450px]"
              config={{ responsive: true, displaylogo: false }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

// One box per group (as the server grouped the samples), or a single box when no
// grouping column is chosen.
function boxplotTraces(result, metaboliteId, groupBy) {
  if (!groupBy) {
    return [
      {
        ...BOX_STYLE,
        x: result.data.map((row) => row.sample_id),
        y: result.data.map((row) => row.intensity),
        name: metaboliteId,
        marker: { color: '#0ea5e9' },
      },
    ]
  }

  const intensitiesByGroup = {}
  for (const row of result.data) {
    const group = row.group || 'N/A'
    intensitiesByGroup[group] = intensitiesByGroup[group] ?? []
    intensitiesByGroup[group].push(row.intensity)
  }

  return Object.keys(intensitiesByGroup)
    .sort()
    .map((group, index) => ({
      ...BOX_STYLE,
      y: intensitiesByGroup[group],
      name: group,
      marker: { color: rgb(categoryColor(index)) },
    }))
}

function SampleGroup({ name, samples, selectedSamples, expanded, onToggleExpanded, onSelectAll, onToggleSample }) {
  const selectedCount = samples.filter((sample) => selectedSamples.has(sample.sample_id)).length
  const allSelected = selectedCount === samples.length
  const someSelected = selectedCount > 0 && !allSelected

  return (
    <div className="border border-slate-800 rounded bg-slate-900/40 overflow-hidden">
      <div className="bg-slate-800/60 px-2 py-1 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={allSelected}
            ref={(checkbox) => {
              if (checkbox) checkbox.indeterminate = someSelected
            }}
            onChange={(event) => onSelectAll(event.target.checked)}
            className="rounded scale-90 accent-ocean-500 shrink-0"
          />
          <button onClick={onToggleExpanded} className="flex items-center gap-1.5 min-w-0 text-left">
            <span className={`text-[10px] transition-transform ${expanded ? 'rotate-90' : ''}`}>▶</span>
            <span className="text-[10px] font-semibold text-slate-300 truncate" title={name}>
              {name}
            </span>
          </button>
        </div>
        <span className="text-[9px] text-slate-500 shrink-0">
          ({selectedCount}/{samples.length})
        </span>
      </div>
      {expanded && (
        <div className="p-1 space-y-0.5 border-t border-slate-800/40">
          {samples.map((sample) => {
            const selected = selectedSamples.has(sample.sample_id)
            return (
              <label
                key={sample.sample_id}
                className={`flex items-center gap-2 px-1.5 py-0.5 text-[9px] cursor-pointer rounded hover:bg-slate-800/40 ${
                  selected ? 'text-ocean-300' : 'text-slate-500'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggleSample(sample.sample_id)}
                  className="rounded scale-75 accent-ocean-500"
                />
                <span className="truncate font-mono" title={sample.sample_id}>
                  {sample.sample_id}
                </span>
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}
