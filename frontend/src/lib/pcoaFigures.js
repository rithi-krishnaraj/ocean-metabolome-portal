import { categoryColor, rgb } from './colors'

// The PCoA plots, built from a /api/stats/pcoa result: the samples on the chosen two axes,
// one color per group, and the variance each axis explains.
export function pcoaFigures(result, coordinates, variance) {
  const { x_axis: xAxis, y_axis: yAxis, color_by: colorBy, permanova } = result.summary
  const percentOf = Object.fromEntries(variance.map((row) => [row.axis, row.percent_explained]))

  const samplesByGroup = {}
  for (const row of coordinates) {
    const group = row[colorBy] || 'N/A'
    samplesByGroup[group] = samplesByGroup[group] ?? []
    samplesByGroup[group].push(row)
  }

  const scatterData = Object.keys(samplesByGroup)
    .sort()
    .map((group, index) => ({
      type: 'scatter',
      mode: 'markers',
      name: group,
      x: samplesByGroup[group].map((row) => row[xAxis]),
      y: samplesByGroup[group].map((row) => row[yAxis]),
      text: samplesByGroup[group].map((row) => row.sample_id),
      hovertemplate: '%{text}<extra>%{fullData.name}</extra>',
      marker: { size: 8, opacity: 0.8, color: rgb(categoryColor(index)) },
    }))

  const title = permanova
    ? `PERMANOVA: pseudo-F = ${permanova.pseudo_F.toFixed(2)}, p = ${permanova.p_value}, R² = ${permanova.R2.toFixed(3)}`
    : ''

  return {
    scatter_plot: coordinates.length === 0 ? null : {
      data: scatterData,
      layout: {
        title: { text: title, font: { size: 12 }, x: 0.02, xanchor: 'left' },
        xaxis: { title: { text: axisTitle(xAxis, percentOf) } },
        yaxis: { title: { text: axisTitle(yAxis, percentOf) } },
        legend: { title: { text: colorBy } },
        margin: { t: 40, r: 20, b: 50, l: 60 },
        hovermode: 'closest',
      },
    },
    variance_plot: variance.length === 0 ? null : {
      data: [
        {
          type: 'bar',
          x: variance.map((row) => row.axis),
          y: variance.map((row) => row.percent_explained),
          marker: { color: '#0ea5e9' },
        },
      ],
      layout: {
        xaxis: { title: { text: 'Principal coordinate' } },
        yaxis: { title: { text: 'Variance explained (%)' } },
        margin: { t: 20, r: 20, b: 50, l: 60 },
      },
    },
  }
}

function axisTitle(axis, percentOf) {
  const percent = percentOf[axis]
  return percent == null ? axis : `${axis} (${percent.toFixed(1)}%)`
}
