import { pcoaFigures } from './lib/pcoaFigures'

const API_BASE = '/api'

// The sign-in token is kept in memory only, so reloading the page signs the admin out.
let adminToken = null
let adminName = null

export function getAdminToken() {
  return adminToken
}

export function getAdminName() {
  return adminName
}

export function clearAdminToken() {
  adminToken = null
  adminName = null
}

async function request(method, path, body) {
  const options = { method, headers: {} }
  if (body instanceof FormData) {
    options.body = body
  } else if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  if (adminToken) {
    options.headers.Authorization = `Bearer ${adminToken}`
  }

  const response = await fetch(API_BASE + path, options)
  const data = await response.json().catch(() => ({}))

  if (response.status === 401 && adminToken) {
    // The token expired or the server's secret changed, so the admin has to sign in again.
    clearAdminToken()
    window.dispatchEvent(new Event('admin-unauthorized'))
  }
  if (!response.ok) {
    throw new Error(errorText(data.detail) || `HTTP ${response.status}`)
  }
  return data
}

// FastAPI gives a text detail, or for a bad request body a list of problems.
function errorText(detail) {
  if (Array.isArray(detail)) return detail.map((problem) => problem.msg).join('; ')
  return detail
}

const get = (path) => request('GET', path)
const post = (path, body) => request('POST', path, body)
const datasetPath = (name) => `/datasets/${encodeURIComponent(name)}`

// ---- Sign-in (GNPS2 account) ----

export async function adminLogin(username, password) {
  const data = await post('/auth/login', { username, password })
  adminToken = data.token
  adminName = data.username
  return data
}

// Who is signed in, as the server sees it now: { username, admin, owner }.
// Owners add and remove admins; owners and admins change datasets.
export const getMe = () => get('/auth/me')

export async function adminLogout() {
  try {
    await post('/auth/logout')
  } finally {
    clearAdminToken()
  }
}

// ---- Owners and admins ----

// { admins, owners }: GNPS2 usernames; admins includes the owners (owners are admins)
export const listAdmins = () => get('/admins')

export const addAdmin = (username) => post('/admins', { username })

export const removeAdmin = (username) => request('DELETE', `/admins/${encodeURIComponent(username)}`)

// ---- Datasets ----

// Each dataset: dataset_name, workflow, task_id, source, tables, available,
// status ('ready', 'importing' or 'failed'), step and error.
export async function listDatasets() {
  const data = await get('/datasets')
  return data.datasets
}

export const getDataset = (name) => get(datasetPath(name))

export const addGnpsDataset = (taskId, datasetName) => post('/datasets', { task_id: taskId, dataset_name: datasetName })

// formData: dataset_name, features, metadata and (optional) annotations
export const uploadDataset = (formData) => post('/datasets/upload', formData)

// changes: { dataset_name } to rename it, { task_id } to import it again from another task,
// { hidden } to hide it from the map, { hidden_columns } for the metadata columns the map doesn't show
export const updateDataset = (name, changes) => request('PATCH', datasetPath(name), changes)

export const deleteDataset = (name) => request('DELETE', datasetPath(name))

// Clears the failed imports from the dataset list.
export const clearFailedImports = () => request('DELETE', '/imports/failed')

// ---- Map ----

// Every imported dataset: name, safe_name (the same), n_samples, n_features and has_coords.
export async function getDatasetSummaries() {
  // Hidden datasets are only listed for a signed-in admin; the map never shows them.
  const datasets = (await listDatasets()).filter((dataset) => dataset.available && !dataset.hidden)
  const details = await Promise.all(datasets.map((dataset) => getDataset(dataset.dataset_name)))
  return details.map((dataset) => ({
    name: dataset.dataset_name,
    safe_name: dataset.dataset_name,
    n_samples: dataset.tables.metadata?.rows ?? 0,
    n_features: dataset.tables.features?.rows ?? 0,
    has_coords: !!(dataset.lat_col && dataset.lon_col),
  }))
}

// The samples a sample query keeps (POST /api/samples/search), with every one that has
// coordinates as a map point: _lat, _lon, _dataset, _dataset_safe, _sample_id (its
// filename), _intensity (with query.metabolite) and its value in each of query.point_columns.
// query: datasets, search, filters, metabolite, point_columns.
export async function searchSamples(query) {
  const result = await post('/samples/search', { ...query, points: true, limit: 1 })
  const points = result.points.map(([lat, lon, datasetIndex, filename, intensity, ...values]) => {
    const dataset = result.selected_datasets[datasetIndex]
    const point = { _lat: lat, _lon: lon, _dataset: dataset, _dataset_safe: dataset, _sample_id: filename, _intensity: intensity }
    result.point_columns.forEach((column, index) => {
      point[column] = values[index]
    })
    return point
  })
  return { ...result, points }
}

// One sample's metadata: { column: value }.
export async function getSampleMetadata(datasetId, sampleId) {
  const params = new URLSearchParams({ dataset: datasetId, sample: sampleId })
  const result = await get(`/samples/metadata?${params}`)
  return result.metadata
}

// The features detected in one sample, most intense first: metabolite, annotation, intensity, ...
// One page of the features detected in a sample, most intense first, keeping only those
// whose name or annotation contains the search text. Returns { total, matching, metabolites }.
export async function getSampleMetabolites(datasetId, sampleId, { search = '', offset = 0, limit = 200 } = {}) {
  const params = new URLSearchParams({ dataset: datasetId, sample: sampleId, search, offset, limit })
  return get(`/samples/metabolites?${params}`)
}

