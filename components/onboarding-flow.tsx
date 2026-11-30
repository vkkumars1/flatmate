'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BrushCleaning, Check, ChevronLeft, ChevronRight, CloudUpload, Moon, PartyPopper, Sun, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { getProfile, saveDealBreakers, saveLifestyle, saveProfile, uploadPhoto } from '@/lib/mock-api'
import { useAuthStore } from '@/store/auth'
import { onboardingSchemas, type OnboardingData, type OnboardingStep } from '@/lib/schemas'
import { playStepSound } from '@/lib/sounds'

const steps: OnboardingStep[] = ['mode', 'basics', 'budget', 'sleep', 'cleanliness', 'habits', 'dealBreakers', 'photos', 'bio', 'done']
const cities = ['Gurugram', 'Bangalore', 'Pune', 'Delhi', 'Mumbai']
const habits = ['smoking', 'drinking', 'pets', 'diet', 'cooking', 'guests', 'noise'] as const
const habitLabels: Record<(typeof habits)[number], string> = { smoking: 'Smoking', drinking: 'Drinking', pets: 'Pets', diet: 'Diet', cooking: 'Cooking', guests: 'Guests', noise: 'Noise' }
const initialData: OnboardingData = { mode: '', name: '', gender: '', dob: '', city: '', occupation: '', minBudget: 10000, maxBudget: 30000, moveInDate: '', sleepTime: 23, wakeTime: 7, cleanliness: 0, habits: {}, dealBreakers: [], photos: [], uploadedPhotos: [], bio: '' }
const draftKey = 'flatfit:onboarding-draft'

function profilePayload(data: OnboardingData, photos = data.uploadedPhotos) {
  return { name: data.name.trim(), gender: data.gender, dob: data.dob, city: data.city, bio: data.bio, budgetMin: data.minBudget, budgetMax: data.maxBudget, moveInDate: data.moveInDate, occupation: data.occupation.trim(), mode: data.mode === 'have-flat' ? 'HAS_FLAT' : 'NEEDS_FLAT', photos }
}

function lifestylePayload(data: OnboardingData) {
  return {
    sleepTime: ((data.sleepTime % 24) * 60 + 1440) % 1440,
    wakeTime: (data.wakeTime * 60) % 1440,
    cleanliness: Math.max(1, data.cleanliness),
    smoking: Boolean(data.habits.smoking),
    drinking: Boolean(data.habits.drinking),
    pets: Boolean(data.habits.pets),
    diet: data.habits.diet ? 'PREFERENCE' : 'ANY',
    guestsLevel: data.habits.guests ? 4 : 2,
    noiseLevel: data.habits.noise ? 4 : 2,
    cooking: data.habits.cooking ? 'OFTEN' : 'RARELY',
  }
}

function FieldError({ message }: { message?: string }) { return message ? <p className="mt-2 text-sm font-medium text-[#d92d20]">{message}</p> : null }
function Sticker({ children, selected, onClick, tone = 'paper' }: { children: React.ReactNode; selected?: boolean; onClick?: () => void; tone?: 'paper' | 'lime' | 'sky' }) { return <button type="button" onClick={onClick} className={`rounded-full border-2 border-black px-4 py-3 text-left text-sm font-bold shadow-[3px_3px_0_#111] transition hover:-translate-y-0.5 ${selected ? 'bg-[#ff4d2e] text-white' : tone === 'lime' ? 'bg-[#c8ff3d]' : tone === 'sky' ? 'bg-[#bfe3ff]' : 'bg-[#f4efe6]'}`}>{children}</button> }

