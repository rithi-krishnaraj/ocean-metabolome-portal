import { useCallback, useEffect, useState } from 'react'
import { Crown, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { addAdmin, listAdmins, removeAdmin } from '../../api'

// The admins, owners included (owners are admins). Owners can add and remove admins;
// other admins only see the list. me ({ username, owner }) and the list both come from the
// server. Owners are set in the server's settings (OCEAN_OWNERS), so they can't be changed here.
export default function AdminsSection({ me, onMessage, onError }) {
  const [owners, setOwners] = useState([])
  const [admins, setAdmins] = useState([])
  const [newAdmin, setNewAdmin] = useState('')
  const [busy, setBusy] = useState(false)
  const canChange = !!me?.owner

  const loadAdmins = useCallback(async () => {
    try {
      const data = await listAdmins()
      setOwners(data.owners)
      setAdmins(data.admins)
    } catch (e) {
      onError(e.message)
    }
  }, [onError])

  useEffect(() => {
    loadAdmins()
  }, [loadAdmins])

  async function add(event) {
    event.preventDefault()
    const name = newAdmin.trim()
    if (!name) return
    setBusy(true)
    try {
      const data = await addAdmin(name)
      setAdmins(data.admins)
      setNewAdmin('')
      onMessage(`${data.username} is now an admin.`)
    } catch (e) {
      onError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(name) {
    if (!window.confirm(`Remove ${name} as an admin?`)) return
    try {
      await removeAdmin(name)
      onMessage(`${name} is no longer an admin.`)
    } catch (e) {
      onError(e.message)
    }
    loadAdmins()
  }

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <ShieldCheck size={18} className="text-ocean-400" /> Admins
        </h2>
        <button onClick={loadAdmins} className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1">
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      <div className="max-w-lg bg-slate-800 border border-slate-700 rounded-lg p-4 space-y-3">
        <p className="text-xs text-slate-400">
          Owners and admins can add, edit and delete datasets. Only owners can add and remove admins.
        </p>

        <ul className="divide-y divide-slate-700/60">
          {admins.map((name) => {
            const owner = owners.includes(name)
            return (
              <PersonRow
                key={name}
                name={name}
                you={name === me?.username}
                role={owner ? 'Owner · Admin' : 'Admin'}
                icon={owner ? <Crown size={12} className="text-yellow-400" /> : <ShieldCheck size={12} className="text-ocean-400" />}
              >
                {canChange && !owner && (
                  <button onClick={() => remove(name)} className="text-red-400 hover:text-red-300 p-1" title="Remove admin">
                    <Trash2 size={14} />
                  </button>
                )}
              </PersonRow>
            )
          })}
        </ul>

        {canChange ? (
          <form onSubmit={add} className="flex gap-2 pt-1">
            <input
              className="flex-1 bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-ocean-500"
              placeholder="GNPS2 username"
              value={newAdmin}
              onChange={(event) => setNewAdmin(event.target.value)}
            />
            <button
              type="submit"
              disabled={busy || !newAdmin.trim()}
              className="px-3 py-1.5 bg-ocean-600 hover:bg-ocean-500 text-white rounded text-sm font-medium disabled:opacity-50 flex items-center gap-1"
            >
              <Plus size={14} /> Add admin
            </button>
          </form>
        ) : (
          <p className="text-xs text-slate-500">
            You are signed in as an admin ({me?.username}). Ask an owner to add or remove admins.
          </p>
        )}
        {canChange && (
          <p className="text-[11px] text-slate-500">
            Spell the name as the person signs in to GNPS2. Owners are set in the server's settings (OCEAN_OWNERS).
          </p>
        )}
      </div>
    </div>
  )
}

function PersonRow({ name, you, role, icon, children }) {
  return (
    <li className="flex items-center justify-between py-1.5 text-sm">
      <span className="flex items-center gap-2 text-slate-200">
        {icon} {name}
        {you && <span className="text-[10px] text-slate-500">(you)</span>}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wide text-slate-500">{role}</span>
        {children}
      </span>
    </li>
  )
}
