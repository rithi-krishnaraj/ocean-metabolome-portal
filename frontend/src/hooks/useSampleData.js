import { useEffect, useState } from 'react'
import { getSampleMetadata } from '../api'
import { pointSampleId, pointSampleKey } from '../lib/samples'

// Wait this long on a sample before loading it, so moving quickly past samples
// doesn't send a request for each one.
const LOAD_DELAY_MS = 250

// Metadata loaded already: sample key -> metadata. Kept for the whole visit, so a
// sample is only loaded once even if the panel is closed in between.
const loaded = new Map()

// Loads the metadata of the sample at a map point (for the details panel).
// data is undefined until it has loaded (or if loading failed).
export default function useSampleData(point) {
  const key = point ? pointSampleKey(point) : null

  const [data, setData] = useState(() => loaded.get(key))
  const [loading, setLoading] = useState(() => !!key && !loaded.has(key))

  useEffect(() => {
    if (!key) {
      setData(undefined)
      setLoading(false)
      return
    }
    if (loaded.has(key)) {
      setData(loaded.get(key))
      setLoading(false)
      return
    }

    let cancelled = false
    setData(undefined)
    setLoading(true)
    const timer = setTimeout(() => {
      getSampleMetadata(point._dataset, pointSampleId(point))
        .then((answer) => {
          loaded.set(key, answer)
          if (!cancelled) setData(answer)
        })
        .catch(() => {
          if (!cancelled) setData(undefined)
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, LOAD_DELAY_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key])

  return { data, loading }
}
