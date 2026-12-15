import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import DeckGL from '@deck.gl/react'
import { ScatterplotLayer } from '@deck.gl/layers'
import MapLibreMap from 'react-map-gl/maplibre'
import { AlertTriangle, BarChart3, Filter, RefreshCw } from 'lucide-react'
import { getDatasetSummaries, searchSamples } from '../api'
import { BASEMAP, loadMapStyle } from '../lib/basemaps'
import { categoryColor, colorFromText, intensityColor } from '../lib/colors'
import { pointSampleId, pointSampleKey, sampleKey } from '../lib/samples'
import WelcomeTour from '../components/WelcomeTour'
import MapSummary from '../components/map/MapSummary'
import MapLegend from '../components/map/MapLegend'
import MetaboliteBanner from '../components/map/MetaboliteBanner'
import SampleDetailsPanel from '../components/map/SampleDetailsPanel'
import SampleFilterPanel from '../components/map/SampleFilterPanel'
import MetaboliteFilterPanel from '../components/map/MetaboliteFilterPanel'
import AnalysisPanel from '../components/analysis/AnalysisPanel'

const INITIAL_VIEW = { longitude: 0, latitude: 20, zoom: 1.5, pitch: 0, bearing: 0 }

// Shared empty values, so that "nothing yet" is always the same object between renders.
const NO_POINTS = []
const NO_CATEGORIES = []
const NO_DATASETS = []

// Wait this long after a change before asking the server, so typing in a filter
// sends one request instead of one per key.
const QUERY_DELAY_MS = 250

// Point radius in meters
const POINT_RADIUS = 55000
const UNDETECTED_RADIUS = 30000
const MIN_INTENSITY_RADIUS = 25000
const MAX_INTENSITY_RADIUS = 105000
const UNDETECTED_COLOR = [128, 128, 128]

// Returns the intensity on the chosen scale, or null when the metabolite was not detected.
function scaleIntensity(value, scale) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return null
  return scale === 'log' ? Math.log10(number) : number
}

// Sort order for numbers that also works for -Infinity (subtracting two of them gives NaN).
function compareNumbers(a, b) {
  if (a === b) return 0
  return a < b ? -1 : 1
}

// An empty metadata value is shown as N/A.
function shownValue(value) {
  return value === '' || value == null ? 'N/A' : String(value)
}

