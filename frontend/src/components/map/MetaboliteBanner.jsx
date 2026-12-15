// The note under the top-right buttons while a metabolite is shown on the map.
export default function MetaboliteBanner({ metaboliteName, sampleQuery, sampleColumn, visibleCount, totalCount }) {
  const hiddenCount = totalCount - visibleCount

  return (
    <div className="absolute top-14 right-3 z-10 bg-ocean-900/80 border border-ocean-700 rounded-lg px-3 py-2 text-[11px] text-ocean-100 max-w-md">
      <p>
        Showing samples for <span className="font-semibold">{metaboliteName}</span>
      </p>
      <p className="text-ocean-200/80 mt-0.5">Filters: {describeFilters(sampleQuery, sampleColumn)}</p>
      <p className="text-ocean-200/80">
        {visibleCount.toLocaleString()} of {totalCount.toLocaleString()} metabolite samples visible
        {hiddenCount > 0 && ` (${hiddenCount.toLocaleString()} filtered out)`}
      </p>
    </div>
  )
}

// For example "Dataset: Ocean, Tara; Depth: 5 to 20; Samples: 3 selected"
function describeFilters({ datasets, search, filters }, sampleColumn) {
  const parts = []
  if (datasets.length > 0) parts.push(`Dataset: ${listShort(datasets)}`)
  if (search) parts.push(`Sample name contains "${search}"`)
  for (const [column, filter] of Object.entries(filters)) {
    if (column === sampleColumn) {
      parts.push(`Samples: ${filter.values.length} selected`)
    } else if (filter.values) {
      parts.push(`${column}: ${listShort(filter.values.map((value) => value || 'N/A'))}`)
    } else if (filter.contains) {
      parts.push(`${column} contains "${filter.contains}"`)
    } else {
      parts.push(`${column}: ${filter.min ?? '…'} to ${filter.max ?? '…'}`)
    }
  }
  return parts.length > 0 ? parts.join('; ') : 'none'
}

function listShort(values) {
  const more = values.length > 3 ? ` +${values.length - 3} more` : ''
  return values.slice(0, 3).join(', ') + more
}