export function OnboardingFlow() {
  const router = useRouter()
  const userId = useAuthStore((state) => state.user?.id)
  const userDraftKey = userId ? `${draftKey}:${userId}` : null
  const [index, setIndex] = useState(0)
  const [data, setData] = useState<OnboardingData>(initialData)
  const [direction, setDirection] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [draftReady, setDraftReady] = useState(false)
  const [hasLocalDraft, setHasLocalDraft] = useState(false)
  const [resumeReady, setResumeReady] = useState(false)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const step = steps[index]
  const progress = index === steps.length - 1 ? 100 : Math.round((index / (steps.length - 1)) * 100)

  useEffect(() => {
    if (!userId || !userDraftKey) return
    setDraftReady(false)
    setResumeReady(false)
    setHasLocalDraft(false)
    setData(initialData)
    setIndex(0)
    try {
      const saved = localStorage.getItem(userDraftKey)
      const legacyDraft = saved ? null : localStorage.getItem(draftKey)
      const draftContent = saved ?? legacyDraft
      if (draftContent) {
        const draft = JSON.parse(draftContent) as { index?: number; data?: Partial<OnboardingData> }
        if (draft.data) {
          setHasLocalDraft(true)
          setData({ ...initialData, ...draft.data, gender: canonicalGender(draft.data.gender), photos: [], uploadedPhotos: draft.data.uploadedPhotos ?? [] })
          setIndex(Math.max(0, Math.min(steps.length - 1, draft.index ?? 0)))
          if (!saved) localStorage.setItem(userDraftKey, draftContent)
        }
      }
      localStorage.removeItem(draftKey)
    } catch {
      localStorage.removeItem(userDraftKey)
      localStorage.removeItem(draftKey)
    } finally {
      setDraftReady(true)
    }
  }, [userDraftKey, userId])

  useEffect(() => {
    if (!resumeReady || !userId || !userDraftKey) return
    if (step === 'done') { localStorage.removeItem(userDraftKey); return }
    localStorage.setItem(userDraftKey, JSON.stringify({ index, data: { ...data, photos: [] } }))
  }, [data, index, resumeReady, step, userDraftKey, userId])

  useEffect(() => {
    if (!draftReady || !userId) return
    let active = true
    void getProfile().then((profile) => {
      if (!active || !profile?.name || !profile?.city || profile?.budgetMin == null || !profile?.moveInDate || !profile?.mode) return
      const lifestyle = profile.lifestyle ?? {}
      // why: a finished profile (basics + lifestyle saved) should never land back in onboarding after a refresh.
      if (lifestyle.cleanliness) { if (userDraftKey) localStorage.removeItem(userDraftKey); localStorage.removeItem(draftKey); router.replace('/discover'); return }
      if (hasLocalDraft) return
      const photos = Array.isArray(profile.photos) ? profile.photos.filter((photo: unknown): photo is string => typeof photo === 'string') : []
      const remoteData: OnboardingData = {
        ...initialData,
        mode: profile.mode === 'HAS_FLAT' ? 'have-flat' : profile.mode === 'NEEDS_FLAT' ? 'need-flat' : '',
        name: profile.name ?? '', gender: canonicalGender(profile.gender), dob: typeof profile.dob === 'string' ? profile.dob.slice(0, 10) : '',
        city: profile.city ?? '', occupation: profile.occupation ?? '', minBudget: profile.budgetMin ?? initialData.minBudget,
        maxBudget: profile.budgetMax ?? initialData.maxBudget, moveInDate: typeof profile.moveInDate === 'string' ? profile.moveInDate.slice(0, 10) : '',
        sleepTime: lifestyle.sleepTime == null ? initialData.sleepTime : Math.min(28, (Math.round(lifestyle.sleepTime / 60) % 24) < 18 ? (Math.round(lifestyle.sleepTime / 60) % 24) + 24 : Math.round(lifestyle.sleepTime / 60)),
        wakeTime: lifestyle.wakeTime == null ? initialData.wakeTime : Math.round(lifestyle.wakeTime / 60) % 24,
        cleanliness: lifestyle.cleanliness ?? 0,
        habits: { smoking: Boolean(lifestyle.smoking), drinking: Boolean(lifestyle.drinking), pets: Boolean(lifestyle.pets), diet: Boolean(lifestyle.diet && lifestyle.diet !== 'ANY'), cooking: Boolean(lifestyle.cooking === true || lifestyle.cooking === 'OFTEN'), guests: (lifestyle.guestsLevel ?? 2) >= 4, noise: (lifestyle.noiseLevel ?? 2) >= 4 },
        dealBreakers: Array.isArray(profile.dealBreakers) ? profile.dealBreakers.map((item: { key: string }) => item.key) : [],
        photos: [], uploadedPhotos: photos, bio: profile.bio ?? '',
      }
      setData(remoteData)
      setIndex(photos.length ? steps.indexOf('bio') : lifestyle.cleanliness ? steps.indexOf('photos') : steps.indexOf('sleep'))
    }).catch(() => {}).finally(() => { if (active) setResumeReady(true) })
    return () => { active = false }
  }, [draftReady, hasLocalDraft, userId])

  useEffect(() => {
    if (!resumeReady || !userId) return
    const profileReady = data.mode && data.name.trim().length >= 2 && data.gender && data.dob && data.city && data.occupation.trim().length >= 2 && data.moveInDate && data.maxBudget >= data.minBudget
    if (!profileReady) return
    const snapshot = { ...data }
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
        setSaveStatus('saving')
        try {
          await saveProfile(profilePayload(snapshot))
          if (snapshot.cleanliness > 0 && index >= steps.indexOf('cleanliness')) await saveLifestyle(lifestylePayload(snapshot))
          if (snapshot.dealBreakers.length && index >= steps.indexOf('dealBreakers')) await saveDealBreakers(snapshot.dealBreakers)
          setSaveStatus('saved')
        } catch (cause) {
          setSaveStatus('error')
          setErrors((current) => ({ ...current, _save: cause instanceof Error ? cause.message : 'Progress could not be saved.' }))
        }
      })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [data, index, resumeReady, userId])

  const update = (patch: Partial<OnboardingData>) => { setData((current) => ({ ...current, ...patch })); setErrors({}) }
  const validate = () => {
    const result = onboardingSchemas[step].safeParse(data)
    if (result.success) { setErrors({}); return true }
    const next: Record<string, string> = {}
    result.error.issues.forEach((issue) => { next[String(issue.path[0] ?? step)] = issue.message })
    setErrors(next)
    return false
  }
  const next = async () => {
    if (!validate() || saving || uploadingPhotos || step === 'done') return
    setSaving(true)
    setErrors({})
    try {
      if (step === 'budget' || step === 'bio') await saveProfile(profilePayload(data))
      if (step === 'cleanliness' || step === 'habits') await saveLifestyle(lifestylePayload(data))
      if (step === 'dealBreakers') await saveDealBreakers(data.dealBreakers)
      setSaveStatus('saved')
      if (step === 'bio') localStorage.removeItem(draftKey)
      playStepSound()
      setDirection(1)
      setIndex((current) => current + 1)
      if (step === 'bio') window.setTimeout(() => router.push('/discover'), 1600)
    } catch (cause) {
      setSaveStatus('error')
      setErrors({ _save: cause instanceof Error ? cause.message : 'Progress could not be saved. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const uploadProfilePhotos = async (files: File[]) => {
    const remaining = Math.max(0, 3 - data.uploadedPhotos.length)
    const accepted = files.filter((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024).slice(0, remaining)
    if (!accepted.length) { setErrors({ photos: 'Choose JPG, PNG, or WEBP images under 5 MB each (up to three).'}); return }
    setUploadingPhotos(true)
    setErrors({})
    try {
      let uploaded = [...data.uploadedPhotos]
      for (const file of accepted) {
        const result = await uploadPhoto(file, 'profile')
        uploaded = [...uploaded, result.publicUrl]
        const snapshot = { ...data, uploadedPhotos: uploaded }
        setData((current) => ({ ...current, uploadedPhotos: uploaded }))
        await saveProfile(profilePayload(snapshot, uploaded))
      }
      setSaveStatus('saved')
    } catch (cause) {
      setSaveStatus('error')
      setErrors({ photos: cause instanceof Error ? cause.message : 'Photo upload failed. Please try again.' })
    } finally {
      setUploadingPhotos(false)
    }
  }

  const removeProfilePhoto = async (url: string) => {
    const photos = data.uploadedPhotos.filter((photo) => photo !== url)
    update({ uploadedPhotos: photos })
    try {
      await saveProfile(profilePayload(data, photos))
      setSaveStatus('saved')
    } catch (cause) {
      setErrors({ photos: cause instanceof Error ? cause.message : 'Could not update your photos.' })
    }
  }

  const skipPhotos = () => { if (uploadingPhotos) return; setErrors({}); setDirection(1); setIndex((current) => current + 1) }
  const back = () => { if (index === 0 || saving || uploadingPhotos) return; playStepSound(); setDirection(-1); setIndex((current) => current - 1) }

  return <main className="min-h-screen bg-[#f4efe6] text-[#111]">
    <header className="sticky top-0 z-30 border-b-2 border-black bg-[#f4efe6]/95 px-4 py-4 backdrop-blur md:px-8">
      <div className="mx-auto flex max-w-5xl items-center gap-4"><button type="button" aria-label="Go back" onClick={back} disabled={index === 0} className="grid h-11 w-11 place-items-center rounded-full border-2 border-black bg-white disabled:opacity-30"><ChevronLeft size={20} /></button><div className="flex-1"><div className="mb-2 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-[0.16em]"><span>Build your flatmate profile</span><span className="font-mono">{index + 1}/{steps.length}</span><span className="sr-only" role="status" aria-live="polite">{saveStatus === 'saving' ? 'Saving progress' : saveStatus === 'saved' ? 'Progress saved' : saveStatus === 'error' ? 'Progress could not be saved' : ''}</span></div><div className="h-3 overflow-hidden rounded-full border-2 border-black bg-white"><motion.div className="h-full bg-[#ff4d2e]" animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 100, damping: 18 }} /></div></div></div>
    </header>
    <div className="mx-auto flex min-h-[calc(100vh-91px)] max-w-5xl items-center px-4 py-10 md:px-8">
      <AnimatePresence mode="wait" custom={direction}><motion.section key={step} custom={direction} initial={{ opacity: 0, x: direction * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: direction * -40 }} transition={{ duration: .28 }} className="w-full">
        <div className="mx-auto max-w-3xl">{step === 'mode' && <Screen title="First, what brings you here?" eyebrow="Let’s set the scene"><div className="grid gap-4 md:grid-cols-2"><BigChoice selected={data.mode === 'have-flat'} onClick={() => update({ mode: 'have-flat' })} title="I have a flat" body="I need a flatmate to join my place." /><BigChoice selected={data.mode === 'need-flat'} onClick={() => update({ mode: 'need-flat' })} title="I need a flat" body="I need a flat and a flatmate." /></div><FieldError message={errors.mode} /></Screen>}
        {step === 'basics' && <Screen title="The basics, please." eyebrow="A little context helps"><div className="grid gap-6 md:grid-cols-2 [&_.field]:flex [&_.field]:flex-col [&_.field]:gap-1.5 [&_.field]:text-xs [&_.field]:font-bold [&_.field]:uppercase [&_.field]:tracking-[0.14em] [&_input]:w-full [&_input]:border-0 [&_input]:border-b-2 [&_input]:border-black/25 [&_input]:bg-transparent [&_input]:px-0 [&_input]:py-2 [&_input]:text-base [&_input]:font-medium [&_input]:normal-case [&_input]:tracking-normal [&_input]:text-[#111] [&_input]:outline-none [&_input]:transition-[border-color,box-shadow] [&_input]:duration-300 [&_input]:ease-out [&_input]:placeholder:font-normal [&_input]:placeholder:text-black/40 [&_input:focus]:border-black/60 [&_input:focus]:shadow-[0_1px_0_0_rgba(17,17,17,0.6)] [&_select]:w-full [&_select]:border-0 [&_select]:border-b-2 [&_select]:border-black/25 [&_select]:bg-transparent [&_select]:px-0 [&_select]:py-2 [&_select]:text-base [&_select]:font-medium [&_select]:normal-case [&_select]:tracking-normal [&_select]:text-[#111] [&_select]:outline-none [&_select]:transition-[border-color,box-shadow] [&_select]:duration-300 [&_select]:ease-out [&_select:focus]:border-black/60 [&_select:focus]:shadow-[0_1px_0_0_rgba(17,17,17,0.6)]"><label className="field">Name<input value={data.name} onChange={(e) => update({ name: e.target.value })} placeholder="What should we call you?" /> <FieldError message={errors.name} /></label><label className="field">Gender<select value={data.gender} onChange={(e) => update({ gender: e.target.value })}><option value="">Select one</option><option value="female">Woman</option><option value="male">Man</option><option value="non-binary">Non-binary</option><option value="prefer not to say">Prefer not to say</option></select><FieldError message={errors.gender} /></label><label className="field">Date of birth<input type="date" max={dateYearsAgo(18)} value={data.dob} onChange={(e) => update({ dob: e.target.value })} /><FieldError message={errors.dob} /></label><label className="field">City<select value={data.city} onChange={(e) => update({ city: e.target.value })}><option value="">Choose your city</option>{cities.map((city) => <option key={city}>{city}</option>)}</select><FieldError message={errors.city} /></label><label className="field md:col-span-2">Occupation<input value={data.occupation} onChange={(e) => update({ occupation: e.target.value })} placeholder="Designer, founder, student..." /><FieldError message={errors.occupation} /></label></div></Screen>}
        {step === 'budget' && <Screen title="What feels comfortable?" eyebrow="Monthly rent, in INR"><div className="rounded-3xl border-2 border-black bg-white p-5 md:p-8"><div className="mb-8 flex items-end justify-between"><div><p className="text-sm font-bold uppercase tracking-widest">Budget range</p><p className="font-display text-4xl font-black">₹{data.minBudget.toLocaleString('en-IN')} to ₹{data.maxBudget.toLocaleString('en-IN')}</p></div><span className="rounded-full bg-[#c8ff3d] px-3 py-1 text-xs font-bold">per month</span></div><div className="grid gap-5 md:grid-cols-2"><label className="field">Minimum<input type="range" min="5000" max="80000" step="1000" value={data.minBudget} onChange={(e) => update({ minBudget: Math.min(Number(e.target.value), data.maxBudget) })} /><span className="font-mono text-sm">₹{data.minBudget.toLocaleString('en-IN')}</span></label><label className="field">Maximum<input type="range" min="10000" max="100000" step="1000" value={data.maxBudget} onChange={(e) => update({ maxBudget: Math.max(Number(e.target.value), data.minBudget) })} /><span className="font-mono text-sm">₹{data.maxBudget.toLocaleString('en-IN')}</span></label></div></div><label className="field mt-6">Move-in date<input type="date" min={todayInputDate()} value={data.moveInDate} onChange={(e) => update({ moveInDate: e.target.value })} className="mt-2 w-full rounded-xl border-2 border-black/20 bg-white px-3 py-3 font-sans text-base shadow-sm transition-all hover:border-black/50 focus:border-black/60 focus:outline-none focus:ring-0" /><FieldError message={errors.moveInDate} /></label></Screen>}
        {step === 'sleep' && <Screen title="What does your day look like?" eyebrow="The little rhythms matter"><div className="grid gap-4 md:grid-cols-2"><label className="group rounded-3xl border-2 border-[#111] bg-[#17233a] p-6 text-white shadow-[5px_5px_0_#111]"><span className="flex items-center justify-between"><span className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-white/65">Lights out</span><span className="grid size-11 place-items-center rounded-full bg-white/10"><Moon aria-hidden="true" /></span></span><span className="mt-5 block font-display text-5xl font-black">{formatTime(data.sleepTime)}</span><input aria-label="Usual sleep time" className="mt-5 w-full accent-[#c8ff3d]" type="range" min="18" max="28" value={data.sleepTime} onChange={(e) => update({ sleepTime: Number(e.target.value) })} /><span className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-white/55"><span>6 PM</span><span>4 AM</span></span></label><label className="group rounded-3xl border-2 border-[#111] bg-[#bfe3ff] p-6 text-[#111] shadow-[5px_5px_0_#111]"><span className="flex items-center justify-between"><span className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#111]/60">Up and about</span><span className="grid size-11 place-items-center rounded-full bg-[#c8ff3d]"><Sun aria-hidden="true" /></span></span><span className="mt-5 block font-display text-5xl font-black">{formatTime(data.wakeTime)}</span><input aria-label="Usual wake time" className="mt-5 w-full accent-[#ff4d2e]" type="range" min="5" max="12" value={data.wakeTime} onChange={(e) => update({ wakeTime: Number(e.target.value) })} /><span className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-[#111]/55"><span>5 AM</span><span>Noon</span></span></label></div><p className="mt-5 border-l-4 border-[#ff4d2e] pl-4 text-sm leading-relaxed text-[#111]/70">Early bird or night owl, both are good. We use your usual hours to find someone whose routine feels right beside yours.</p></Screen>}
        {step === 'cleanliness' && <Screen title="How tidy are we talking?" eyebrow="Pick your broom level"><div className="flex flex-wrap justify-center gap-3 rounded-3xl border-2 border-black bg-[#c8ff3d] p-8">{[1, 2, 3, 4, 5].map((level) => <button type="button" key={level} aria-label={`${level} out of 5`} onClick={() => update({ cleanliness: level })} className={`grid h-16 w-16 place-items-center rounded-2xl border-2 border-black ${data.cleanliness >= level ? 'bg-[#ff4d2e] text-white' : 'bg-[#f4efe6]'}`}><BrushCleaning size={28} /></button>)}</div><FieldError message={errors.cleanliness} /></Screen>}
        {step === 'habits' && <Screen title="Your flatmate non-negotiables?" eyebrow="Tap to toggle"><div className="flex flex-wrap gap-3">{habits.map((habit, index) => <Sticker key={habit} tone={index % 2 ? 'sky' : 'lime'} selected={data.habits[habit] === true} onClick={() => update({ habits: { ...data.habits, [habit]: !data.habits[habit] } })}>{habitLabels[habit]}</Sticker>)}</div><FieldError message={errors.habits} /></Screen>}
        {step === 'dealBreakers' && <Screen title="What is a hard no?" eyebrow="These people will never show up"><div className="flex flex-wrap gap-3">{habits.map((habit) => <Sticker key={habit} selected={data.dealBreakers.includes(habit)} onClick={() => update({ dealBreakers: data.dealBreakers.includes(habit) ? data.dealBreakers.filter((item) => item !== habit) : [...data.dealBreakers, habit] })}>{data.dealBreakers.includes(habit) ? 'Never ' : ''}{habitLabels[habit]}</Sticker>)}</div><FieldError message={errors.dealBreakers} /></Screen>}
        {step === 'photos' && <PhotoStep data={data} onUpload={uploadProfilePhotos} onRemove={removeProfilePhoto} onSkip={next} uploading={uploadingPhotos} error={errors.photos} />}
        {step === 'bio' && <Screen title="Give your future flatmate the gist." eyebrow="Keep it real"><label className="field"><textarea value={data.bio} maxLength={300} onChange={(e) => update({ bio: e.target.value })} placeholder="What makes living with you a good idea?" rows={7} /><div className="mt-2 flex justify-between text-sm"><FieldError message={errors.bio} /><span className="font-mono">{data.bio.length}/300</span></div></label></Screen>}
        {step === 'done' && <div className="text-center"><div className="mx-auto mb-8 grid h-24 w-24 place-items-center rounded-full border-2 border-black bg-[#c8ff3d]"><PartyPopper size={42} /></div><h1 className="font-display text-5xl font-black md:text-7xl">Profile ready.</h1><p className="mx-auto mt-4 max-w-md text-lg">We’re finding the people who will make home feel like home.</p>{saving && <p className="mt-5 font-mono text-sm">Saving your profile...</p>}</div>}</div>
      </motion.section></AnimatePresence>
    </div>
    {step !== 'done' && <div className="sticky bottom-0 border-t-2 border-black bg-[#f4efe6]/95 px-4 py-4 backdrop-blur md:px-8"><div className="mx-auto flex max-w-3xl justify-end"><div className="flex items-center gap-4"><p className="text-xs font-medium text-[#111]/65" aria-live="polite">{errors._save ?? (saveStatus === 'saving' || saving ? 'Saving your progress…' : saveStatus === 'saved' ? 'Saved as you go' : '')}</p>{step === 'photos' && !data.uploadedPhotos.length && <button type="button" onClick={skipPhotos} disabled={uploadingPhotos} className="min-h-12 rounded-full px-4 py-3 text-sm font-bold underline underline-offset-4 disabled:opacity-60">Skip for now</button>}<button type="button" onClick={next} disabled={saving || uploadingPhotos} className="flex min-h-12 items-center gap-2 rounded-full border-2 border-black bg-[#ff4d2e] px-6 py-3 font-bold text-white shadow-[4px_4px_0_#111] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff4d2e] disabled:cursor-not-allowed disabled:opacity-60">{saving || uploadingPhotos ? 'Saving…' : index === steps.length - 2 ? 'Finish profile' : 'Next'} <ChevronRight size={18} /></button></div></div></div>}
  </main>
}

function Screen({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) { return <div><p className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#ff4d2e]">{eyebrow}</p><h1 className="mb-8 max-w-3xl font-display text-5xl font-black leading-[.95] md:text-7xl">{title}</h1>{children}</div> }
function BigChoice({ title, body, selected, onClick }: { title: string; body: string; selected: boolean; onClick: () => void }) { return <button type="button" onClick={onClick} className={`rounded-3xl border-2 border-black p-6 text-left shadow-[5px_5px_0_#111] transition hover:-translate-y-1 ${selected ? 'bg-[#ff4d2e] text-white' : 'bg-white'}`}><div className="mb-8 flex justify-end">{selected && <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c8ff3d] text-black"><Check size={18} /></span>}</div><p className="font-display text-3xl font-black">{title}</p><p className="mt-2 max-w-xs opacity-80">{body}</p></button> }
function formatTime(hour: number) { const normalized = hour % 24; const suffix = normalized >= 12 ? 'PM' : 'AM'; const shown = normalized % 12 || 12; return `${shown}:00 ${suffix}` }
// why: older drafts/profiles stored "Man"/"Woman"; the select now uses the backend's canonical values.
function canonicalGender(g?: string | null) { const v = (g ?? '').toLowerCase(); return v === 'man' ? 'male' : v === 'woman' ? 'female' : v === 'unspecified' ? '' : v }
function todayInputDate() { const date = new Date(); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10) }
function dateYearsAgo(years: number) { const date = new Date(); date.setFullYear(date.getFullYear() - years); date.setMinutes(date.getMinutes() - date.getTimezoneOffset()); return date.toISOString().slice(0, 10) }

function PhotoStep({ data, onUpload, onRemove, onSkip, uploading, error }: { data: OnboardingData; onUpload: (files: File[]) => Promise<void>; onRemove: (url: string) => Promise<void>; onSkip: () => void; uploading: boolean; error?: string }) {
  const [dragging, setDragging] = useState(false)
  const handleFiles = (files: FileList | null) => { if (files?.length) void onUpload(Array.from(files)) }
  return <Screen title="Show us your corners." eyebrow="Up to three photos">
    <label htmlFor="profile-photo-upload" onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); void onUpload(Array.from(event.dataTransfer.files)) }} aria-disabled={uploading} className={`block cursor-pointer rounded-3xl border-2 border-dashed border-black p-8 text-center transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#111] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#ff4d2e] ${dragging ? 'bg-[#c8ff3d]' : 'bg-white'} ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
      <input id="profile-photo-upload" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || data.uploadedPhotos.length >= 3} onChange={(event) => { handleFiles(event.target.files); event.target.value = '' }} />
      <CloudUpload className="mx-auto mb-3" size={38} aria-hidden="true" />
      <p className="font-display text-2xl font-black">{uploading ? 'Saving your photos…' : 'Drop photos here'}</p>
      <p className="mt-2 text-sm">JPG, PNG or WEBP · 5 MB max each · saved securely as you add them</p>
    </label>
    <button type="button" onClick={onSkip} disabled={uploading} className="mt-4 rounded-full border border-black/20 px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-black/65 transition hover:border-black hover:text-black disabled:opacity-50">Skip photos and continue <ChevronRight size={14} className="ml-1 inline" aria-hidden="true" /></button>
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{data.uploadedPhotos.map((url, index) => <div key={url} className="group relative aspect-square overflow-hidden rounded-2xl border-2 border-black bg-white shadow-[3px_3px_0_#111]"><img src={url} alt={`Profile photo ${index + 1}`} className="size-full object-cover transition duration-300 group-hover:scale-105" /><button type="button" aria-label={`Remove profile photo ${index + 1}`} disabled={uploading} onClick={() => void onRemove(url)} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full border-2 border-black bg-[#ff4d2e] text-white transition hover:scale-105 disabled:opacity-50"><X size={16} /></button></div>)}</div>
    <FieldError message={error} />
  </Screen>
}
