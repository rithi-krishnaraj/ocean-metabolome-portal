import { useEffect, useRef, useState } from 'react'
import { Database, FlaskConical, MapPin, X } from 'lucide-react'

// The cards in the top left of the map: datasets, samples and features currently shown.
// Clicking the Datasets card lists every dataset.
export default function MapSummary({ allDatasets, visibleDatasets, sampleCount, featureCount }) {
  const [showList, setShowList] = useState(false)
  const containerRef = useRef(null)
  const canShowList = allDatasets.length > 0

  useEffect(() => {
    if (!showList) return
    const closeOnOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowList(false)
      }
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [showList])

  return (
    <div className="relative flex flex-col gap-2" ref={containerRef}>
      <div className="flex gap-3 flex-wrap">
        <SummaryCard
          icon={<Database size={14} />}
          label="Datasets"
          value={visibleDatasets.length}
          onClick={canShowList ? () => setShowList(!showList) : undefined}
        />
        <SummaryCard icon={<MapPin size={14} />} label="Total Samples" value={sampleCount.toLocaleString()} />
        <SummaryCard icon={<FlaskConical size={14} />} label="Total Features" value={featureCount.toLocaleString()} />
      </div>

      {showList && canShowList && (
        <div className="absolute top-12 left-0 z-50 w-96 bg-slate-900/95 border border-slate-700 rounded-xl p-4 shadow-2xl max-h-[70vh] overflow-y-auto space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h4 className="font-semibold text-slate-200 text-xs tracking-wider uppercase">Dataset Information</h4>
            <button onClick={() => setShowList(false)} className="text-slate-500 hover:text-slate-300 transition-colors">
              <X size={14} />
            </button>
          </div>
          <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
            {allDatasets.map((dataset) => (
              <DatasetCard key={dataset.safe_name} dataset={dataset} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryCard({ icon, label, value, onClick }) {
  const clickableStyle = onClick
    ? 'cursor-pointer hover:bg-slate-700/90 hover:border-slate-600 transition-all select-none active:scale-[0.98]'
    : ''
  return (
    <div
      onClick={onClick}
      className={`bg-slate-800/90 border border-slate-700 rounded-lg px-3 py-2 flex items-center gap-2 ${clickableStyle}`}
    >
      <span className="text-ocean-400">{icon}</span>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-sm font-bold text-slate-100">{value}</p>
      </div>
    </div>
  )
}

function DatasetCard({ dataset }) {
  return (
    <div className="bg-slate-950/40 border border-slate-800/60 rounded-lg p-2.5 space-y-1 hover:border-slate-700 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium text-xs text-ocean-300 break-all leading-tight">{dataset.name}</span>
        {!dataset.has_coords && (
          <span className="shrink-0 text-[9px] bg-amber-950/40 text-amber-400 border border-amber-800/40 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
            No coordinates
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 pt-1 text-[11px] text-slate-400">
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider">Samples</span>
          <span className="text-slate-200 font-semibold mt-0.5">{(dataset.n_samples ?? 0).toLocaleString()}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider">Features</span>
          <span className="text-slate-200 font-semibold mt-0.5">{(dataset.n_features ?? 0).toLocaleString()}</span>
        </div>
      </div>
    </div>
  )
}