// A retention time as typed: "5-6" is that range, "5.2" is 5.1 to 5.3 minutes.
function retentionTimeRange(text) {
  const parts = String(text).split('-').map((part) => part.trim()).filter(Boolean).map(Number)
  if (parts.length === 0 || parts.some((part) => !Number.isFinite(part))) return {}
  if (parts.length === 1) return { rt_min: parts[0] - 0.1, rt_max: parts[0] + 0.1 }
  return { rt_min: parts[0], rt_max: parts[1] }
}

// The Metabolite Filtering search, in the samples sampleQuery keeps (as searchSamples).
// query: row_id, row_mz (within 10 ppm), row_retention_time (see retentionTimeRange),
// annotation, has_annotation.
export async function searchMetabolites(query, sampleQuery) {
  const mz = Number(query.row_mz)
  const result = await post('/metabolites/search', {
    samples: sampleQuery,
    row_id: query.row_id.trim(),
    mz: query.row_mz.trim() && mz > 0 ? mz : null,
    mz_tolerance: 10,
    mz_unit: 'ppm',
    ...retentionTimeRange(query.row_retention_time),
    annotation: query.annotation.trim(),
    annotated_only: query.has_annotation,
    limit: 500,
  })
  return {
    total: result.total,
    features: result.metabolites.map((feature) => ({
      ...feature,
      dataset_safe: feature.dataset,
      row_mz: feature.mz,
      row_retention_time: feature.rt,
      detected_sample_count: feature.detected,
      sample_count: feature.measured,
    })),
  }
}

// The samples (with coordinates) in which a feature was measured, and those where it was
// detected with their intensity, most intense first.
export async function getMetaboliteSamples(datasetId, metabolite) {
  const result = await post('/samples/search', {
    datasets: [datasetId],
    metabolite: { dataset: datasetId, metabolite },
    points: true,
    limit: 1,
  })
  const measured = []
  const present = []
  for (const [, , , filename, intensity] of result.points) {
    if (intensity == null) continue
    measured.push(filename)
    if (intensity > 0) present.push({ dataset_safe: datasetId, sample_id: filename, intensity })
  }
  present.sort((a, b) => b.intensity - a.intensity)
  return { measured, present }
}

// ---- Statistical analysis ----

// What the analysis forms offer for a dataset: its metadata columns (with at most 200
// values), each column's values, and each sample with its value in each column.
export async function getMetadataSchema(datasetId) {
  const options = await get(`/stats/options?dataset=${encodeURIComponent(datasetId)}`)
  const columns = Object.keys(options.columns)
  const samples = options.samples.map((sampleId, index) => {
    const sample = { sample_id: sampleId }
    for (const column of columns) {
      const { values, codes } = options.columns[column]
      sample[column] = values[codes[index]]
    }
    return sample
  })
  // Samples without a value are left out of a PCoA, so "" is not offered as a category.
  const categories = Object.fromEntries(columns.map((column) => [column, options.columns[column].values.filter((value) => value !== '')]))
  return { columns, categories, samples }
}

// Features of a dataset for the box plot list, most widely detected first. The search
// text is a row ID when it is a number, otherwise part of the annotation.
export async function getMetaboliteList(datasetId, search) {
  const text = search.trim()
  const isRowId = /^\d+$/.test(text)
  const result = await post('/metabolites/search', {
    samples: { datasets: [datasetId] },
    row_id: isRowId ? text : '',
    annotation: isRowId ? '' : text,
    limit: 500,
  })
  return result.metabolites.map((feature) => ({ id: feature.metabolite, max_intensity: feature.max_intensity }))
}

// One table of a stats result as a list of objects.
function tableRows(table) {
  return table.rows.map((row) => Object.fromEntries(table.columns.map((column, index) => [column, row[index]])))
}

export async function getBoxplotData(datasetId, metabolite, sampleIds, groupBy) {
  const result = await post('/stats/boxplot', { dataset: datasetId, metabolite, group_by: groupBy, samples: sampleIds })
  return { data: tableRows(result.tables.values), summary: result.summary }
}

export async function runPcoa(settings) {
  const result = await post('/stats/pcoa', settings)
  const variance = tableRows(result.tables.variance)
  return {
    ...pcoaFigures(result, tableRows(result.tables.coordinates), variance),
    proportion_explained: variance.map((row) => row.percent_explained / 100),
    permanova: result.tables.permanova.rows.map(([metric, value]) => ({ Metric: metric, Value: value })),
    coordinates: tableRows(result.tables.coordinates).map(({ sample_id, ...values }) => ({ sample_id, coordinates: values })),
    warnings: result.warnings,
  }
}

// The compound classes the formula plots can be filtered by: { column: [{ value, count }] }.
export async function getFormulaClasses(datasetId, includeMsbuddy) {
  const params = new URLSearchParams({ dataset: datasetId, show_msbuddy: String(includeMsbuddy) })
  const options = await get(`/stats/options?${params}`)
  return options.class_columns
}

// Van Krevelen and carbon oxidation state: the most intense features with a molecular formula,
// in the chosen classes (categories of filterBy; null = all) and matching the search.
async function formulaPlot(test, { datasetId, includeMsbuddy, colorBy, filterBy, categories, search }) {
  const result = await post(`/stats/${test}`, {
    dataset: datasetId,
    show_msbuddy: includeMsbuddy,
    color_by: colorBy,
    filter_by: filterBy,
    categories,
    search,
  })
  return { points: tableRows(result.tables.points), annotated_features: result.summary.annotated_features }
}

export const getVanKrevelenData = (settings) => formulaPlot('vankrevelen', settings)

export async function getCarbonOxStateData(settings) {
  const result = await formulaPlot('nosc', settings)
  return { ...result, points: result.points.map((point) => ({ ...point, cos: point.nosc })) }
}
