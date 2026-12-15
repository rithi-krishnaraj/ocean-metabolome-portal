import { useCallback, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Globe, HelpCircle, RotateCcw, Settings } from 'lucide-react'
import MapPage from './pages/MapPage'
import AdminLogin from './pages/AdminLogin'

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  )
}

// The top bar and the current page. The map's "Color By", "Reset Filters" and tour
// controls live in the top bar, so their state is kept here and passed to the map.
const COLOR_BY_NAMES = { _dataset: 'Dataset', _sample_id: 'Filename' }

function Layout() {
  const location = useLocation()
  const [colorBy, setColorBy] = useState('_dataset')
  const [colorOptions, setColorOptions] = useState(['_dataset'])
  const [resetCount, setResetCount] = useState(0)
  const [tourRestartCount, setTourRestartCount] = useState(0)

  const handleColorOptionsChange = useCallback((options) => {
    setColorOptions(options)
    setColorBy((current) => (options.includes(current) ? current : '_dataset'))
  }, [])

  const onMapPage = location.pathname === '/'

  return (
    <div className="flex flex-col h-screen bg-slate-900">
      <nav className="flex items-center gap-6 px-6 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
        <span className="text-ocean-400 font-bold text-lg tracking-wide flex items-center gap-2 shrink-0">
          <img src="/logo.png" alt="" className="h-7 w-7" />
          <img src="/logo3.png" alt="Ocean Metabolome Portal" className="h-5 w-auto" />
        </span>
        <NavItem to="/">
          <Globe size={14} /> World Map
        </NavItem>
        <NavItem to="/admin">
          <Settings size={14} /> Admin
        </NavItem>

        {onMapPage && (
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2" data-tour="color-by">
              <label className="text-xs text-slate-300 font-medium font-sans">Color By</label>
              <select
                className="bg-slate-900 border border-slate-600 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-ocean-500"
                value={colorBy}
                onChange={(event) => setColorBy(event.target.value)}
              >
                {colorOptions.map((option) => (
                  <option key={option} value={option}>
                    {COLOR_BY_NAMES[option] ?? option}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setResetCount(resetCount + 1)}
              data-tour="reset"
              className="bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-xs text-slate-300 hover:text-white hover:border-slate-400 transition-colors flex items-center gap-1.5 font-medium select-none active:scale-95"
              title="Clear all active filters"
            >
              <RotateCcw size={12} className="text-ocean-400" />
              Reset Filters
            </button>
            <button
              onClick={() => setTourRestartCount(tourRestartCount + 1)}
              className="bg-slate-900 border border-slate-600 rounded p-1.5 text-slate-300 hover:text-white hover:border-slate-400 transition-colors"
              title="Take the tour"
              aria-label="Take the tour"
            >
              <HelpCircle size={14} />
            </button>
          </div>
        )}
      </nav>

      <div className="flex-1 overflow-hidden">
        <Routes>
          <Route
            path="/"
            element={
              <MapPage
                colorBy={colorBy}
                onColorOptionsChange={handleColorOptionsChange}
                resetCount={resetCount}
                tourRestartCount={tourRestartCount}
              />
            }
          />
          <Route path="/admin" element={<AdminLogin />} />
        </Routes>
      </div>
    </div>
  )
}

function NavItem({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-1.5 text-sm px-3 py-1.5 rounded transition-colors ${
          isActive ? 'bg-ocean-600 text-white' : 'text-slate-400 hover:text-slate-200'
        }`
      }
    >
      {children}
    </NavLink>
  )
}
