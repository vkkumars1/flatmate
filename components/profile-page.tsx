'use client'

// The signed in user's profile screen. It loads the profile, lets the user edit and save it,
// shows verification status, and lists blocked users with an unblock button.

import { useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth'
import { CITIES } from '@/lib/cities'
import { Check, ChevronDown, LogOut, Moon, Pencil, ShieldCheck, Sun } from 'lucide-react'
import { Spinner } from '@/components/ui/foundation'
import {
  deleteAccount,
  getBlocks,
  getProfile,
  resendVerifyEmail,
  saveProfile,
  unblockUser,
  type BlockedUser,
} from '@/lib/mock-api'
import { ConfirmSheet } from '@/components/ui/motion-kit'
import { wipeBrowserSession } from '@/lib/auth-api'
import { getSocket } from '@/lib/socket'
import { logout as endSession } from '@/lib/auth-api'
import { Avatar } from '@/components/avatar'

// Shape of the profile data this page reads and edits. Most fields come from onboarding.
type Profile = {
  id?: string
  name: string
  city: string
  bio?: string
  plan?: string
  phone?: boolean
  email?: boolean
  gender?: string
  dob?: string
  budgetMin?: number
  budgetMax?: number
  moveInDate?: string
  occupation?: string
  mode?: string
  photos?: string[]
}

/**
 * Profile screen: header with theme toggle and log out, profile card, editable sections, bio, and blocked users.
 */
export function ProfilePage() {
  // Start from the signed-in user we already have, so the real name and avatar show on the very first paint
  // (no "Your name" placeholder that jumps when the profile arrives).
  const authUser = useAuthStore((s) => s.user)
  const [profile, setProfile] = useState<Profile>({ name: authUser?.name ?? '', city: '', bio: '', plan: 'FREE' })
  const [loaded, setLoaded] = useState(false)
  const [open, setOpen] = useState('basics')
  const [dark, setDark] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  // True when the profile could not be loaded at all (so we must not claim it is unfinished).
  const [loadFailed, setLoadFailed] = useState(false)
  // Load the saved profile when the page opens. The free server can be slow to wake up, so we try up to
  // 3 times before showing an error with a retry button.
  const loadProfile = useCallback(async () => {
    setLoadFailed(false)
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const data = await getProfile()
        setProfile((current) => ({ ...current, ...(data as Profile) }))
        setLoaded(true)
        return
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 1500))
      }
    }
    setLoadFailed(true)
  }, [])
  useEffect(() => {
    void loadProfile()
  }, [loadProfile])
  // How many of the two checks (phone and email) are done.
  const verified = [profile.phone, profile.email].filter(Boolean).length
  // Merges a change into the local profile and clears any old save error.
  const update = (patch: Partial<Profile>) => {
    setProfile((current) => ({ ...current, ...patch }))
    setSaveError('')
  }
  // Saves the profile to the server.
  // The server needs the onboarding fields, so we stop early with a clear message if any are missing.
  // The mode is also mapped from the onboarding values to the names the API expects.
  const persist = async () => {
    if (
      !profile.gender ||
      !profile.dob ||
      !profile.budgetMin ||
      !profile.budgetMax ||
      !profile.moveInDate ||
      !profile.occupation ||
      !profile.mode
    ) {
      setSaveError('Finish onboarding before saving profile changes.')
      return
    }
    try {
      await saveProfile({
        ...profile,
        mode:
          profile.mode === 'have-flat'
            ? 'HAS_FLAT'
            : profile.mode === 'need-flat'
              ? 'NEEDS_FLAT'
              : profile.mode,
      })
      setSaved(true)
      setSaveError('')
      window.setTimeout(() => setSaved(false), 1800)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save your profile.')
    }
  }
  // Ends the session everywhere, wipes this browser, and reloads on the landing page.
  const logout = async () => {
    await endSession()
  }
  return (
    <main
      className={dark ? 'min-h-screen bg-[#15120f] text-[#f4efe6]' : 'min-h-screen bg-[#f4efe6] text-[#111]'}
    >
      <div className="mx-auto max-w-5xl px-5 py-10">
        {/* Header: title, theme toggle and log out button */}
        <div className="mb-10 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#ff4d2e]">
              Your flatfit profile
            </p>
            <h1 className="mt-3 text-5xl font-black tracking-tight">
              Make the vibe <i className="font-serif font-normal">visible.</i>
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              aria-label="Toggle theme"
              onClick={() => setDark(!dark)}
              className="border-2 border-current p-3 shadow-[3px_3px_0_currentColor]"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-2 border-2 border-current px-4 py-3 font-mono text-xs uppercase shadow-[3px_3px_0_currentColor]"
            >
              <LogOut size={15} /> Log out
            </button>
          </div>
        </div>
        {/* Top row: profile card with save button, and verification level */}
        <section className="mb-8 grid gap-5 md:grid-cols-[1.4fr_1fr]">
          <div className="border-2 border-current bg-[#c8ff3d] p-6 text-[#111] shadow-[6px_6px_0_#111]">
            <div className="flex items-center gap-5">
              <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-[#111] bg-[#bfe3ff] text-3xl font-black">
                {/* A fixed-size placeholder until the profile loads, then the avatar. Same box, so nothing jumps. */}
                {loaded ? (
                  <Avatar
                    src={profile.photos?.[0]}
                    seed={authUser?.id ?? profile.name}
                    gender={profile.gender}
                    name={profile.name || 'You'}
                    className="size-full"
                  />
                ) : (
                  <span aria-hidden="true" className="size-full animate-pulse bg-[#111]/10" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-mono text-xs uppercase">
                  {loaded ? `${profile.plan} plan` : <span className="inline-block h-3 w-20 animate-pulse rounded bg-[#111]/15" />}
                </p>
                <h2 className="mt-1 min-h-9 text-3xl font-black">
                  {profile.name || <span className="inline-block h-7 w-40 animate-pulse rounded bg-[#111]/15" />}
                </h2>
                <p className="min-h-6">
                  {loadFailed ? (
                    <button type="button" onClick={() => void loadProfile()} className="font-mono text-xs uppercase underline">
                      Could not load. Tap to retry
                    </button>
                  ) : loaded ? (
                    // Only a profile that really has no city yet is unfinished.
                    profile.city || 'Finish onboarding to start matching'
                  ) : (
                    <span className="inline-block h-4 w-28 animate-pulse rounded bg-[#111]/15" />
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => void persist()}
              className="mt-6 w-full border-2 border-[#111] bg-[#ff4d2e] px-4 py-3 font-bold text-white transition-all hover:translate-y-0.5 hover:shadow-[3px_3px_0_#111]"
            >
              {saved ? 'Saved' : 'Save profile'}
            </button>
            {saveError && (
              <p className="mt-3 text-sm font-medium" role="alert">
                {saveError}
              </p>
            )}
          </div>
          <div className="border-2 border-current p-6 shadow-[4px_4px_0_currentColor]">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs uppercase">Verification level</p>
              <ShieldCheck className="text-[#ff4d2e]" />
            </div>
            <div className="mt-5 flex items-center gap-5">
              <div className="grid h-24 w-24 place-items-center rounded-full border-[10px] border-[#ff4d2e] text-2xl font-black">
                {verified}/2
              </div>
              <div className="space-y-2 text-sm">
                {[
                  ['Phone', profile.phone],
                  ['Email', profile.email],
                ].map(([label, done]) => (
                  <p key={String(label)} className="flex items-center gap-2">
                    <Check size={15} className={done ? 'text-[#ff4d2e]' : 'opacity-30'} />
                    {label}
                  </p>
                ))}
                {loaded && !profile.email && <ResendVerify />}
              </div>
            </div>
          </div>
        </section>
        {/* Collapsible sections: basics, lifestyle and deal-breakers. Only one is open at a time. */}
        {(
          [
            ['basics', 'Basics'],
            ['lifestyle', 'Lifestyle'],
            ['dealbreakers', 'Deal-breakers'],
          ] as const
        ).map(([key, label]) => (
          <section key={key} className="mb-4 border-2 border-current shadow-[4px_4px_0_currentColor]">
            <button
              onClick={() => setOpen(open === key ? '' : key)}
              className="flex w-full items-center justify-between p-5 text-left font-black"
            >
              <span className="flex items-center gap-3">
                <Pencil size={17} />
                {label}
              </span>
              <ChevronDown className={open === key ? 'rotate-180' : ''} />
            </button>
            {open === key && (
              <div className="grid gap-4 border-t-2 border-current p-5 md:grid-cols-2">
                {key === 'basics' ? (
                  <>
                    <label className="font-mono text-xs uppercase">
                      Name
                      <input
                        value={profile.name}
                        onChange={(e) => update({ name: e.target.value })}
                        className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"
                      />
                    </label>
                    <label className="font-mono text-xs uppercase">
                      City
                      {/* The same city list as onboarding and the filters, so everyone in a city finds each other */}
                      <select
                        value={profile.city}
                        onChange={(e) => update({ city: e.target.value })}
                        className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"
                      >
                        {profile.city && !(CITIES as readonly string[]).includes(profile.city) && (
                          <option value={profile.city}>{profile.city}</option>
                        )}
                        {!profile.city && <option value="">Choose your city</option>}
                        {CITIES.map((city) => (
                          <option key={city}>{city}</option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    <label className="font-mono text-xs uppercase">
                      House rhythm
                      <select className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base">
                        <option>Calm & tidy</option>
                        <option>Social & spontaneous</option>
                      </select>
                    </label>
                    <label className="font-mono text-xs uppercase">
                      Guests
                      <select className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base">
                        <option>Occasionally</option>
                        <option>Often</option>
                      </select>
                    </label>
                  </>
                )}
              </div>
            )}
          </section>
        ))}
        {/* Bio with a live character count */}
        <section className="border-2 border-current p-5 shadow-[4px_4px_0_currentColor]">
          <div className="mb-2 flex justify-between">
            <label htmlFor="bio" className="font-black">
              Your bio
            </label>
            <span className="font-mono text-xs">{(profile.bio || '').length}/300</span>
          </div>
          <textarea
            id="bio"
            maxLength={300}
            value={profile.bio || ''}
            onChange={(e) => update({ bio: e.target.value })}
            placeholder="Tell future flatmates what home feels like with you..."
            className="min-h-32 w-full resize-y border-2 border-current bg-transparent p-3"
          />
        </section>
        {/* Blocked users list */}
        <BlockedUsers />
        <DeleteAccount />
      </div>
    </main>
  )
}

/**
 * Live list of people you have blocked. It refreshes when you block someone from a chat.
 * Unblocking feels instant because the server tells both sides about it.
 */
function BlockedUsers() {
  const [items, setItems] = useState<BlockedUser[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  // Load the list now, and reload it whenever a block or unblock happens on the socket.
  useEffect(() => {
    // Fetch the latest list. On error we show an empty list instead of a broken screen.
    const load = () => {
      getBlocks()
        .then(setItems)
        .catch(() => setItems([]))
    }
    load()
    const socket = getSocket()
    socket.on('blocked', load)
    socket.on('unblocked', load)
    return () => {
      socket.off('blocked', load)
      socket.off('unblocked', load)
    }
  }, [])
  // Unblocks a user and removes them from the list right away.
  async function unblock(userId: string) {
    setBusy(userId)
    try {
      await unblockUser(userId)
      setItems((current) => current?.filter((item) => item.userId !== userId) ?? null)
    } finally {
      setBusy(null)
    }
  }
  return (
    <section className="mt-5 border-2 border-current p-5 shadow-[4px_4px_0_currentColor]">
      <h2 className="font-black">Blocked users</h2>
      {items === null ? (
        <p className="mt-4 border-t-2 border-current pt-4 text-sm opacity-60">Loading…</p>
      ) : !items.length ? (
        <p className="mt-4 border-t-2 border-current pt-4">None right now</p>
      ) : (
        items.map((item) => (
          <div
            key={item.userId}
            className="mt-4 flex items-center justify-between gap-4 border-t-2 border-current pt-4"
          >
            <span className="flex items-center gap-3">
              <Avatar
                src={item.avatar}
                seed={item.userId}
                gender={item.gender}
                name={item.name}
                className="size-10 rounded-full border-2 border-current bg-[#bfe3ff]"
              />
              <span>
                <b>{item.name}</b>
                {item.city && <span className="block text-xs opacity-60">{item.city}</span>}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void unblock(item.userId)}
              disabled={busy === item.userId}
              className="flex items-center gap-2 border-2 border-current px-3 py-2 font-mono text-xs uppercase disabled:opacity-50"
            >
              {busy === item.userId && <Spinner className="size-3" />}
              {busy === item.userId ? 'Unblocking…' : 'Unblock'}
            </button>
          </div>
        ))
      )}
    </section>
  )
}

/** "Send confirm link" under the unchecked Email row. */
function ResendVerify() {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'failed'>('idle')
  return (
    <button
      type="button"
      disabled={state === 'busy' || state === 'sent'}
      onClick={async () => {
        setState('busy')
        try {
          const r = await resendVerifyEmail()
          setState(r.sent || r.verified ? 'sent' : 'failed')
        } catch {
          setState('failed')
        }
      }}
      className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#ff4d2e] underline-offset-4 hover:underline disabled:opacity-70"
    >
      {state === 'busy' && <Spinner className="size-3" />}
      {state === 'busy'
        ? 'Sending…'
        : state === 'sent'
          ? 'Link sent, check your inbox'
          : state === 'failed'
            ? 'Could not send, try again'
            : 'Send confirm link'}
    </button>
  )
}

/** Deletes the account for good, after an "are you sure?" sheet. */
function DeleteAccount() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <section className="mt-8 border-2 border-dashed border-[#a32f1d]/50 p-5">
      <h2 className="font-black">Delete account</h2>
      <p className="mt-1 text-sm opacity-70">Removes your profile, matches, chats and payment history. This cannot be undone.</p>
      {error && <p role="alert" className="mt-2 text-sm text-[#a32f1d]">{error}</p>}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 border-2 border-[#a32f1d] px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#a32f1d] transition hover:bg-[#a32f1d] hover:text-white"
      >
        Delete my account
      </button>
      <ConfirmSheet
        open={open}
        title="Delete your account?"
        body="Everything goes: profile, matches, chats and payments. You will be logged out on every device."
        confirmLabel="Delete forever"
        busyLabel="Deleting…"
        busy={busy}
        tone="danger"
        onConfirm={async () => {
          setBusy(true)
          try {
            await deleteAccount()
            await wipeBrowserSession()
            window.location.replace('/')
          } catch (cause) {
            setBusy(false)
            setOpen(false)
            setError(cause instanceof Error ? cause.message : 'Could not delete your account.')
          }
        }}
        onCancel={() => !busy && setOpen(false)}
      />
    </section>
  )
}
