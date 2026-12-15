// A sample is identified by its dataset ID and its sample ID within that dataset.
export function sampleKey(datasetId, sampleId) {
  return `${String(datasetId).trim()}::${String(sampleId).trim()}`
}

// A map point's sample ID is its filename (see searchSamples in api.js).
export function pointSampleId(point) {
  return String(point._sample_id ?? '').trim()
}

export function pointSampleKey(point) {
  return sampleKey(point._dataset_safe, pointSampleId(point))
}

// Returns a copy of the set with the item added, or removed if it was already there.
export function toggleItem(set, item) {
  const next = new Set(set)
  if (next.has(item)) {
    next.delete(item)
  } else {
    next.add(item)
  }
  return next
}
