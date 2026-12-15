import { useState } from 'react'
import { X } from 'lucide-react'
import useRequestCache from '../../hooks/useRequestCache'
import PcoaAnalysis from './PcoaAnalysis'
import BoxplotAnalysis from './BoxplotAnalysis'
import { CarbonOxStateAnalysis, VanKrevelenAnalysis } from './FormulaPlotAnalysis'

const ANALYSES = ['PCoA', 'Metabolite Boxplots', 'Van Krevelen', 'Carbon Ox State']

// The "Statistical Analysis" panel. All four analyses stay mounted while the panel is
// closed or another analysis is chosen, so their settings and results are kept.
export default function AnalysisPanel({ open, onClose, datasets }) {
  const [analysis, setAnalysis] = useState('PCoA')
  const [pcoaExpanded, setPcoaExpanded] = useState(true)
  // Data loaded for one analysis is reused by the others and when switching back.
  const fetchOnce = useRequestCache()

  const isShown = (name) => open && analysis === name
  const wide = analysis !== 'PCoA' || pcoaExpanded

  return (
    <div
      className={`absolute top-12 right-3 z-20 bg-slate-900/95 border border-slate-700 rounded-xl p-4 shadow-xl transition-all duration-300 max-h-[85vh] overflow-y-auto ${
        wide ? 'w-[60rem]' : 'w-80'
      } ${open ? '' : 'hidden'}`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-200 text-sm">Statistical Analysis</h3>
          {analysis === 'PCoA' && (
            <button
              onClick={() => setPcoaExpanded(!pcoaExpanded)}
              className="text-[10px] text-ocean-400 hover:text-ocean-300 bg-ocean-950/40 border border-ocean-800 rounded px-1.5 py-0.5"
            >
              {pcoaExpanded ? 'Collapse' : 'Expand'}
            </button>
          )}
        </div>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-300">
          <X size={16} />
        </button>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 py-2 border-b border-slate-850">
        {ANALYSES.map((name) => (
          <label key={name} className="flex items-center gap-2 text-[11px] text-slate-200 cursor-pointer">
            <input
              type="radio"
              name="analysis"
              value={name}
              checked={analysis === name}
              onChange={() => setAnalysis(name)}
              className="accent-ocean-400"
            />
            <span>{name}</span>
          </label>
        ))}
      </div>

      {analysis === 'PCoA' && !pcoaExpanded && (
        <div className="text-center py-6 mt-2">
          <p className="text-xs text-slate-400">PCoA analysis is active but collapsed.</p>
          <button
            onClick={() => setPcoaExpanded(true)}
            className="mt-2 rounded bg-ocean-700 hover:bg-ocean-600 px-3 py-1.5 text-xs text-white"
          >
            Expand PCoA Dashboard
          </button>
        </div>
      )}

      <PcoaAnalysis visible={isShown('PCoA') && pcoaExpanded} datasets={datasets} fetchOnce={fetchOnce} />
      <BoxplotAnalysis visible={isShown('Metabolite Boxplots')} datasets={datasets} fetchOnce={fetchOnce} />
      <VanKrevelenAnalysis visible={isShown('Van Krevelen')} datasets={datasets} fetchOnce={fetchOnce} />
      <CarbonOxStateAnalysis visible={isShown('Carbon Ox State')} datasets={datasets} fetchOnce={fetchOnce} />
    </div>
  )
}
