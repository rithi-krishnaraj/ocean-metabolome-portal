// Colors are [red, green, blue] arrays with values from 0 to 255.

// Distinct colors for categories such as datasets or metadata values.
const CATEGORY_COLORS = [
  [56, 189, 248], // sky
  [251, 146, 60], // orange
  [74, 222, 128], // green
  [244, 114, 182], // pink
  [250, 204, 21], // yellow
  [167, 139, 250], // violet
  [45, 212, 191], // teal
  [248, 113, 113], // red
  [163, 230, 53], // lime
  [96, 165, 250], // blue
  [232, 121, 249], // fuchsia
  [253, 224, 171], // sand
]

// Intensity colors from low (blue) to high (red).
const INTENSITY_STOPS = [
  [0.0, [59, 130, 246]],
  [0.35, [34, 211, 238]],
  [0.65, [250, 204, 21]],
  [1.0, [239, 68, 68]],
]

export function rgb([red, green, blue]) {
  return `rgb(${red},${green},${blue})`
}

export const INTENSITY_GRADIENT = `linear-gradient(to right, ${INTENSITY_STOPS.map(([, color]) => rgb(color)).join(', ')})`

export function hslToRgb(hue, saturation = 0.75, lightness = 0.6) {
  const amount = saturation * Math.min(lightness, 1 - lightness)
  const channel = (n) => {
    const k = (n + hue / 30) % 12
    return Math.round((lightness - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255)
  }
  return [channel(0), channel(8), channel(4)]
}

// The same text always gets the same color.
export function colorFromText(text) {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  }
  return hslToRgb(hash % 360)
}

const SATURATIONS = [0.75, 0.95, 0.55]
const LIGHTNESSES = [0.6, 0.45, 0.75, 0.52, 0.68]

// Once the fixed colors run out, hues are spaced by the golden angle so that
// neighboring categories still look different, and saturation and lightness
// change too, so there are many more colors that can be told apart.
export function categoryColor(index) {
  if (index < CATEGORY_COLORS.length) {
    return CATEGORY_COLORS[index]
  }
  const step = index - CATEGORY_COLORS.length
  const hue = (step * 137.508 + 20) % 360
  const saturation = SATURATIONS[step % SATURATIONS.length]
  const lightness = LIGHTNESSES[step % LIGHTNESSES.length]
  return hslToRgb(hue, saturation, lightness)
}

// Color for a value from 0 (lowest intensity) to 1 (highest intensity).
export function intensityColor(value) {
  const t = Math.max(0, Math.min(1, value))
  for (let i = 0; i < INTENSITY_STOPS.length - 1; i++) {
    const [start, startColor] = INTENSITY_STOPS[i]
    const [end, endColor] = INTENSITY_STOPS[i + 1]
    if (t <= end) {
      const fraction = (t - start) / (end - start)
      return startColor.map((channel, j) => Math.round(channel + (endColor[j] - channel) * fraction))
    }
  }
  return INTENSITY_STOPS[INTENSITY_STOPS.length - 1][1]
}
