import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react'

// Each step highlights the element that has data-tour="<target>".
const STEPS = [
  { target: 'color-by', title: 'Color By', text: 'Color the samples by dataset, filename or any metadata field.' },
  { target: 'reset', title: 'Reset Filters', text: 'Clear every filter and return to the full map.' },
  { target: 'sample-filter', title: 'Sample Filtering', text: 'Show only samples from the metadata categories you pick.' },
  {
    target: 'metabolite-filter',
    title: 'Metabolite Filtering',
    text: 'Search features by row ID, m/z, RT or annotation. Show one on the map to see its intensity across samples.',
  },
  {
    target: 'stats-dashboard',
    title: 'Statistical Analysis',
    text: 'Run PCoA, box plots, Van Krevelen and other analyses on the samples shown.',
  },
  {
    target: 'map-summary',
    title: 'Map Summary',
    text: 'Datasets, samples and metabolites currently on the map. Updates as you filter.',
  },
]

const WELCOME_SCREEN = -1
const CARD_WIDTH = 300
const CARD_MARGIN = 12
const HIGHLIGHT_PADDING = 6

// Set once the tour has been shown, so coming back to the map from the Admin page
// does not show it again. Reloading the page shows it again.
let alreadyShown = false

// A welcome screen with the portal logo, shown while the map loads, followed by a short
// tour of the main controls. Esc or Skip closes it. The "?" button in the top bar
// increases restartCount, which starts the tour again.
export default function WelcomeTour({ loading, restartCount = 0 }) {
  const [open, setOpen] = useState(!alreadyShown)
  const [step, setStep] = useState(WELCOME_SCREEN)
  const [targetBox, setTargetBox] = useState(null)

  useEffect(() => {
    alreadyShown = true
  }, [])

  // Only a click on the "?" button restarts the tour, not the count it already had
  // when the map page opened.
  const startingRestartCount = useRef(restartCount)
  useEffect(() => {
    if (restartCount === startingRestartCount.current) return
    startingRestartCount.current = restartCount
    setStep(0)
    setOpen(true)
  }, [restartCount])

  const close = useCallback(() => setOpen(false), [])

  const next = useCallback(() => {
    if (step + 1 < STEPS.length) {
      setStep(step + 1)
    } else {
      setOpen(false)
    }
  }, [step])

  const back = useCallback(() => setStep((current) => Math.max(WELCOME_SCREEN, current - 1)), [])

  // Follows the position of the highlighted element. It is checked regularly because
  // some elements only appear once the map data has loaded.
  useEffect(() => {
    if (!open || step === WELCOME_SCREEN) return
    const measure = () => {
      const element = document.querySelector(`[data-tour="${STEPS[step].target}"]`)
      const box = element?.getBoundingClientRect()
      setTargetBox((previous) => {
        if (!box || box.width === 0) return null
        const unchanged =
          previous &&
          previous.top === box.top &&
          previous.left === box.left &&
          previous.width === box.width &&
          previous.height === box.height
        if (unchanged) return previous
        return { top: box.top, left: box.left, width: box.width, height: box.height }
      })
    }
    measure()
    const timer = setInterval(measure, 250)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', measure)
    }
  }, [open, step])

  useEffect(() => {
    if (!open) return
    const handleKey = (event) => {
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowRight') next()
      else if (event.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, close, next, back])

  if (!open) return null

  if (step === WELCOME_SCREEN) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm px-4">
        <div className="w-full max-w-lg p-8 text-center space-y-5">
          <img src="/logo2.png" alt="Ocean Metabolome Portal" className="mx-auto w-72 h-72 object-contain" />
          <p className="text-base text-white">
            Explore marine dissolved organic matter metabolomics data on an interactive world map.
          </p>
          {loading && (
            <p className="flex items-center justify-center gap-2 text-sm text-white">
              <RefreshCw size={14} className="animate-spin text-ocean-400" /> Loading the map…
            </p>
          )}
          <div className="flex gap-3 justify-center">
            <button onClick={close} className="px-5 py-2.5 text-sm rounded-lg text-white hover:bg-white/10">
              {loading ? 'Skip tour' : 'Go to map'}
            </button>
            <button
              onClick={next}
              autoFocus
              className="px-5 py-2.5 text-sm rounded-lg bg-ocean-600 hover:bg-ocean-500 text-white font-medium"
            >
              Take the tour
            </button>
          </div>
        </div>
      </div>
    )
  }

  const current = STEPS[step]
  const isLastStep = step === STEPS.length - 1

  // The card goes below the highlighted element, or above it when there is no room.
  // Without an element it goes in the middle of the screen.
  let cardPosition = { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  if (targetBox) {
    const left = Math.min(
      Math.max(CARD_MARGIN, targetBox.left + targetBox.width / 2 - CARD_WIDTH / 2),
      window.innerWidth - CARD_WIDTH - CARD_MARGIN,
    )
    const belowTop = targetBox.top + targetBox.height + HIGHLIGHT_PADDING + CARD_MARGIN
    const fitsBelow = belowTop + 180 < window.innerHeight
    cardPosition = fitsBelow
      ? { top: belowTop, left }
      : { bottom: window.innerHeight - targetBox.top + HIGHLIGHT_PADDING + CARD_MARGIN, left }
  }

  return (
    <div className="fixed inset-0 z-[100]" onClick={(event) => event.target === event.currentTarget && close()}>
      {targetBox ? (
        // The very large shadow darkens everything around the highlighted element.
        <div
          className="fixed rounded-lg ring-2 ring-ocean-400 pointer-events-none transition-all duration-200"
          style={{
            top: targetBox.top - HIGHLIGHT_PADDING,
            left: targetBox.left - HIGHLIGHT_PADDING,
            width: targetBox.width + HIGHLIGHT_PADDING * 2,
            height: targetBox.height + HIGHLIGHT_PADDING * 2,
            boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.75)',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-950/75 pointer-events-none" />
      )}

      <div
        className="fixed bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-4 space-y-2"
        style={{ width: CARD_WIDTH, ...cardPosition }}
        role="dialog"
        aria-label={current.title}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wide text-slate-500">
            {step + 1} of {STEPS.length}
          </span>
          <button onClick={close} className="text-slate-500 hover:text-slate-300" title="Close tour">
            <X size={14} />
          </button>
        </div>
        <h3 className="text-sm font-semibold text-ocean-300">{current.title}</h3>
        <p className="text-sm text-slate-300">{current.text}</p>
        {!targetBox && <p className="text-xs text-slate-500">This appears once the map has loaded.</p>}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={back}
            className="flex items-center gap-1 px-2 py-1 text-xs rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <ChevronLeft size={14} /> Back
          </button>
          <button
            onClick={next}
            autoFocus
            className="flex items-center gap-1 px-3 py-1 text-xs rounded bg-ocean-600 hover:bg-ocean-500 text-white font-medium"
          >
            {isLastStep ? (
              'Finish'
            ) : (
              <>
                Next <ChevronRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
