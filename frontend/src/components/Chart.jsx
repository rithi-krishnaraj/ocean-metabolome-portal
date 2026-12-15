import { memo } from 'react'
import Plotly from 'plotly.js-dist-min'
import createPlotlyComponent from 'react-plotly.js/factory'

const Plot = createPlotlyComponent(Plotly)

// Axis style shared by the charts, which all have a white background.
export const LIGHT_AXIS = {
  gridcolor: '#f1f5f9',
  linecolor: '#cbd5e1',
  tickfont: { color: '#334155' },
}

// Plotly redraws the whole chart whenever it gets new props, and the analysis panels
// build new chart props on every render. Chart only passes them on to Plotly when one
// of the values in redrawOn has changed.
function Chart({ redrawOn, ...plotProps }) {
  return <Plot {...plotProps} />
}

function sameChart(previous, next) {
  return (
    previous.className === next.className &&
    previous.redrawOn.length === next.redrawOn.length &&
    previous.redrawOn.every((value, i) => Object.is(value, next.redrawOn[i]))
  )
}

export default memo(Chart, sameChart)
