'use client'

import { useEffect, useState } from 'react'
import { Check, ChevronDown, LogOut, Moon, Pencil, ShieldCheck, Sun } from 'lucide-react'
import { getBlocks, getProfile, saveProfile, unblockUser, type BlockedUser } from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'
import { logout as endSession } from '@/lib/auth-api'
import { Avatar } from '@/components/avatar'

type Profile = { id?: string; name: string; city: string; bio?: string; plan?: string; phone?: boolean; email?: boolean; gender?: string; dob?: string; budgetMin?: number; budgetMax?: number; moveInDate?: string; occupation?: string; mode?: string; photos?: string[] }

export function ProfilePage() {
  const [profile, setProfile] = useState<Profile>({ name: '', city: '', bio: '', plan: 'FREE' })
  const [open, setOpen] = useState('basics')
  const [dark, setDark] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  useEffect(() => { getProfile().then((data) => setProfile((current) => ({ ...current, ...(data as Profile) }))).catch(() => setSaveError('Could not load your profile. Try again.')) }, [])
  const verified = [profile.phone, profile.email].filter(Boolean).length
  const update = (patch: Partial<Profile>) => { setProfile((current) => ({ ...current, ...patch })); setSaveError('') }
  const persist = async () => {
    if (!profile.gender || !profile.dob || !profile.budgetMin || !profile.budgetMax || !profile.moveInDate || !profile.occupation || !profile.mode) { setSaveError('Finish onboarding before saving profile changes.'); return }
    try { await saveProfile({ ...profile, mode: profile.mode === 'have-flat' ? 'HAS_FLAT' : profile.mode === 'need-flat' ? 'NEEDS_FLAT' : profile.mode }); setSaved(true); setSaveError(''); window.setTimeout(() => setSaved(false), 1800) }
    catch (cause) { setSaveError(cause instanceof Error ? cause.message : 'Could not save your profile.') }
  }
  const logout = async () => { await endSession(); window.location.href = '/' }
  return <main className={dark ? 'min-h-screen bg-[#15120f] text-[#f4efe6]' : 'min-h-screen bg-[#f4efe6] text-[#111]'}><div className="mx-auto max-w-5xl px-5 py-10">
    <div className="mb-10 flex items-start justify-between gap-4"><div><p className="font-mono text-xs uppercase tracking-[0.25em] text-[#ff4d2e]">Your flatfit profile</p><h1 className="mt-3 text-5xl font-black tracking-tight">Make the vibe <i className="font-serif font-normal">visible.</i></h1></div><div className="flex gap-2"><button aria-label="Toggle theme" onClick={() => setDark(!dark)} className="border-2 border-current p-3 shadow-[3px_3px_0_currentColor]">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><button onClick={logout} className="flex items-center gap-2 border-2 border-current px-4 py-3 font-mono text-xs uppercase shadow-[3px_3px_0_currentColor]"><LogOut size={15}/> Log out</button></div></div>
    <section className="mb-8 grid gap-5 md:grid-cols-[1.4fr_1fr]"><div className="border-2 border-current bg-[#c8ff3d] p-6 text-[#111] shadow-[6px_6px_0_#111]"><div className="flex items-center gap-5"><div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border-4 border-[#111] bg-[#bfe3ff] text-3xl font-black"><Avatar src={profile.photos?.[0]} seed={profile.id ?? profile.name} gender={profile.gender} name={profile.name || 'You'} className="size-full" /></div><div><p className="font-mono text-xs uppercase">{profile.plan} plan</p><h2 className="mt-1 text-3xl font-black">{profile.name || 'Your name'}</h2><p>{profile.city || 'Finish onboarding to start matching'}</p></div></div><button onClick={() => void persist()} className="mt-6 w-full border-2 border-[#111] bg-[#ff4d2e] px-4 py-3 font-bold text-white transition-all hover:translate-y-0.5 hover:shadow-[3px_3px_0_#111]">{saved ? 'Saved' : 'Save profile'}</button>{saveError && <p className="mt-3 text-sm font-medium" role="alert">{saveError}</p>}</div><div className="border-2 border-current p-6 shadow-[4px_4px_0_currentColor]"><div className="flex items-center justify-between"><p className="font-mono text-xs uppercase">Verification level</p><ShieldCheck className="text-[#ff4d2e]"/></div><div className="mt-5 flex items-center gap-5"><div className="grid h-24 w-24 place-items-center rounded-full border-[10px] border-[#ff4d2e] text-2xl font-black">{verified}/2</div><div className="space-y-2 text-sm">{[['Phone',profile.phone],['Email',profile.email]].map(([label,done]) => <p key={String(label)} className="flex items-center gap-2"><Check size={15} className={done ? 'text-[#ff4d2e]' : 'opacity-30'}/>{label}</p>)}</div></div></div></section>
    {([['basics','Basics'],['lifestyle','Lifestyle'],['dealbreakers','Deal-breakers']] as const).map(([key,label]) => <section key={key} className="mb-4 border-2 border-current shadow-[4px_4px_0_currentColor]"><button onClick={() => setOpen(open === key ? '' : key)} className="flex w-full items-center justify-between p-5 text-left font-black"><span className="flex items-center gap-3"><Pencil size={17}/>{label}</span><ChevronDown className={open === key ? 'rotate-180' : ''}/></button>{open === key && <div className="grid gap-4 border-t-2 border-current p-5 md:grid-cols-2">{key === 'basics' ? <><label className="font-mono text-xs uppercase">Name<input value={profile.name} onChange={e => update({name:e.target.value})} className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"/></label><label className="font-mono text-xs uppercase">City<input value={profile.city} onChange={e => update({city:e.target.value})} className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"/></label></> : <><label className="font-mono text-xs uppercase">House rhythm<select className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"><option>Calm & tidy</option><option>Social & spontaneous</option></select></label><label className="font-mono text-xs uppercase">Guests<select className="mt-2 w-full border-2 border-current bg-transparent p-3 font-sans text-base"><option>Occasionally</option><option>Often</option></select></label></>}</div>}</section>)}
    <section className="border-2 border-current p-5 shadow-[4px_4px_0_currentColor]"><div className="mb-2 flex justify-between"><label htmlFor="bio" className="font-black">Your bio</label><span className="font-mono text-xs">{(profile.bio || '').length}/300</span></div><textarea id="bio" maxLength={300} value={profile.bio || ''} onChange={e => update({bio:e.target.value})} placeholder="Tell future flatmates what home feels like with you..." className="min-h-32 w-full resize-y border-2 border-current bg-transparent p-3"/></section>
    <BlockedUsers />
  </div></main>
}

/** Live list: refreshes when you block someone from a chat, unblock is instant (server emits to both sides). */
function BlockedUsers() {
  const [items, setItems] = useState<BlockedUser[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => {
    const load = () => { getBlocks().then(setItems).catch(() => setItems([])) }
    load()
    const socket = getSocket()
    socket.on('blocked', load); socket.on('unblocked', load)
    return () => { socket.off('blocked', load); socket.off('unblocked', load) }
  }, [])
  async function unblock(userId: string) {
    setBusy(userId)
    try { await unblockUser(userId); setItems((current) => current?.filter((item) => item.userId !== userId) ?? null) } finally { setBusy(null) }
  }
  return <section className="mt-5 border-2 border-current p-5 shadow-[4px_4px_0_currentColor]"><h2 className="font-black">Blocked users</h2>
    {items === null ? <p className="mt-4 border-t-2 border-current pt-4 text-sm opacity-60">Loading…</p>
      : !items.length ? <p className="mt-4 border-t-2 border-current pt-4">None right now</p>
      : items.map((item) => <div key={item.userId} className="mt-4 flex items-center justify-between gap-4 border-t-2 border-current pt-4"><span className="flex items-center gap-3"><Avatar src={item.avatar} seed={item.userId} gender={item.gender} name={item.name} className="size-10 rounded-full border-2 border-current bg-[#bfe3ff]" /><span><b>{item.name}</b>{item.city && <span className="block text-xs opacity-60">{item.city}</span>}</span></span><button type="button" onClick={() => void unblock(item.userId)} disabled={busy === item.userId} className="border-2 border-current px-3 py-2 font-mono text-xs uppercase disabled:opacity-50">{busy === item.userId ? 'Unblocking…' : 'Unblock'}</button></div>)}
  </section>
}
