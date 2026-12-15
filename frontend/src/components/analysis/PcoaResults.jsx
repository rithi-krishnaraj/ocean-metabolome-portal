import { AlertTriangle, BarChart3, RefreshCw } from 'lucide-react'
import Chart, { LIGHT_AXIS } from '../Chart'

const TABS = [
  { id: 'plot', label: 'Scatter Plot' },
  { id: 'variance', label: 'Explained Variance' },
  { id: 'permanova', label: 'PERMANOVA' },
  { id: 'data', label: 'Coordinates Data' },
]

// The right side of the PCoA panel: the results in four tabs.
export default function PcoaResults({ result, loading, error, tab, onTabChange }) {
  if (!result) {
    if (error) return <PcoaError message={error} />
    return (
      <div className="flex flex-col items-center justify-center py-24 border border-dashed border-slate-800 rounded-lg bg-slate-950/50">
        <BarChart3 size={32} className="text-slate-650 mb-3" />
        <h4 className="text-xs font-semibold text-slate-300">PCoA Analysis is ready to run</h4>
        <p className="text-[10px] text-slate-500 mt-1 max-w-xs text-center">
          Configure your settings on the left pane and click <strong className="text-ocean-400">Calculate PCoA</strong> to
          generate coordinate plots, explained variance, and data matrices.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="flex border-b border-slate-800 text-[11px] font-medium text-slate-400">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={`px-3 py-1.5 border-b-2 transition-colors ${
              tab === id ? 'border-ocean-500 text-ocean-400 font-semibold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400 gap-2">
          <RefreshCw className="animate-spin text-ocean-500" size={24} />
          <span className="text-xs">Running multivariate scaling calculations...</span>
        </div>
      )}
      {!loading && error && <PcoaError message={error} />}
      {!loading && !error && (
        <div className="pt-2">
          {tab === 'plot' && <ScatterPlot result={result} />}
          {tab === 'variance' && <VarianceChart result={result} />}
          {tab === 'permanova' && <PermanovaTable result={result} />}
          {tab === 'data' && <CoordinatesTable result={result} />}
        </div>
      )}
    </>
  )
}

function PcoaError({ message }) {
  return (
    <div className="rounded bg-red-950/20 border border-red-900/40 p-4 text-xs text-red-400 flex items-start gap-2">
      <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
      <div>{message}</div>
    </div>
  )
}

function EmptyMessage({ children }) {
  return <div className="text-center py-12 text-xs text-slate-500">{children}</div>
}

function ScatterPlot({ result }) {
  if (!result.scatter_plot) {
    return <EmptyMessage>No coordinates available. Try adjusting filters or select a different dataset.</EmptyMessage>
  }
  const { data, layout } = result.scatter_plot

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col items-center p-2">
      <Chart
        redrawOn={[result]}
        data={data}
        layout={{
          ...layout,
          autosize: true,
          paper_bgcolor: 'white',
          plot_bgcolor: 'white',
          font: { color: '#334155' },
          xaxis: { ...layout.xaxis, ...LIGHT_AXIS, title: { ...layout.xaxis?.title, font: { color: '#1e293b' } } },
          yaxis: { ...layout.yaxis, ...LIGHT_AXIS, title: { ...layout.yaxis?.title, font: { color: '#1e293b' } } },
        }}
        useResizeHandler={true}
        className="w-full min-h-[400px]"
        config={{ responsive: true, displayModeBar: true }}
      />
    </div>
  )
}

function VarianceChart({ result }) {
  if (!result.variance_plot) {
    return <EmptyMessage>No variance data available.</EmptyMessage>
  }
  const { data, layout } = result.variance_plot

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col items-center">
      <Chart
        redrawOn={[result]}
        data={data}
        layout={{
          ...layout,
          autosize: true,
          paper_bgcolor: 'white',
          plot_bgcolor: 'white',
          font: { color: '#334155' },
          xaxis: { ...layout.xaxis, ...LIGHT_AXIS },
          yaxis: { ...layout.yaxis, ...LIGHT_AXIS },
        }}
        useResizeHandler={true}
        className="w-full min-h-[300px]"
        config={{ responsive: true, displayModeBar: false }}
      />
    </div>
  )
}

function PermanovaTable({ result }) {
  if (!result.permanova) {
    return (
      <EmptyMessage>
        PERMANOVA results not available (requires at least 2 categories and 2 samples per category).
      </EmptyMessage>
    )
  }

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
        <h4 className="text-xs font-semibold text-slate-200">PERMANOVA Statistics</h4>
      </div>
      <div className="overflow-hidden border border-slate-800 rounded">
        <table className="w-full text-[11px] text-left border-collapse">
          <thead className="bg-slate-900 border-b border-slate-800 text-slate-400">
            <tr>
              <th className="px-3 py-2 font-semibold border-r border-slate-800 w-1/2">Metric</th>
              <th className="px-3 py-2 font-semibold w-1/2">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850">
            {result.permanova.map((row, index) => (
              <tr key={index}className="hover:bg-slate-800/30 text-slate-300">
                <td className="px-3 py-1.5 font-medium border-r border-slate-850 bg-slate-900/20">{row.Metric}</td>
                <td className="px-3 py-1.5 font-mono">{row.Value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CoordinatesTable({ result }) {
  const rows = result.coordinates ?? []
  if (rows.length === 0) {
    return <EmptyMessage>No coordinate data available.</EmptyMessage>
  }

  // The first 10 principal coordinates, in order: PC1, PC2, ...
  const axisNames = Object.keys(rows[0].coordinates ?? {})
    .filter((name) => name.startsWith('PC'))
    .sort((a, b) => parseInt(a.slice(2)) - parseInt(b.slice(2)))
    .slice(0, 10)

  const borderUnlessLast = (index) => (index < axisNames.length - 1 ? 'border-r border-slate-850' : '')

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
        <h4 className="text-xs font-semibold text-slate-200">Principal Coordinates Table (Top 10 PCs)</h4>
        <span className="text-[10px] text-slate-400">{rows.length} samples</span>
      </div>

      <div className="max-h-[220px] overflow-auto border border-slate-800 rounded">
        <table className="w-full text-[10px] text-slate-300 text-left border-collapse">
          <thead>
            <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 sticky top-0">
              <th className="px-2 py-1 font-semibold border-r border-slate-800">Sample ID</th>
              {axisNames.map((name, index) => (
                <th key={name} className={`px-2 py-1 font-semibold text-right ${borderUnlessLast(index)}`}>
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-850">
            {rows.map((row) => (
              <tr key={row.sample_id} className="hover:bg-slate-800/30">
                <td
                  className="px-2 py-1 font-mono text-slate-200 font-medium truncate max-w-[120px] border-r border-slate-850"
                  title={row.sample_id}
                >
                  {row.sample_id}
                </td>
                {axisNames.map((name, index) => (
                  <td key={name} className={`px-2 py-1 text-right font-mono ${borderUnlessLast(index)}`}>
                    {(row.coordinates[name] ?? 0).toFixed(4)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
