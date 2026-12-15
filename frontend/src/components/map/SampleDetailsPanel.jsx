import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, RefreshCw } from 'lucide-react'
import { pointSampleId, pointSampleKey } from '../../lib/samples'
import { getSampleMetabolites } from '../../api'
import useSampleData from '../../hooks/useSampleData'

// A sample can have thousands of features, so they are loaded this many at a time.
const FEATURES_PER_PAGE = 200
// Wait this long after a key press in the search box before loading the metabolites.
const SEARCH_DELAY_MS = 250

const TABS = [
  { key: 'metadata', label: 'Metadata' },
  { key: 'metabolites', label: 'Metabolites' },
]

// The panel with a sample's metadata and metabolites. It follows the mouse while hovering
// over a point, and is pinned to the bottom left after clicking one.
export default function SampleDetailsPanel({
  point,
  position,
  pinned,
  expanded,
  onToggleExpanded,
  samplesAtLocation,
  onSelectSample,
  onMouseEnter,
  onMouseLeave,
}) {
  const [tab, setTab] = useState('metadata')
  const switchingAtLocation = useRef(false)

  // Each new sample opens on the Metadata tab, except when switching between
  // samples at the same location.
  useEffect(() => {
    if (!switchingAtLocation.current) setTab('metadata')
    switchingAtLocation.current = false
  }, [point])

  function selectSampleAtLocation(key) {
    const sample = samplesAtLocation.find((p) => pointSampleKey(p) === key)
    if (!sample) return
    switchingAtLocation.current = true
    onSelectSample(sample)
  }

  const expandedSize = { minWidth: '18rem', minHeight: '12rem', maxHeight: '90vh' }
  const style = pinned
    ? { left: 12, bottom: 12, width: '42rem', maxWidth: '90vw', ...expandedSize }
    : {
        left: Math.min(position.x + 14, window.innerWidth - (expanded ? 680 : 390)),
        top: Math.max(position.y - 12, 64),
        width: expanded ? '42rem' : '24rem',
        maxWidth: '90vw',
        ...(expanded ? expandedSize : {}),
      }

  return (
    <div
      className={`absolute z-40 bg-slate-900/95 border border-slate-700 rounded-lg px-3 py-2 shadow-xl overflow-auto ${expanded ? 'resize' : ''}`}
      style={style}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-700">
        <div className="flex gap-1">
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs rounded-t transition-colors ${
                tab === key ? 'bg-slate-800 text-slate-100 border-b-2 border-ocean-500' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={onToggleExpanded}
          className="ml-2 mb-1 shrink-0 flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700"
          title={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? <Minimize2 size={10} /> : <Maximize2 size={10} />}
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {samplesAtLocation.length > 1 && (
        <div className="mb-2 flex items-center gap-2">
          <label className="text-[10px] text-slate-400 shrink-0">{samplesAtLocation.length} samples at this location:</label>
          <select
            value={pointSampleKey(point)}
            onChange={(event) => selectSampleAtLocation(event.target.value)}
            className="min-w-0 flex-1 rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200 font-mono focus:outline-none focus:border-ocean-500"
          >
            {samplesAtLocation.map((sample) => (
              <option key={pointSampleKey(sample)} value={pointSampleKey(sample)}>
                {pointSampleId(sample)}
              </option>
            ))}
          </select>
        </div>
      )}

      {tab === 'metadata' && <MetadataTab point={point} expanded={expanded} />}
      {tab === 'metabolites' && (
        <MetabolitesTab key={pointSampleKey(point)} point={point} expanded={expanded} />
      )}
    </div>
  )
}

// The sample's metadata is loaded from the server when it is shown.
function MetadataTab({ point, expanded }) {
  const { data, loading } = useSampleData(point)
  const metadata = Object.entries(data ?? {})
    .filter(([column]) => column !== 'filename')
    .filter(([, value]) => String(value ?? '').trim() !== '' && String(value) !== 'N/A')
    .sort(([a], [b]) => a.localeCompare(b))

  return (
    <div className="space-y-1">
      <div className="pb-1.5 mb-1.5 border-b border-slate-800">
        <p className="text-[11px] text-slate-200">
          <span className="text-ocean-400 font-semibold">Sample Filename:</span>{' '}
          <span className="font-mono bg-slate-950/40 px-1.5 py-0.5 rounded text-slate-100">{pointSampleId(point) || 'N/A'}</span>
        </p>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-slate-300 text-xs">
          <RefreshCw size={12} className="animate-spin text-ocean-400" /> Loading metadata…
        </div>
      ) : metadata.length > 0 ? (
        <div className={`space-y-0.5 overflow-y-auto ${expanded ? 'max-h-[60vh]' : 'max-h-56'}`}>
          {metadata.map(([column, value]) => (
            <p key={column} className="text-[10px] text-slate-300 truncate">
              <span className="text-slate-500">{column}:</span> {String(value)}
            </p>
          ))}
        </div>
      ) : (
        <p className="text-[10px] text-slate-400">No metadata available for this sample.</p>
      )}
    </div>
  )
}

