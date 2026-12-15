import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { adminLogin, getAdminToken } from '../api'
import AdminPage from './AdminPage'

const INPUT_STYLE =
  'w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-md text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:border-transparent'

// Asks for a GNPS2 username and password, then shows the admin page. The server checks
// them with GNPS2 and only lets its admins (OCEAN_ADMINS) add, edit and delete datasets.
export default function AdminLogin() {
  const [loggedIn, setLoggedIn] = useState(() => getAdminToken() !== null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    const handleLoggedOut = () => {
      setLoggedIn(false)
      setError('Your admin session has expired. Please sign in again.')
    }
    window.addEventListener('admin-unauthorized', handleLoggedOut)
    return () => window.removeEventListener('admin-unauthorized', handleLoggedOut)
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setChecking(true)
    try {
      await adminLogin(username.trim(), password)
      setLoggedIn(true)
      setError('')
    } catch (e) {
      setError(e.message || 'Sign-in failed. Please try again.')
    } finally {
      setPassword('')
      setChecking(false)
    }
  }

  if (loggedIn) {
    return <AdminPage onLogout={() => setLoggedIn(false)} />
  }

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-60px)] bg-slate-900">
      <div className="bg-slate-800 p-8 rounded-lg shadow-xl border border-slate-700 w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <Lock size={32} className="text-ocean-400 mb-3" />
          <h2 className="text-2xl font-bold text-white mb-2">Admin Access</h2>
          <p className="text-slate-400 text-sm text-center">Sign in with your GNPS2 account to manage datasets.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="sr-only">
              GNPS2 username
            </label>
            <input
              id="username"
              autoComplete="username"
              className={INPUT_STYLE}
              placeholder="GNPS2 username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="sr-only">
              GNPS2 password
            </label>
            <input
              type="password"
              id="password"
              autoComplete="current-password"
              className={INPUT_STYLE}
              placeholder="GNPS2 password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          {error && <p className="text-red-400 text-sm text-center">{error}</p>}
          <button
            type="submit"
            disabled={checking}
            className="w-full bg-ocean-600 hover:bg-ocean-700 text-white font-semibold py-2 px-4 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 focus:ring-offset-slate-800 disabled:opacity-50"
          >
            {checking ? 'Checking…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-500">
          Your password goes to GNPS2 only and is never stored. Only the portal's admins can sign in.
        </p>
      </div>
    </div>
  )
}