export default function MapPage({ colorBy, onColorOptionsChange, resetCount, tourRestartCount }) {
  const [mapStyle, setMapStyle] = useState(null)
  const [datasetSummaries, setDatasetSummaries] = useState(NO_DATASETS)

  // The sample query, sent to the server: chosen datasets (none = all), text in the sample
  // name, and filters by metadata column: { values } | { min, max } | { contains }.
  const [selectedDatasets, setSelectedDatasets] = useState([])
  const [sampleSearch, setSampleSearch] = useState('')
  const [filters, setFilters] = useState({})

  // The metabolite shown on the map: { feature, measuredCount }.
  const [shownMetabolite, setShownMetabolite] = useState(null)
  const [intensityScale, setIntensityScale] = useState('log')

  // The server's answer to the sample query: points, categories, datasets, ...
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // The sample whose details are shown: { point, x, y }, with x and y the mouse position.
  const [hovered, setHovered] = useState(null)
  const [detailsPinned, setDetailsPinned] = useState(false)
  const [detailsExpanded, setDetailsExpanded] = useState(false)
  const [mouseOverDetails, setMouseOverDetails] = useState(false)
  const hideDetailsTimer = useRef(null)

  // Only one panel is open at a time: 'analysis', 'metabolites', 'samples' or null.
  const [openPanel, setOpenPanel] = useState(null)

  // A button opens its panel and closes the others, or closes its panel if it is already open.
  function pressPanelButton(panel) {
    setOpenPanel((current) => (current === panel ? null : panel))
  }

  useEffect(() => {
    let cancelled = false
    loadMapStyle(BASEMAP).then((style) => {
      if (!cancelled) setMapStyle(style)
    })
    getDatasetSummaries()
      .then((summaries) => {
        if (!cancelled) setDatasetSummaries(summaries)
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (resetCount === 0) return
    setSelectedDatasets([])
    setSampleSearch('')
    setFilters({})
    setShownMetabolite(null)
  }, [resetCount])

  useEffect(() => {
    return () => clearTimeout(hideDetailsTimer.current)
  }, [])

  const sampleQuery = useMemo(
    () => ({ datasets: selectedDatasets, search: sampleSearch.trim(), filters }),
    [selectedDatasets, sampleSearch, filters],
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const timer = setTimeout(() => {
      const feature = shownMetabolite?.feature
      searchSamples({
        ...sampleQuery,
        point_columns: colorBy === '_dataset' || colorBy === '_sample_id' ? [] : [colorBy],
        metabolite: feature ? { dataset: feature.dataset_safe, metabolite: feature.metabolite } : undefined,
      })
        .then((answer) => {
          if (cancelled) return
          setResult(answer)
          setError('')
          // Filters on columns the chosen datasets don't share are dropped.
          if (answer.ignored_filters.length > 0) {
            setFilters((current) => {
              const kept = { ...current }
              for (const column of answer.ignored_filters) delete kept[column]
              return kept
            })
          }
        })
        .catch((e) => {
          if (!cancelled) setError(e.message)
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, QUERY_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [sampleQuery, colorBy, shownMetabolite])

  const categories = result?.categories ?? NO_CATEGORIES
  const sampleColumn = result?.sample_column
  const points = result?.points ?? NO_POINTS

  // With a metabolite shown, the map shows the samples it was measured in.
  const visiblePoints = useMemo(
    () => (shownMetabolite ? points.filter((point) => point._intensity != null) : points),
    [points, shownMetabolite],
  )

  // "Color By" offers the dataset, the filename and each metadata column the server lists values for.
  const colorOptions = useMemo(
    () => ['_dataset', '_sample_id', ...categories.filter((c) => c.kind === 'values' && c.column !== sampleColumn).map((c) => c.column)],
    [categories, sampleColumn],
  )

  useEffect(() => {
    if (result) onColorOptionsChange(colorOptions)
  }, [result, colorOptions, onColorOptionsChange])

  // The column the points are colored by: "Color By" once the server has sent its values,
  // until then the dataset. Every point already has its dataset and filename.
  const colorColumn =
    colorBy === '_dataset' || colorBy === '_sample_id' || result?.point_columns.includes(colorBy) ? colorBy : '_dataset'

  // Every value of the color column, with whether any sample shown has it.
  const colorValues = useMemo(() => {
    if (colorColumn === '_dataset') {
      return (result?.datasets ?? []).map((d) => ({ value: d.dataset_name, shown: (d.matching ?? 0) > 0 }))
    }
    const column = colorColumn === '_sample_id' ? sampleColumn : colorColumn
    const category = categories.find((c) => c.column === column)
    return (category?.values ?? []).map((v) => ({ value: shownValue(v.value), shown: v.count > 0 }))
  }, [colorColumn, categories, sampleColumn, result])

  // Each value keeps its own color while filters change.
  const colorOfValue = useMemo(
    () => new Map(colorValues.map(({ value }, index) => [value, categoryColor(index)])),
    [colorValues],
  )
  const legendValues = useMemo(() => colorValues.filter((v) => v.shown).map((v) => v.value), [colorValues])

  // The datasets with samples shown, for the summary cards.
  const summary = useMemo(() => {
    const shownNames = new Set(
      (result?.datasets ?? [])
        .filter((d) => (d.matching ?? 0) > 0)
        .filter((d) => !shownMetabolite || d.dataset_name === shownMetabolite.feature.dataset_safe)
        .map((d) => d.dataset_name),
    )
    const shown = datasetSummaries.filter((dataset) => shownNames.has(dataset.name))
    return {
      datasets: shown,
      sampleCount: visiblePoints.length,
      featureCount: shown.reduce((sum, dataset) => sum + (dataset.n_features ?? 0), 0),
    }
  }, [result, shownMetabolite, datasetSummaries, visiblePoints])

  // The intensity scale for the metabolite shown on the map, over the samples shown.
  const intensity = useMemo(() => {
    if (!shownMetabolite) return null
    const bySample = new Map()
    for (const point of visiblePoints) {
      const value = scaleIntensity(point._intensity, intensityScale)
      if (value !== null) bySample.set(pointSampleKey(point), value)
    }
    if (bySample.size === 0) return null
    const values = [...bySample.values()]
    const min = Math.min(...values)
    const max = Math.max(...values)
    return { bySample, min, max, range: max - min || 1, scale: intensityScale }
  }, [shownMetabolite, visiblePoints, intensityScale])

  const intensityOf = useCallback(
    (point) => intensity?.bySample.get(pointSampleKey(point)) ?? -Infinity,
    [intensity],
  )

  const handleHover = useCallback(
    ({ object, x, y }) => {
      clearTimeout(hideDetailsTimer.current)
      if (object) {
        // Only update when a different point is hovered, not on every mouse move.
        setHovered((current) => (current?.point === object ? current : { point: object, x, y }))
        return
      }
      if (mouseOverDetails) return
      // A short delay stops the panel from flickering when moving between nearby points.
      hideDetailsTimer.current = setTimeout(() => setHovered(null), 180)
    },
    [mouseOverDetails],
  )

  const handleClick = useCallback(({ object }) => {
    if (!object) return
    setHovered({ point: object, x: 0, y: 0 })
    setDetailsPinned(true)
    setDetailsExpanded(true)
    setMouseOverDetails(true)
  }, [])

  const layer = useMemo(() => {
    if (visiblePoints.length === 0) return null

    // Points are drawn in order, so with a metabolite shown the most intense sample at a
    // location is drawn last, on top. Samples where it was not detected are drawn first.
    const data = intensity ? [...visiblePoints].sort((a, b) => compareNumbers(intensityOf(a), intensityOf(b))) : visiblePoints

    return new ScatterplotLayer({
      id: 'samples',
      data,
      getPosition: (point) => [point._lon, point._lat],
      getColor: (point) => {
        if (!intensity) {
          const value = colorColumn === '_dataset' ? point._dataset : shownValue(point[colorColumn])
          return colorOfValue.get(value) ?? colorFromText(value)
        }
        const value = intensity.bySample.get(pointSampleKey(point))
        if (value === undefined) return UNDETECTED_COLOR
        return intensityColor((value - intensity.min) / intensity.range)
      },
      getRadius: (point) => {
        if (!intensity) return POINT_RADIUS
        const value = intensity.bySample.get(pointSampleKey(point))
        if (value === undefined) return UNDETECTED_RADIUS
        const fraction = (value - intensity.min) / intensity.range
        return MIN_INTENSITY_RADIUS + (MAX_INTENSITY_RADIUS - MIN_INTENSITY_RADIUS) * fraction
      },
      radiusUnits: 'meters',
      radiusMinPixels: 4,
      radiusMaxPixels: 24,
      stroked: BASEMAP.outlinePoints,
      getLineColor: [15, 23, 42],
      lineWidthUnits: 'pixels',
      getLineWidth: 1,
      pickable: true,
      opacity: 0.75,
      updateTriggers: {
        getColor: [colorColumn, colorOfValue, intensity],
        getRadius: [intensity],
      },
      onHover: handleHover,
      onClick: handleClick,
    })
  }, [visiblePoints, intensity, intensityOf, colorColumn, colorOfValue, handleHover, handleClick])

  // A hovered (not clicked) sample always opens in the small panel.
  const hoveredPoint = hovered?.point
  useEffect(() => {
    if (hoveredPoint && !detailsPinned) setDetailsExpanded(false)
  }, [hoveredPoint, detailsPinned])

  // Samples at exactly the same location (replicates, depth profiles) overlap on the map,
  // so the details panel has a list to switch between them.
  const samplesAtLocation = useMemo(() => {
    if (!hoveredPoint) return []
    const byId = (a, b) => pointSampleId(a).localeCompare(pointSampleId(b))
    const byIntensity = (a, b) => compareNumbers(intensityOf(b), intensityOf(a)) || byId(a, b)
    return visiblePoints
      .filter((point) => point._lat === hoveredPoint._lat && point._lon === hoveredPoint._lon)
      .sort(intensity ? byIntensity : byId)
  }, [hoveredPoint, visiblePoints, intensity, intensityOf])

  function showMetaboliteOnMap(feature, measuredSampleIds) {
    setShownMetabolite({ feature, measuredCount: measuredSampleIds.length })
  }

  // Opens the pinned details panel for a sample picked in the metabolite list.
  function showSampleDetails(datasetId, sampleId) {
    const key = sampleKey(datasetId, sampleId)
    const point = points.find((p) => pointSampleKey(p) === key)
    if (!point) return
    setHovered({ point, x: 24, y: 104 })
    setDetailsPinned(true)
    setDetailsExpanded(true)
    setMouseOverDetails(true)
  }

  function toggleDetailsExpanded() {
    if (!detailsExpanded) {
      setDetailsExpanded(true)
      return
    }
    setDetailsExpanded(false)
    setDetailsPinned(false)
    setMouseOverDetails(false)
    setHovered(null)
  }

  function handleDetailsMouseEnter() {
    clearTimeout(hideDetailsTimer.current)
    setMouseOverDetails(true)
  }

  function handleDetailsMouseLeave() {
    setMouseOverDetails(false)
    if (!detailsPinned) setHovered(null)
  }

  const firstLoad = loading && !result
  const showLegend = intensity || legendValues.length > 0
  const anyDatasetHasSamples = (result?.datasets ?? []).some((d) => d.samples > 0)

  return (
    <div className="relative w-full h-full">
      <DeckGL initialViewState={INITIAL_VIEW} controller layers={layer ? [layer] : []} style={{ width: '100%', height: '100%' }}>
        {mapStyle && <MapLibreMap mapStyle={mapStyle} />}
      </DeckGL>

      <WelcomeTour loading={firstLoad} restartCount={tourRestartCount} />

      {firstLoad && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 z-10">
          <div className="flex flex-col items-center gap-3 text-slate-200">
            <RefreshCw size={32} className="animate-spin text-ocean-400" />
            <span className="text-sm">Loading samples…</span>
          </div>
        </div>
      )}

      {loading && result && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-800/90 border border-slate-700 rounded-lg px-3 py-1.5 flex items-center gap-2 text-slate-300 text-xs z-10">
          <RefreshCw size={12} className="animate-spin text-ocean-400" /> Updating samples…
        </div>
      )}

      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-900/90 border border-red-700 rounded-lg px-4 py-2 flex items-center gap-2 text-red-300 text-sm z-10">
          <AlertTriangle size={14} /> {error}
        </div>
      )}

      {!loading && !error && visiblePoints.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl px-6 py-4 text-center">
            <p className="text-slate-400 text-sm">No samples to display.</p>
            <p className="text-slate-500 text-xs mt-1">
              {anyDatasetHasSamples
                ? 'Try adjusting or clearing your filters (e.g. Dataset, Samples, or Metabolites).'
                : 'Go to Admin → load a dataset with Latitude & Longitude columns.'}
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-2" data-tour="map-summary">
          <MapSummary
            allDatasets={datasetSummaries}
            visibleDatasets={summary.datasets}
            sampleCount={summary.sampleCount}
            featureCount={summary.featureCount}
          />
        </div>
      )}

      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <PanelButton tourTarget="stats-dashboard" onClick={() => pressPanelButton('analysis')}>
          <BarChart3 size={14} /> Statistical Analysis
        </PanelButton>
        <PanelButton tourTarget="metabolite-filter" onClick={() => pressPanelButton('metabolites')}>
          <Filter size={14} /> Metabolite Filtering
        </PanelButton>
        <PanelButton tourTarget="sample-filter" onClick={() => pressPanelButton('samples')}>
          <Filter size={14} /> Sample Filtering
        </PanelButton>
      </div>

      {shownMetabolite && (
        <MetaboliteBanner
          metaboliteName={shownMetabolite.feature.metabolite}
          sampleQuery={sampleQuery}
          sampleColumn={sampleColumn}
          visibleCount={visiblePoints.length}
          totalCount={shownMetabolite.measuredCount}
        />
      )}

      <AnalysisPanel
        open={openPanel === 'analysis'}
        onClose={() => setOpenPanel(null)}
        datasets={datasetSummaries}
      />

      {/* key: "Reset Filters" in the top bar starts these panels over with empty searches. */}
      <MetaboliteFilterPanel
        key={`metabolites-${resetCount}`}
        open={openPanel === 'metabolites'}
        onClose={() => setOpenPanel(null)}
        sampleQuery={sampleQuery}
        intensityScale={intensityScale}
        onIntensityScaleChange={setIntensityScale}
        onShowOnMap={showMetaboliteOnMap}
        onShowAllSamples={() => setShownMetabolite(null)}
        onSampleClick={showSampleDetails}
      />

      <SampleFilterPanel
        key={`samples-${resetCount}`}
        open={openPanel === 'samples'}
        onClose={() => setOpenPanel(null)}
        result={result}
        datasetSummaries={datasetSummaries}
        selectedDatasets={selectedDatasets}
        setSelectedDatasets={setSelectedDatasets}
        sampleSearch={sampleSearch}
        setSampleSearch={setSampleSearch}
        filters={filters}
        setFilters={setFilters}
      />

      {showLegend && (
        <MapLegend
          intensity={intensity}
          metaboliteName={shownMetabolite?.feature.metabolite}
          values={legendValues}
          colors={colorOfValue}
        />
      )}

      {hovered && (
        <SampleDetailsPanel
          point={hovered.point}
          position={hovered}
          pinned={detailsPinned}
          expanded={detailsExpanded}
          onToggleExpanded={toggleDetailsExpanded}
          samplesAtLocation={samplesAtLocation}
          onSelectSample={(point) => setHovered({ ...hovered, point })}
          onMouseEnter={handleDetailsMouseEnter}
          onMouseLeave={handleDetailsMouseLeave}
        />
      )}
    </div>
  )
}

function PanelButton({ tourTarget, onClick, children }) {
  return (
    <button
      onClick={onClick}
      data-tour={tourTarget}
      className="bg-slate-800/90 border border-slate-700 rounded-lg px-3 py-2 flex items-center gap-2 text-sm text-slate-300 hover:text-slate-100 hover:bg-slate-700/90"
    >
      {children}
    </button>
  )
}
