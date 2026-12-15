import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle, Link, LogOut, Plus, RefreshCw, Upload, X } from 'lucide-react'
import { addGnpsDataset, adminLogout, getAdminName, getMe, listDatasets, uploadDataset } from '../api'
import { FileDrop, MetadataFileDrop } from '../components/FileDrop'
import DatasetLibrary from '../components/admin/DatasetLibrary'
import AdminsSection from '../components/admin/AdminsSection'

const TABLE_FILE_TYPES = '.csv,.tsv,.txt,.xlsx,.parquet'
const DATASET_NAME_RULE = /^[A-Za-z0-9_-]{1,100}$/
// While a dataset is being imported, the library is loaded again this often.
const IMPORT_CHECK_MS = 3000

// Finds a dataset in the library that was already imported from this GNPS task ID.
function findDatasetFromTask(datasets, taskId) {
  const id = taskId.trim().toLowerCase()
  if (!id) return undefined
  return datasets.find((dataset) => String(dataset.task_id ?? '').toLowerCase() === id)
}

// Adds a dataset from a GNPS2 task or from uploaded tables. The server imports it in the
// background; the Dataset Library below shows its progress.
export default function AdminPage({ onLogout }) {
  const [source, setSource] = useState('files')
  const [datasetName, setDatasetName] = useState('')

  const [featureFile, setFeatureFile] = useState(null)
  const [metadataFile, setMetadataFile] = useState(null)
  const [annotationFile, setAnnotationFile] = useState(null)
  const [metadataValid, setMetadataValid] = useState(false)

  const [taskId, setTaskId] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [datasets, setDatasets] = useState([])
  // { username, admin, owner } from the server
  const [me, setMe] = useState(null)

  useEffect(() => {
    getMe()
      .then(setMe)
      .catch((e) => setError(e.message))
  }, [])

  const loadDatasets = useCallback(async () => {
    try {
      setDatasets(await listDatasets())
    } catch {
      // The library just stays as it was.
    }
  }, [])

  useEffect(() => {
    loadDatasets()
  }, [loadDatasets])

  const importing = datasets.some((dataset) => dataset.status === 'importing')
  useEffect(() => {
    if (!importing) return
    const timer = setInterval(loadDatasets, IMPORT_CHECK_MS)
    return () => clearInterval(timer)
  }, [importing, loadDatasets])

  const existingTaskDataset = source === 'gnps' ? findDatasetFromTask(datasets, taskId) : undefined
  const name = datasetName.trim()
  const nameTaken = datasets.some((dataset) => dataset.dataset_name.toLowerCase() === name.toLowerCase())
  const nameProblem = !name
    ? ''
    : !DATASET_NAME_RULE.test(name)
      ? 'A dataset name may only use letters, digits, _ and - (up to 100 characters).'
      : nameTaken
        ? `A dataset named "${name}" already exists.`
        : ''

  async function addDataset() {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      if (source === 'files') {
        const formData = new FormData()
        formData.append('dataset_name', name)
        formData.append('features', featureFile)
        formData.append('metadata', metadataFile)
        if (annotationFile) formData.append('annotations', annotationFile)
        await uploadDataset(formData)
        clearFiles()
      } else {
        await addGnpsDataset(taskId.trim(), name)
        setTaskId('')
      }
      setDatasetName('')
      setMessage(`Importing "${name}". Its progress is shown in the Dataset Library below.`)
      loadDatasets()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await adminLogout().catch(() => {})
    onLogout()
  }

  function clearFiles() {
    setFeatureFile(null)
    setMetadataFile(null)
    setAnnotationFile(null)
    setMetadataValid(false)
    setError('')
  }

  function clearTask() {
    setTaskId('')
    setError('')
  }

  const canAdd =
    !busy &&
    name &&
    !nameProblem &&
    (source === 'files' ? featureFile && metadataFile && metadataValid : taskId.trim() && !existingTaskDataset)

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="flex items-center justify-end gap-3 text-xs text-slate-400">
          <span>
            Signed in to GNPS2 as <span className="text-slate-200 font-medium">{me?.username ?? getAdminName()}</span>
            {me && ` (${me.owner ? 'owner' : 'admin'})`}
          </span>
          <button onClick={logout} className="flex items-center gap-1 text-slate-400 hover:text-slate-200">
            <LogOut size={12} /> Sign out
          </button>
        </div>

        {error && (
          <div className="flex gap-2 text-sm text-red-400 bg-red-900/20 border border-red-700/50 rounded-lg p-3">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            {error}
          </div>
        )}
        {message && (
          <div className="flex gap-2 text-sm text-green-400 bg-green-900/20 border border-green-700/50 rounded-lg p-3">
            <CheckCircle size={16} className="shrink-0 mt-0.5" />
            {message}
            <button className="ml-auto underline" onClick={() => setMessage('')}>
              dismiss
            </button>
          </div>
        )}

        <div className="space-y-6">
          <h2 className="text-lg font-bold text-slate-100">Add Dataset</h2>

          <div className="flex gap-2">
            <SourceButton active={source === 'files'} onClick={() => setSource('files')} icon={<Upload size={14} />}>
              Manual Upload
            </SourceButton>
            <SourceButton active={source === 'gnps'} onClick={() => setSource('gnps')} icon={<Link size={14} />}>
              GNPS Task ID
            </SourceButton>
          </div>

          <div className="space-y-1 max-w-lg">
            <label className="text-xs text-slate-400 font-medium">Dataset Name *</label>
            <input
              className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200"
              placeholder="e.g. San_Diego_2018"
              value={datasetName}
              onChange={(event) => setDatasetName(event.target.value)}
            />
            {nameProblem ? (
              <p className="text-xs text-yellow-400">{nameProblem}</p>
            ) : (
              <p className="text-xs text-slate-500">Letters, digits, _ and - only.</p>
            )}
          </div>

          {source === 'files' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-slate-400 font-medium">Feature Quantification Table *</label>
                  <FileDrop
                    label="Drag or click to upload"
                    accept={TABLE_FILE_TYPES}
                    onFile={setFeatureFile}
                    file={featureFile}
                    hint="csv, tsv, txt, xlsx, parquet"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-400 font-medium">
                    Metadata Table * (must include filename, Latitude & Longitude)
                  </label>
                  <MetadataFileDrop onFile={setMetadataFile} file={metadataFile} onValidChange={setMetadataValid} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-slate-400 font-medium">Annotation Table (optional)</label>
                <FileDrop
                  label="Drag or click to upload annotation table"
                  accept={TABLE_FILE_TYPES}
                  onFile={setAnnotationFile}
                  file={annotationFile}
                  hint="optional"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4 max-w-lg">
              <div className="space-y-1">
                <label className="text-xs text-slate-400 font-medium">GNPS Task ID</label>
                <input
                  className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 font-mono"
                  placeholder="e.g. b661d12ba88745639664988329c1363e"
                  value={taskId}
                  onChange={(event) => setTaskId(event.target.value)}
                />
              </div>
              <p className="text-xs text-slate-500">
                Supports FBMN (GNPS1 and GNPS2) and GNPS2 Everything Bagel tasks; the workflow is read from the task.
                Note: metadata with Latitude/Longitude is required for map display.
              </p>
              {existingTaskDataset && (
                <div className="flex gap-2 text-xs text-yellow-400 bg-yellow-900/20 border border-yellow-700/50 rounded p-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>
                    This GNPS task ID already exists in Dataset Library as "{existingTaskDataset.dataset_name}". Please
                    use a different task ID.
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={addDataset}
              disabled={!canAdd}
              className="px-6 py-2.5 bg-ocean-600 hover:bg-ocean-500 text-white font-medium rounded-lg text-sm disabled:opacity-50 flex items-center gap-2"
            >
              {busy ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Sending…
                </>
              ) : (
                <>
                  <Plus size={14} /> Add Dataset
                </>
              )}
            </button>

            {source === 'files' ? (
              <ClearButton onClick={clearFiles} disabled={busy || (!featureFile && !metadataFile && !annotationFile)}>
                Clear Inputs
              </ClearButton>
            ) : (
              <ClearButton onClick={clearTask} disabled={busy || !taskId.trim()}>
                Clear Input
              </ClearButton>
            )}
          </div>
        </div>

        <DatasetLibrary datasets={datasets} onChange={loadDatasets} onMessage={setMessage} onError={setError} />

        <AdminsSection me={me} onMessage={setMessage} onError={setError} />
      </div>
    </div>
  )
}

function SourceButton({ active, onClick, icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors
        ${active ? 'bg-ocean-600 border-ocean-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'}`}
    >
      {icon} {children}
    </button>
  )
}

function ClearButton({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-2"
    >
      <X size={14} /> {children}
    </button>
  )
}
