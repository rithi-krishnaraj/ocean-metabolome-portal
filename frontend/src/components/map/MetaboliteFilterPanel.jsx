import { useState } from 'react'
import { X } from 'lucide-react'
import { getMetaboliteSamples, searchMetabolites } from '../../api'

const EMPTY_QUERY = {
  row_id: '',
  row_retention_time: '',
  row_mz: '',
  annotation: '',
  has_annotation: false,
}

const QUERY_FIELDS = [
  { name: 'row_id', placeholder: 'row ID' },
  { name: 'row_retention_time', placeholder: 'RT (min), e.g. 5.2 or 5-6' },
  { name: 'row_mz', placeholder: 'row m/z (±10 ppm)' },
  { name: 'annotation', placeholder: 'annotation / name' },
]

const INPUT_STYLE =
  'rounded bg-slate-800 border border-slate-700 px-2 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-ocean-500'

function formatNumber(value, digits) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(digits) : 'N/A'
}

function featureKey(feature) {
  return `${feature.dataset_safe}::${feature.metabolite}`
}

// The "Metabolite Filtering" panel: search metabolite features and show one on the map.
// sampleQuery (the map's sample query) limits the search to the samples that pass the sample filters.
export default function MetaboliteFilterPanel({
  open,
  onClose,
  sampleQuery,
  intensityScale,
  onIntensityScaleChange,
  onShowOnMap,
  onShowAllSamples,
  onSampleClick,
}) {
  const [query, setQuery] = useState(EMPTY_QUERY)
  const [features, setFeatures] = useState([])
  const [totalFeatures, setTotalFeatures] = useState(0)
  // For each feature key, { measured, present }: the samples in which it was measured,
  // and those where it was detected (loaded when the feature is first selected)
  const [samplesByFeature, setSamplesByFeature] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedKey, setSelectedKey] = useState(null)

  if (!open) return null

  function updateQuery(field, value) {
    setQuery({ ...query, [field]: value })
  }

  async function runSearch() {
    setLoading(true)
    setError('')
    try {
      const result = await searchMetabolites(query, sampleQuery)
      setFeatures(result.features)
      setTotalFeatures(result.total)
    } catch (e) {
      setFeatures([])
      setTotalFeatures(0)
      setError(e.message || 'Failed to run metabolite filtering.')
    } finally {
      setLoading(false)
    }
  }

  function clearQuery() {
    setQuery(EMPTY_QUERY)
    setFeatures([])
    setTotalFeatures(0)
    setError('')
  }

  async function loadSamples(feature) {
    const key = featureKey(feature)
    if (samplesByFeature[key]) return samplesByFeature[key]
    const samples = await getMetaboliteSamples(feature.dataset_safe, feature.metabolite)
    setSamplesByFeature((current) => ({ ...current, [key]: samples }))
    return samples
  }

  async function selectFeature(feature) {
    setSelectedKey(featureKey(feature))
    try {
      await loadSamples(feature)
    } catch (e) {
      setError(e.message || 'Failed to load the samples of this metabolite.')
    }
  }

  // Shows every sample where the metabolite was measured; samples where it was not detected are grey.
  async function showOnMap(feature) {
    setSelectedKey(featureKey(feature))
    try {
      const samples = await loadSamples(feature)
      onShowOnMap({ ...feature, present_samples: samples.present }, samples.measured)
    } catch (e) {
      setError(e.message || 'Failed to load the samples of this metabolite.')
    }
  }

  function showAllSamples() {
    setSelectedKey(null)
    onShowAllSamples()
  }

  return (
    <div className="absolute top-12 right-[10.75rem] z-10 w-96 bg-slate-900/95 border border-slate-700 rounded-xl p-4 space-y-3 max-h-[80vh] overflow-y-auto shadow-xl">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-200 text-sm">Metabolite Filtering</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
          <X size={16} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {QUERY_FIELDS.map(({ name, placeholder }) => (
          <input
            key={name}
            value={query[name]}
            onChange={(event) => updateQuery(name, event.target.value)}
            placeholder={placeholder}
            className={INPUT_STYLE}
          />
        ))}
      </div>

      <label className="flex items-start gap-2 text-[10px] text-slate-300 cursor-pointer select-none leading-tight">
        <input
          type="checkbox"
          checked={query.has_annotation}
          onChange={(event) => updateQuery('has_annotation', event.target.checked)}
          className="rounded scale-90 accent-ocean-500 mt-0.5"
        />
        <span>Only show annotated metabolites</span>
      </label>

      <div className="flex items-center gap-2">
        <button onClick={runSearch} className="rounded bg-ocean-700 hover:bg-ocean-600 px-3 py-1.5 text-[11px] text-white">
          {loading ? 'Filtering...' : 'Run Filter'}
        </button>
        <button
          onClick={clearQuery}
          className="rounded border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:text-slate-100"
        >
          Clear Query
        </button>
        <button
          onClick={showAllSamples}
          className="rounded border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:text-slate-100"
        >
          Show All Samples
        </button>
      </div>

      {error && <p className="text-[11px] text-red-300">{error}</p>}

      {features.length > 0 && !loading && (
        <div className="flex items-center justify-between bg-slate-950/30 border border-slate-800 rounded px-2 py-1.5">
          <span className="text-[10px] text-slate-400">Intensity scale</span>
          <div className="flex items-center gap-1">
            {['log', 'linear'].map((scale) => (
              <button
                key={scale}
                onClick={() => onIntensityScaleChange(scale)}
                className={`text-[10px] px-2 py-0.5 rounded border ${
                  intensityScale === scale
                    ? 'bg-ocean-700 border-ocean-600 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-slate-100'
                }`}
              >
                {scale === 'log' ? 'Log10' : 'Linear'}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-400">
        {loading
          ? 'Loading feature matches...'
          : `${totalFeatures.toLocaleString()} matching features${totalFeatures > features.length ? ` (first ${features.length} shown)` : ''}`}
      </div>

      <div className="space-y-1 max-h-[46vh] overflow-y-auto border border-slate-800 rounded p-2">
        {features.length === 0 && !loading && (
          <p className="text-[11px] text-slate-500">No metabolite features match current filters.</p>
        )}
        {features.map((feature) => (
          <FeatureRow
            key={featureKey(feature)}
            feature={feature}
            selected={selectedKey === featureKey(feature)}
            presentSamples={samplesByFeature[featureKey(feature)]?.present}
            onSelect={() => selectFeature(feature)}
            onShowOnMap={() => showOnMap(feature)}
            onSampleClick={onSampleClick}
          />
        ))}
      </div>
    </div>
  )
}

function FeatureRow({ feature, selected, presentSamples, onSelect, onShowOnMap, onSampleClick }) {
  const detectedCount = feature.detected_sample_count ?? feature.sample_count
  const totalCount = feature.sample_count
  const sampleCountText =
    detectedCount === totalCount
      ? `${totalCount.toLocaleString()} samples`
      : `found in ${detectedCount.toLocaleString()} of ${totalCount.toLocaleString()} samples`

  return (
    <div className={`border-b border-slate-800 py-2 px-1.5 rounded transition-colors ${selected ? 'bg-ocean-950/40 border-ocean-800' : ''}`}>
      <button
        onClick={onSelect}
        className="text-[11px] text-slate-200 font-semibold break-all text-left hover:text-ocean-400 hover:underline transition-colors w-full focus:outline-none"
        title="Click to select metabolite and see present samples"
      >
        {feature.metabolite}
      </button>
      <p className={`text-[10px] mt-0.5 break-words ${feature.annotation ? 'text-slate-300' : 'text-slate-500 italic'}`}>
        {feature.annotation ?? 'No annotation'}
      </p>
      <p className="text-[10px] text-slate-400 mt-1">
        row ID: {feature.row_id} | m/z: {formatNumber(feature.row_mz, 4)} | RT: {formatNumber(feature.row_retention_time, 2)}
      </p>
      <p className="text-[10px] text-slate-400">{sampleCountText}</p>

      {selected && (
        <div className="mt-2 pl-2 border-l-2 border-ocean-600 space-y-1">
          <p className="text-[10px] font-semibold text-slate-300">Samples where this metabolite is detected:</p>
          <div className="max-h-36 overflow-y-auto space-y-0.5 border border-slate-800/60 rounded px-1.5 py-1 bg-slate-900/40">
            {!presentSamples && <p className="text-[10px] text-slate-500 italic">Loading samples…</p>}
            {(presentSamples ?? []).map((sample) => (
              <div
                key={`${sample.dataset_safe}::${sample.sample_id}`}
                className="text-[10px] text-slate-300 flex items-center justify-between border-b border-slate-800/40 py-0.5"
              >
                <button
                  onClick={() => onSampleClick(sample.dataset_safe, sample.sample_id)}
                  className="truncate pr-2 text-left text-ocean-300 hover:text-ocean-100"
                  title="Focus this sample on map"
                >
                  {sample.sample_id}
                </button>
                <span className="text-[9px] text-slate-500 truncate max-w-[80px]" title={feature.dataset}>
                  {feature.dataset}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 mt-1">
        <button
          onClick={onShowOnMap}
          className="rounded border border-ocean-700 px-2 py-0.5 text-[10px] text-ocean-300 hover:text-ocean-100"
        >
          Show Samples On Map
        </button>
      </div>
    </div>
  )
}