// The metabolites are loaded from the server as soon as this tab opens: a page at a time,
// and again for each search. A new sample gets a new tab (see its key), so the search starts empty.
function MetabolitesTab({ point, expanded }) {
  const [search, setSearch] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const datasetId = point._dataset
  const sampleId = pointSampleId(point)
  const searchText = search.trim()

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    setLoading(true)
    setError('')

    function load() {
      getSampleMetabolites(datasetId, sampleId, {
        search: searchText,
        limit: FEATURES_PER_PAGE,
        signal: controller.signal,
      })
        .then((answer) => {
          if (!cancelled) setResult({ ...answer, search: searchText })
        })
        .catch((e) => {
          if (!cancelled) {
            setResult(null)
            setError(e.message)
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }

    // The first load starts at once; a search waits until typing pauses.
    const searchTimer = setTimeout(load, searchText ? SEARCH_DELAY_MS : 0)
    return () => {
      cancelled = true
      clearTimeout(searchTimer)
      controller.abort()
    }
  }, [datasetId, sampleId, searchText])

  async function showMore() {
    setLoadingMore(true)
    try {
      const more = await getSampleMetabolites(datasetId, sampleId, {
        search: searchText,
        offset: result.metabolites.length,
        limit: FEATURES_PER_PAGE,
      })
      setResult((current) =>
        current && current.search === searchText
          ? { ...current, metabolites: [...current.metabolites, ...more.metabolites] }
          : current,
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingMore(false)
    }
  }

  if (!result) {
    if (error) return <p className="text-[10px] text-red-400">{error}</p>
    return (
      <div className="flex items-center gap-2 text-slate-300 text-xs">
        <RefreshCw size={12} className="animate-spin text-ocean-400" /> Loading metabolites…
      </div>
    )
  }
  if (result.total === 0) {
    return <p className="text-[10px] text-slate-400">No metabolites available for this sample.</p>
  }

  const metabolites = result.metabolites
  const notShownCount = result.matching - metabolites.length

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] text-slate-400">
        {result.matching.toLocaleString()} of {result.total.toLocaleString()} feature{result.total !== 1 ? 's' : ''}
        {searchText ? ' match' : ''}
        {loading ? ' · searching…' : ''}
      </span>
      {error && <p className="text-[10px] text-red-400">{error}</p>}
      <input
        type="text"
        placeholder="Search by feature ID or annotation…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-ocean-500"
      />
      <div className="grid grid-cols-[1fr_auto] gap-2 px-0.5 pb-0.5 border-b border-slate-600">
        <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
          Feature ID · Annotation (if available)
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 text-right whitespace-nowrap">
          Intensity
        </span>
      </div>
      <div className={`overflow-y-auto space-y-0.5 ${expanded ? 'max-h-[52vh]' : 'max-h-44'}`}>
        {metabolites.length === 0 && <p className="text-[10px] text-slate-400 py-1">No features match your search.</p>}
        {metabolites.map((m, index) => (
          <div key={`${m.metabolite}-${index}`} className="grid grid-cols-[1fr_auto] gap-2 py-0.5 border-b border-slate-800">
            <span className="text-[10px] text-slate-200 break-all leading-tight">
              {m.annotation ? (
                <>
                  <span className="text-slate-400">{m.metabolite}</span> · <span className="text-ocean-300">{m.annotation}</span>
                </>
              ) : (
                <span>{m.metabolite}</span>
              )}
            </span>
            <span className="text-[10px] text-slate-400 tabular-nums whitespace-nowrap">
              {m.intensity == null ? 'N/A' : m.intensity.toExponential(2)}
            </span>
          </div>
        ))}
        {notShownCount > 0 && (
          <button
            type="button"
            onClick={showMore}
            disabled={loadingMore || loading}
            className="w-full py-1 text-[10px] text-ocean-300 hover:text-ocean-200 disabled:text-slate-500"
          >
            {loadingMore
              ? 'Loading…'
              : `Show ${Math.min(FEATURES_PER_PAGE, notShownCount)} more (${notShownCount.toLocaleString()} not shown)`}
          </button>
        )}
      </div>
    </div>
  )
}
