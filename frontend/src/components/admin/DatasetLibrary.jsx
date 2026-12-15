import { useState } from 'react'
import { Database, Eye, EyeOff, Pencil, RefreshCw, Trash2, XCircle } from 'lucide-react'
import { clearFailedImports, deleteDataset, updateDataset } from '../../api'
import DatasetEditor from './DatasetEditor'

// The list of datasets, with each one's import status. A dataset can be renamed, imported
// again from another GNPS task, hidden from the map (or shown again), or deleted.
// New datasets are shown on the map.
// onChange is called after any change, so the page can load the list again.
export default function DatasetLibrary({ datasets, onChange, onMessage, onError }) {
  const [editingName, setEditingName] = useState(null)

  async function remove(dataset) {
    if (!window.confirm(`Delete dataset "${dataset.dataset_name}"?`)) return
    try {
      await deleteDataset(dataset.dataset_name)
      onMessage(`Dataset "${dataset.dataset_name}" deleted.`)
    } catch (e) {
      onError(e.message)
    }
    onChange()
  }

  async function clearFailed() {
    try {
      await clearFailedImports()
    } catch (e) {
      onError(e.message)
    }
    onChange()
  }

  async function toggleHidden(dataset) {
    try {
      await updateDataset(dataset.dataset_name, { hidden: !dataset.hidden })
      onMessage(`Dataset "${dataset.dataset_name}" is now ${dataset.hidden ? 'shown on' : 'hidden from'} the map.`)
    } catch (e) {
      onError(e.message)
    }
    onChange()
  }

  const hasFailedImports = datasets.some((dataset) => dataset.status === 'failed')

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Database size={18} className="text-ocean-400" /> Dataset Library
        </h2>
        <div className="flex items-center gap-3">
          {hasFailedImports && (
            <button onClick={clearFailed} className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1">
              <XCircle size={12} /> Clear failed
            </button>
          )}
          <button onClick={() => onChange()} className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1">
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </div>

      {datasets.length === 0 ? (
        <p className="text-slate-500 text-sm">No datasets saved yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {datasets.map((dataset) => {
            const importing = dataset.status === 'importing'
            return (
              <div
                key={dataset.dataset_name}
                className={`bg-slate-800 border border-slate-700 rounded-lg p-4 space-y-2 ${dataset.hidden ? 'opacity-70' : ''}`}
              >
                <div className="flex items-start justify-between">
                  <h3 className="font-semibold text-slate-200 text-sm break-all">{dataset.dataset_name}</h3>
                  <div className="flex shrink-0">
                    {dataset.available && !importing && (
                      <button
                        onClick={() => setEditingName(editingName === dataset.dataset_name ? null : dataset.dataset_name)}
                        className="text-slate-400 hover:text-slate-200 p-1"
                        title="Rename, import again, or choose the metadata shown on the map"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                    {dataset.available && (
                      <button
                        onClick={() => toggleHidden(dataset)}
                        className="text-slate-400 hover:text-slate-200 p-1"
                        title={dataset.hidden ? 'Show dataset on the map' : 'Hide dataset from the map'}
                      >
                        {dataset.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    )}
                    {!importing && (
                      <button onClick={() => remove(dataset)} className="text-red-400 hover:text-red-300 p-1" title="Delete dataset">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {editingName === dataset.dataset_name && (
                  <DatasetEditor
                    dataset={dataset}
                    onCancel={() => setEditingName(null)}
                    onSaved={(result) => {
                      setEditingName(null)
                      onMessage(
                        result.status === 'importing'
                          ? `Importing "${result.dataset_name}" again from the new task.`
                          : `Dataset "${result.dataset_name}" updated.`,
                      )
                      onChange()
                    }}
                  />
                )}

                <div className="text-xs text-slate-400 space-y-0.5">
                  {dataset.workflow && (
                    <p>
                      {dataset.workflow} · {dataset.source}
                    </p>
                  )}
                  {dataset.task_id ? (
                    <p className="font-mono text-[11px] break-all">{dataset.task_id}</p>
                  ) : (
                    <p>Uploaded tables</p>
                  )}
                  {dataset.tables.length > 0 && <p>Tables: {dataset.tables.join(', ')}</p>}
                  {importing && (
                    <p className="text-ocean-300 flex items-start gap-1">
                      <RefreshCw size={12} className="animate-spin shrink-0 mt-0.5" /> Importing: {dataset.step}
                    </p>
                  )}
                  {dataset.status === 'failed' && <p className="text-red-400">Import failed: {dataset.error}</p>}
                  {dataset.status === 'ready' && <p className="text-green-400">✓ Ready</p>}
                  {dataset.hidden ? (
                    <p className="text-yellow-500">Hidden from the map</p>
                  ) : (
                    dataset.available && <p className="text-slate-400">Shown on the map</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
