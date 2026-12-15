import maplibregl from 'maplibre-gl'

// Free background maps (no API key needed). To use another one, change BASEMAP at the bottom.
// outlinePoints draws a dark edge around the sample points, which helps on bright maps.

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'

function esriTiles(service, maxzoom, attribution = '') {
  return {
    type: 'raster',
    tiles: [`${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}`],
    tileSize: 256,
    maxzoom,
    attribution,
  }
}

const ESRI_LABELS = esriTiles('Reference/World_Boundaries_and_Places', 19, 'Labels &copy; Esri')

// Esri's label tiles have light text, which is hard to read on the light ocean map.
// Tiles requested as dark-labels://... are redrawn with black text on white edges.
// MapLibre only runs custom tile loading for URLs with their own scheme, hence the protocol.
maplibregl.addProtocol('dark-labels', async (params, abortController) => {
  const response = await fetch(params.url.replace('dark-labels://', 'https://'), { signal: abortController.signal })
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')
  context.drawImage(bitmap, 0, 0)
  const image = context.getImageData(0, 0, bitmap.width, bitmap.height)
  const pixels = image.data
  for (let i = 0; i < pixels.length; i += 4) {
    const brightness = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) / 255
    const gray = Math.round(255 * Math.min(1, Math.max(0, (0.65 - brightness) / 0.35)))
    pixels[i] = gray
    pixels[i + 1] = gray
    pixels[i + 2] = gray
  }
  context.putImageData(image, 0, 0)
  const blob = await canvas.convertToBlob()
  return { data: await blob.arrayBuffer() }
})

const ESRI_BLACK_LABELS = {
  ...ESRI_LABELS,
  tiles: ESRI_LABELS.tiles.map((url) => url.replace('https://', 'dark-labels://')),
}

function rasterStyle(imagery, labels = ESRI_LABELS) {
  return {
    version: 8,
    sources: { imagery, labels },
    layers: [
      { id: 'imagery', type: 'raster', source: 'imagery' },
      { id: 'labels', type: 'raster', source: 'labels' },
    ],
  }
}

const CARTO_DARK = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const ESRI_OCEAN_ATTRIBUTION = 'Esri, GEBCO, NOAA, National Geographic, DeLorme, HERE, Geonames.org, and other contributors'
const ESRI_CANVAS_ATTRIBUTION = 'Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS user community'

const BASEMAPS = {
  // Dark map from CARTO, with local place names
  'carto-dark': {
    style: CARTO_DARK,
    outlinePoints: false,
  },
  // Dark map from CARTO, with every place name in English
  'carto-dark-english': {
    style: CARTO_DARK,
    englishLabels: true,
    outlinePoints: false,
  },
  // Satellite photos
  'esri-satellite': {
    style: rasterStyle({
      type: 'raster',
      tiles: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Powered by Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    }),
    outlinePoints: true,
  },
  // NASA Blue Marble, blurry when zoomed in past level 8
  'nasa-blue-marble': {
    style: rasterStyle({
      type: 'raster',
      tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'],
      tileSize: 256,
      maxzoom: 8,
      attribution: 'Imagery: NASA Blue Marble (GIBS)',
    }),
    outlinePoints: true,
  },
  // Ocean depths in blue, with black place names
  'esri-ocean': {
    style: rasterStyle(esriTiles('Ocean/World_Ocean_Base', 16, ESRI_OCEAN_ATTRIBUTION), ESRI_BLACK_LABELS),
    outlinePoints: true,
  },
  // Ocean depths in blue, with names of trenches, ridges and seamounts and depth numbers
  'esri-ocean-depths': {
    style: rasterStyle(
      esriTiles('Ocean/World_Ocean_Base', 16, ESRI_OCEAN_ATTRIBUTION),
      esriTiles('Ocean/World_Ocean_Reference', 16),
    ),
    outlinePoints: true,
  },
  // Dark gray map
  'esri-dark-gray': {
    style: rasterStyle(
      esriTiles('Canvas/World_Dark_Gray_Base', 16, ESRI_CANVAS_ATTRIBUTION),
      esriTiles('Canvas/World_Dark_Gray_Reference', 16),
    ),
    outlinePoints: false,
  },
  // Light gray map
  'esri-light-gray': {
    style: rasterStyle(
      esriTiles('Canvas/World_Light_Gray_Base', 16, ESRI_CANVAS_ATTRIBUTION),
      esriTiles('Canvas/World_Light_Gray_Reference', 16),
    ),
    outlinePoints: true,
  },
}

export const BASEMAP = BASEMAPS['carto-dark-english']

// Returns the map style to give MapLibre. For englishLabels, every label is changed
// to show the English name when there is one.
export async function loadMapStyle(basemap) {
  if (!basemap.englishLabels) {
    return basemap.style
  }
  try {
    const response = await fetch(basemap.style)
    const style = await response.json()
    for (const layer of style.layers) {
      const textField = layer.layout?.['text-field']
      if (textField && JSON.stringify(textField).includes('"name')) {
        layer.layout['text-field'] = ['coalesce', ['get', 'name:en'], ['get', 'name']]
      }
    }
    return style
  } catch {
    return basemap.style
  }
}
