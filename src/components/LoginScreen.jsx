import { Cloud, HardDrive, Loader2, Play } from 'lucide-react'
import { useState } from 'react'
import { useSession } from '../context/SessionContext.jsx'
import { useUser } from '../context/UserContext.jsx'
import Character from './Character.jsx'

const NAME_RE = /^[\p{L}\p{N} _.-]{2,20}$/u

/** First-run "Enter adventurer name" screen: log into an existing profile or create one. */
export default function LoginScreen() {
  const { login, mode } = useSession()
  const { profile, look } = useUser()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async (username) => {
    const n = username.trim()
    if (!NAME_RE.test(n)) return setError('Use 2\u201320 letters, numbers, spaces, _ . or -')
    setBusy(true); setError('')
    try {
      await login(n, profile)
    } catch (e) {
      setError(friendly(e)); setBusy(false)
    }
  }

  return (
    <div className="stage relative flex flex-1 flex-col overflow-y-auto px-5 pb-6 pt-8 [scrollbar-width:none]">
      <div className="text-center">
        <h1 className="title-stroke text-5xl">WHIMSEY</h1>
        <p className="mt-1 font-bold text-white/85">Daily quests. Real friends. Tiny victories.</p>
      </div>

      <div className="mx-auto my-4 w-32 animate-float">
        <Character look={look} className="w-full drop-shadow-[0_8px_0_rgb(0_0_0/.3)]" />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); go(name) }} className="card p-4 text-ink" role="dialog" aria-labelledby="login-title">
        <h2 id="login-title" className="font-display text-2xl uppercase">Enter adventurer name</h2>
        <p className="mb-3 text-sm font-bold text-muted">Pick a unique name to create your profile.</p>
        <input
          autoFocus
          value={name}
          onChange={(e) => { setName(e.target.value); setError('') }}
          maxLength={20}
          placeholder="e.g. QuestQueen"
          aria-label="Adventurer name"
          className="w-full rounded-xl border-[3px] border-outline bg-surface-2 px-3 py-3 font-display text-xl focus:bg-surface focus:outline-none focus:ring-4 focus:ring-blue/40"
        />
        {error && <p role="alert" className="mt-2 text-sm font-bold text-pink">{error}</p>}
        <button type="submit" disabled={busy || !name.trim()} className="btn btn-gold mt-3 h-14 w-full text-2xl">
          {busy ? <Loader2 className="animate-spin" size={24} /> : <Play size={24} fill="currentColor" />} Play
        </button>
      </form>

      <div className="mt-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-xs font-bold text-white/75">
          {mode === 'supabase'
            ? <><Cloud size={14} /> Live sync via Supabase</>
            : <><HardDrive size={14} /> Local mode \u2014 add Supabase keys to sync across devices</>}
        </p>
      </div>
    </div>
  )
}

function friendly(e) {
  const m = e?.message ?? String(e)
  if (/relation .* does not exist|Could not find the table|schema cache/i.test(m)) return 'Database tables are missing — run supabase_schema.sql in the Supabase SQL Editor.'
  if (/Failed to fetch|NetworkError/i.test(m)) return "Can't reach Supabase — check VITE_SUPABASE_URL and your connection."
  return m
}
