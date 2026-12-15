import { useEffect, useRef, useState } from 'react'
import { INTENSITY_GRADIENT, colorFromText, rgb } from '../../lib/colors'

const MAX_LEGEND_ITEMS = 24

// The legend in the bottom left of the map, which can be dragged anywhere.
// With a metabolite shown on the map it explains the intensity colors;
// otherwise it lists the colors of the "Color By" values.
export default function MapLegend({ intensity, metaboliteName, values, colors }) {
  const [position, setPosition] = useState({ left: 16, bottom: 16 })
  const [dragging, setDragging] = useState(false)
  const legendRef = useRef(null)
  const dragOffset = useRef({ x: 0, y: 0 })

  function startDrag(event) {
    const box = legendRef.current.getBoundingClientRect()
    dragOffset.current = { x: event.clientX - box.left, y: event.clientY - box.top }
    setPosition({ left: box.left, top: box.top })
    setDragging(true)
  }

  useEffect(() => {
    if (!dragging) return
    const move = (event) => {
      setPosition({
        left: Math.max(8, event.clientX - dragOffset.current.x),
        top: Math.max(8, event.clientY - dragOffset.current.y),
      })
    }
    const stop = () => setDragging(false)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', stop)
    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', stop)
    }
  }, [dragging])

  const scaleName = intensity?.scale === 'log' ? 'Log10' : 'Linear'
  const title = intensity ? `${scaleName} Intensity: ${metaboliteName ?? 'Metabolite'}` : 'Legend'

  return (
    <div
      ref={legendRef}
      className="absolute z-20 w-72 bg-slate-900/95 border border-slate-700 rounded-xl shadow-xl"
      style={position}
    >
      <div
        onMouseDown={startDrag}
        className={`px-3 py-2 border-b border-slate-700 flex items-center justify-between cursor-move ${dragging ? 'select-none' : ''}`}
      >
        <p className="text-xs text-slate-300 font-semibold">{title}</p>
        <span className="text-[10px] text-slate-500">drag</span>
      </div>
      <div className="p-3">
        {intensity ? <IntensityScale intensity={intensity} /> : <ColorList values={values} colors={colors} />}
      </div>
    </div>
  )
}

function IntensityScale({ intensity }) {
  // On the log scale, min and max are log10 values; the tooltips show the real intensity.
  const realValue = (value) => (intensity.scale === 'log' ? Math.pow(10, value) : value)

  return (
    <div className="space-y-1.5">
      <div className="h-4 w-full rounded" style={{ background: INTENSITY_GRADIENT }} />
      <div className="flex justify-between text-[10px] text-slate-400 font-mono">
        <span title={`Min intensity: ${realValue(intensity.min).toExponential(2)}`}>{intensity.min.toFixed(2)}</span>
        <span title={`Max intensity: ${realValue(intensity.max).toExponential(2)}`}>{intensity.max.toFixed(2)}</span>
      </div>
      <div className="flex items-center gap-2 text-[10px] text-slate-400">
        <span className="w-3 h-3 rounded-full shrink-0 bg-gray-500" />
        <span>Not detected (intensity = 0)</span>
      </div>
      <p className="text-[10px] text-slate-500">Cool (low) → warm (high). Point size also scales with intensity.</p>
    </div>
  )
}

function ColorList({ values, colors }) {
  return (
    <div className="max-h-40 overflow-y-auto space-y-1">
      {values.slice(0, MAX_LEGEND_ITEMS).map((value) => (
        <div key={value} className="flex items-center gap-2 text-xs text-slate-300">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: rgb(colors.get(value) ?? colorFromText(value)) }}
          />
          <span className="truncate">{value}</span>
        </div>
      ))}
      {values.length > MAX_LEGEND_ITEMS && (
        <p className="text-xs text-slate-500">+{values.length - MAX_LEGEND_ITEMS} more…</p>
      )}
    </div>
  )
}
