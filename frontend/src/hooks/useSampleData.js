import { useEffect, useState } from 'react'
import { pointSampleId, pointSampleKey } from '../lib/samples'

// Wait this long on a sample before loading it, so moving quickly past samples
// doesn't send a request for each one.
const LOAD_DELAY_MS = 250

// What has been loaded already: for each loader, sample key -> data. Kept for the whole
// visit, so a sample is only loaded once even if the panel or tab is closed in between.
const loaded = new Map()

// Loads data about the sample at a map point with loadSample(datasetId, sampleId),
// for example getSampleMetadata or getSampleMetabolites from api.js.
// data is undefined until it has loaded (or if loading failed).
export default function useSampleData(point, loadSample) {
  if (!loaded.has(loadSample)) loaded.set(loadSample, new Map())
  const cache = loaded.get(loadSample)
  const key = point ? pointSampleKey(point) : null

  const [data, setData] = useState(() => cache.get(key))
  const [loading, setLoading] = useState(() => !!key && !cache.has(key))

  useEffect(() => {
    if (!key) {
      setData(undefined)
      setLoading(false)
      return
    }
    if (cache.has(key)) {
      setData(cache.get(key))
      setLoading(false)
      return
    }

    let cancelled = false
    setData(undefined)
    setLoading(true)
    const timer = setTimeout(() => {
      loadSample(point._dataset_safe, pointSampleId(point))
        .then((answer) => {
          cache.set(key, answer)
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
  }, [key, cache, loadSample])

  return { data, loading }
}
