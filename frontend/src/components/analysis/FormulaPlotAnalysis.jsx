import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Flame, Layers, RefreshCw } from 'lucide-react'
import { getCarbonOxStateData, getFormulaClasses, getVanKrevelenData } from '../../api'
import Chart, { LIGHT_AXIS } from '../Chart'
import { ClassificationSelect, DatasetSelect, ErrorMessage, Field, TALL_SELECT_STYLE } from './controls'

// The Van Krevelen and Carbon Oxidation State analyses work the same way: both plot the
// most abundant features that have a molecular formula. They differ only in these settings.
// The server filters the points by class and search; after the first plot, each change
// asks it again.

// Wait this long after a change before asking the server, so typing a search sends one request.
const PLOT_DELAY_MS = 300

const VAN_KREVELEN = {
  name: 'Van Krevelen',
  cacheName: 'vankrevelen',
  loadData: getVanKrevelenData,
  icon: Layers,
  title: 'VAN KREVELEN PLOT',
  loadingTitle: 'Retrieving Annotated Features...',
  loadingText: 'Getting the 1000 most abundant features that have a molecular formula.',
  x: (point) => point.o_c,
  y: (point) => point.h_c,
  hoverLine: (point) => `O/C: ${point.o_c.toFixed(3)} | H/C: ${point.h_c.toFixed(3)}`,
  xAxis: { title: 'Oxygen-to-Carbon Ratio (O/C)', range: [-0.05, 1.25] },
  yAxis: { title: 'Hydrogen-to-Carbon Ratio (H/C)', range: [0.1, 2.5] },
}

const CARBON_OX_STATE = {
  name: 'Carbon Oxidation State',
  cacheName: 'carbon-ox-state',
  loadData: getCarbonOxStateData,
  icon: Flame,
  title: 'CARBON OXIDATION STATE',
  loadingTitle: 'Calculating Carbon Oxidation State...',
  loadingText: 'Computing COS values for the 1000 most abundant features that have a molecular formula.',
  x: (point) => point.cos,
  y: (point) => point.intensity,
  hoverLine: (point) => `COS: ${point.cos.toFixed(3)}`,
  xAxis: { title: 'Carbon Oxidation State (COS)' },
  yAxis: { title: 'Mean Intensity (log scale)', type: 'log' },
}

export function VanKrevelenAnalysis(props) {
  return <FormulaPlotAnalysis plot={VAN_KREVELEN} {...props} />
}

export function CarbonOxStateAnalysis(props) {
  return <FormulaPlotAnalysis plot={CARBON_OX_STATE} {...props} />
}

function hoverText(point, plot) {
  const intensity = point.intensity ? Number(point.intensity).toExponential(2) : 'N/A'
  return [
    `<b>${point.compound_name || 'Unnamed Metabolite'}</b>`,
    `ID: ${point.metabolite}`,
    `Formula: ${point.formula}`,
    plot.hoverLine(point),
    `Mean Intensity: ${intensity}`,
    `CANOPUS Superclass: ${point.superclass}`,
    `CANOPUS Class: ${point.class}`,
    `NPClassifier Pathway: ${point.npclassifier_pathway}`,
  ].join('<br>')
}

function markerSize(point) {
  if (!point.intensity) return 6
  return Math.max(5, Math.min(18, Math.log10(point.intensity) * 1.5))
}

function chartAxis({ title, ...options }) {
  return {
    title: { text: title, font: { color: '#1e293b', size: 11 } },
    ...LIGHT_AXIS,
    ...options,
  }
}

