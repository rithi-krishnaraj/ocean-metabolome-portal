import { useEffect, useState } from 'react'
import { RefreshCw, Save } from 'lucide-react'
import { getDataset, updateDataset } from '../../api'
import ColumnChecklist from './ColumnChecklist'

const INPUT_STYLE =
  'w-full bg-slate-900 border border-slate-600 rounded px-2 py-1 text-sm text-slate-200 focus:outline-none focus:border-ocean-500'

// The sample name is always shown, so it isn't in the checklist.
const ALWAYS_SHOWN = 'filename'

// Renames a dataset, imports it again from another GNPS task (its current tables stay
// until the new ones are ready), and chooses which metadata columns the map shows.
// The columns and what is hidden come from the server (GET /api/datasets/{name}).
export default function DatasetEditor({ dataset, onCancel, onSaved }) {
  const [name, setName] = useState(dataset.dataset_name)
  const [taskId, setTaskId] = useState(dataset.task_id ?? '')
  const [columns, setColumns] = useState(null)
  const [shownColumns, setShownColumns] = useState(new Set())
  const [savedHidden, setSavedHidden] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getDataset(dataset.dataset_name)
      .then((settings) => {
        if (cancelled) return
        const choosable = (settings.metadata_columns ?? []).filter((column) => column !== ALWAYS_SHOWN)
        const hidden = settings.hidden_columns ?? []
        setColumns(choosable)
        setSavedHidden(hidden)
        setShownColumns(new Set(choosable.filter((column) => !hidden.includes(column))))
      })
      .catch((e) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [dataset.dataset_name])

  async function save() {
    if (!name.trim()) {
      setError('Dataset name is required.')
      return
    }
    const changes = {}
    if (name.trim() !== dataset.dataset_name) changes.dataset_name = name.trim()
    if (taskId.trim() && taskId.trim() !== (dataset.task_id ?? '')) changes.task_id = taskId.trim()
    const hidden = (columns ?? []).filter((column) => !shownColumns.has(column))
    if (columns && [...hidden].sort().join('\n') !== [...savedHidden].sort().join('\n')) changes.hidden_columns = hidden
    if (Object.keys(changes).length === 0) {
      onCancel()
      return
    }
    setSaving(true)
    setError('')
    try {
      onSaved(await updateDataset(dataset.dataset_name, changes))
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 border-t border-slate-700 pt-2">
      <div className="space-y-1">
        <label className="text-xs text-slate-400 font-medium">Name</label>
        <input className={INPUT_STYLE} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="space-y-1">
        <label className="text-xs text-slate-400 font-medium">GNPS Task ID</label>
        <input
          className={`${INPUT_STYLE} font-mono`}
          placeholder="a new task ID imports the dataset again"
          value={taskId}
          onChange={(event) => setTaskId(event.target.value)}
        />
      </div>

      {columns === null && !error && (
        <p className="text-xs text-slate-500 flex items-center gap-1">
          <RefreshCw size={12} className="animate-spin" /> Loading metadata columns…
        </p>
      )}
      {columns && columns.length > 0 && (
        <ColumnChecklist
          columns={columns}
          selected={shownColumns}
          onChange={setShownColumns}
          listHeight="max-h-48"
          note={
            <p className="text-[11px] text-slate-500">
              Checked columns are shown for each sample on the map and can be used in Sample Filtering and the
              statistics. Unchecked columns are never sent to the public. The sample filename is always shown, and
              the latitude/longitude columns still place samples on the map.
            </p>
          }
        />
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="px-3 py-1.5 bg-ocean-600 hover:bg-ocean-500 text-white rounded text-xs font-medium disabled:opacity-50 flex items-center gap-1"
        >
          {saving ? <RefreshCw size={12} className="animate-spin" /> : <Save size={12} />} Save changes
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded text-xs font-medium"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