function FormulaPlotAnalysis({ plot, visible, datasets, fetchOnce }) {
  const [datasetId, setDatasetId] = useState('')
  const [filterBy, setFilterBy] = useState('superclass')
  const [colorBy, setColorBy] = useState('superclass')
  const [search, setSearch] = useState('')
  const [includeMsbuddy, setIncludeMsbuddy] = useState(false)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // The compound classes of the dataset's features, by classification: { column: [{ value, count }] }
  const [classes, setClasses] = useState(null)
  const [selectedCategories, setSelectedCategories] = useState([])
  // Whether "Generate Plot" was clicked; from then on every change asks the server again.
  const [requested, setRequested] = useState(false)
  const deferredSearch = useDeferredValue(search)

  const allCategories = useMemo(() => (classes?.[filterBy] ?? []).map((c) => c.value), [classes, filterBy])

  useEffect(() => {
    if (!datasetId && datasets.length > 0) {
      setDatasetId(datasets[0].safe_name)
    }
  }, [datasets, datasetId])

  // A new dataset or formula source starts over with its classes.
  useEffect(() => {
    setResult(null)
    setRequested(false)
    setClasses(null)
    if (!datasetId) return
    let cancelled = false
    fetchOnce(`classes|${datasetId}|${includeMsbuddy}`, () => getFormulaClasses(datasetId, includeMsbuddy))
      .then((loaded) => {
        if (!cancelled) setClasses(loaded)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || 'Failed to load compound classes.')
      })
    return () => {
      cancelled = true
    }
  }, [datasetId, includeMsbuddy, fetchOnce])

  // A new classification to filter by starts with all of its classes selected.
  useEffect(() => {
    setSelectedCategories(allCategories)
  }, [allCategories])

  const settings = useMemo(
    () => ({
      datasetId,
      includeMsbuddy,
      colorBy,
      filterBy,
      categories: selectedCategories.length === allCategories.length ? null : selectedCategories,
      search: deferredSearch.trim(),
    }),
    [datasetId, includeMsbuddy, colorBy, filterBy, selectedCategories, allCategories, deferredSearch],
  )

  useEffect(() => {
    if (!requested || !settings.datasetId) return
    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(() => {
      fetchOnce(`${plot.cacheName}|${JSON.stringify(settings)}`, () => plot.loadData(settings))
        .then((data) => {
          if (!cancelled) setResult(data)
        })
        .catch((e) => {
          if (cancelled) return
          setError(e.message || `Failed to fetch ${plot.name} data.`)
          setResult(null)
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, PLOT_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [requested, settings, plot, fetchOnce])

  if (!visible) return null

  function generatePlot() {
    if (datasetId) setRequested(true)
  }

  function toggleCategory(category) {
    if (selectedCategories.includes(category)) {
      setSelectedCategories(selectedCategories.filter((c) => c !== category))
    } else {
      setSelectedCategories([...selectedCategories, category])
    }
  }

  const shownPoints = result?.points ?? []

  const groups = {}
  for (const point of shownPoints) {
    const group = point[colorBy] || 'Unclassified'
    groups[group] = groups[group] ?? []
    groups[group].push(point)
  }

  const traces = Object.entries(groups).map(([group, points]) => ({
    x: points.map(plot.x),
    y: points.map(plot.y),
    mode: 'markers',
    name: group,
    type: 'scatter',
    text: points.map((point) => hoverText(point, plot)),
    hoverinfo: 'text',
    marker: {
      size: points.map(markerSize),
      opacity: 0.8,
      line: { color: 'rgba(255, 255, 255, 0.4)', width: 0.5 },
    },
  }))

  const Icon = plot.icon

  return (
    <div className="grid grid-cols-12 gap-4 mt-3 pt-1">
      <div className="col-span-4 space-y-4 pr-3 border-r border-slate-800">
        <Field label="Dataset">
          <DatasetSelect datasets={datasets} value={datasetId} onChange={setDatasetId} className={TALL_SELECT_STYLE} />
        </Field>

        <Field label="Filter By">
          <ClassificationSelect value={filterBy} onChange={setFilterBy} />
        </Field>

        <Field label="Color By">
          <ClassificationSelect value={colorBy} onChange={setColorBy} />
        </Field>

        <Field label="Search Metabolites">
          <input
            type="text"
            placeholder="Search ID, formula, compound, class..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`${TALL_SELECT_STYLE} placeholder-slate-500`}
          />
        </Field>

        <label className="flex items-start gap-2 text-[10px] text-slate-300 cursor-pointer select-none leading-tight">
          <input
            type="checkbox"
            checked={includeMsbuddy}
            onChange={(event) => setIncludeMsbuddy(event.target.checked)}
            className="rounded scale-90 accent-ocean-500 mt-0.5"
          />
          <span>Include MSBuddy-predicted formulas (m/z-only, lowest confidence)</span>
        </label>

        <button
          onClick={generatePlot}
          disabled={loading || !datasetId}
          className="w-full bg-ocean-700 hover:bg-ocean-600 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded py-2 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 mt-1"
        >
          {loading ? <RefreshCw size={12} className="animate-spin" /> : <Icon size={14} />}
          Apply Filters & Generate Plot
        </button>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        {allCategories.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-800 pt-3 mt-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Filter Groups</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedCategories(allCategories)}
                  className="text-[9px] text-ocean-400 hover:text-ocean-300 font-medium"
                >
                  Select All
                </button>
                <button
                  onClick={() => setSelectedCategories([])}
                  className="text-[9px] text-slate-500 hover:text-slate-400 font-medium"
                >
                  Clear All
                </button>
              </div>
            </div>
            <div className="max-h-[140px] overflow-y-auto border border-slate-800 rounded bg-slate-900/40 p-2 space-y-1">
              {allCategories.map((category) => {
                const checked = selectedCategories.includes(category)
                return (
                  <label
                    key={category}
                    className={`flex items-center gap-2 text-[10px] cursor-pointer rounded px-1 py-0.5 hover:bg-slate-800/40 ${
                      checked ? 'text-slate-200' : 'text-slate-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(category)}
                      className="rounded scale-90 accent-ocean-500"
                    />
                    <span className="truncate" title={category}>
                      {category}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {result && (
          <div className="rounded bg-slate-850 border border-slate-800 p-2.5 text-[11px] text-slate-400 space-y-1 font-sans mt-3">
            <p className="font-semibold text-slate-300">{plot.name} Statistics</p>
            <p>
              Features with a molecular formula:{' '}
              <span className="text-emerald-400 font-medium">{result.annotated_features ?? 0}</span>
            </p>
            <p>
              Points shown (after filters): <span className="text-slate-200 font-medium">{shownPoints.length}</span>
            </p>
            <p>
              Unique color groups: <span className="text-slate-200 font-medium">{traces.length}</span>
            </p>
          </div>
        )}
      </div>

      <div className="col-span-8 bg-white border border-slate-200 rounded-lg flex flex-col items-center p-2 min-h-[420px] justify-center relative">
        {loading && (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2 text-center px-4">
            <RefreshCw className="animate-spin text-ocean-400" size={32} />
            <p className="text-sm font-medium text-slate-700">{plot.loadingTitle}</p>
            <p className="text-[10px] text-slate-500 max-w-[200px]">{plot.loadingText}</p>
          </div>
        )}

        {!loading && !result && (
          <div className="flex flex-col items-center justify-center text-center p-8 space-y-3">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <Icon size={32} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-700">Ready to Plot</h4>
              <p className="text-[11px] text-slate-500 max-w-[240px] mt-1">
                Configure your dataset, then click <strong>Apply Filters & Generate Plot</strong>.
              </p>
            </div>
          </div>
        )}

        {!loading && result && shownPoints.length === 0 && (
          <div className="text-center py-12 text-xs text-slate-500">
            No points matched your filters. Adjust search or select another dataset.
          </div>
        )}

        {!loading && result && shownPoints.length > 0 && (
          <Chart
            redrawOn={[result, colorBy, datasetId]}
            data={traces}
            layout={{
              autosize: true,
              paper_bgcolor: 'white',
              plot_bgcolor: 'white',
              font: { color: '#334155', size: 10 },
              title: {
                text: `${plot.title} (${datasetId.replaceAll('_', ' ')})`,
                font: { color: '#0f172a', size: 12, weight: 'bold' },
              },
              xaxis: chartAxis(plot.xAxis),
              yaxis: chartAxis(plot.yAxis),
              margin: { l: 50, r: 20, t: 50, b: 50 },
              hovermode: 'closest',
              showlegend: true,
              legend: { font: { size: 9 }, orientation: 'v', x: 1.02, y: 1 },
            }}
            useResizeHandler={true}
            className="w-full h-full min-h-[400px]"
            config={{ responsive: true, displayModeBar: false }}
          />
        )}
      </div>
    </div>
  )
}
