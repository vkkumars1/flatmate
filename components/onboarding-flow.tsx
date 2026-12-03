'use client'
/**
 * Onboarding screen. New users build their flatmate profile in ten steps: mode, basics,
 * budget, sleep, cleanliness, habits, deal-breakers, photos, bio, and a done screen.
 * Progress is kept as a local draft and also autosaved to the backend, so a refresh never loses work.
 * Users who already finished their profile are sent straight to /discover.
 */

import { CITIES } from '@/lib/cities'
import { Spinner } from '@/components/ui/foundation'
import { useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion'
import {
  BrushCleaning,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Moon,
  PartyPopper,
  Sun,
  X,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { getProfile, saveDealBreakers, saveLifestyle, saveProfile, uploadPhoto } from '@/lib/mock-api'
import { useAuthStore } from '@/store/auth'
import { onboardingSchemas, type OnboardingData, type OnboardingStep } from '@/lib/schemas'
import { playStepSound } from '@/lib/sounds'
import { haptic, rise, spring, stagger, stepSlide, tap } from '@/lib/motion'
import { Burst } from '@/components/ui/motion-kit'

// Calm versions of the motion for people who ask their device for less movement: only fades.
const fadeStep: Variants = { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } }
const fadeItem: Variants = { hidden: { opacity: 0 }, show: { opacity: 1 } }
// Press and lift feedback shared by every choice card and chip.
const choiceMotion = { ...tap, whileHover: { y: -3 } }

// The order of the onboarding screens. 'done' is the final screen after the bio.
const steps: OnboardingStep[] = [
  'mode',
  'basics',
  'budget',
  'sleep',
  'cleanliness',
  'habits',
  'dealBreakers',
  'photos',
  'bio',
  'done',
]
// Cities we support right now.
const cities = CITIES
// Lifestyle habits the user can toggle. The same list is reused for deal-breakers.
const habits = ['smoking', 'drinking', 'pets', 'diet', 'cooking', 'guests', 'noise'] as const
// Friendly label for each habit key.
const habitLabels: Record<(typeof habits)[number], string> = {
  smoking: 'Smoking',
  drinking: 'Drinking',
  pets: 'Pets',
  diet: 'Diet',
  cooking: 'Cooking',
  guests: 'Guests',
  noise: 'Noise',
}
// Empty form state for a brand new profile.
const initialData: OnboardingData = {
  mode: '',
  name: '',
  gender: '',
  dob: '',
  city: '',
  occupation: '',
  minBudget: 10000,
  maxBudget: 30000,
  moveInDate: '',
  sleepTime: 23,
  wakeTime: 7,
  cleanliness: 0,
  habits: {},
  dealBreakers: [],
  photos: [],
  uploadedPhotos: [],
  bio: '',
}
// localStorage key for the draft. The user id is added to it,
// so two accounts on the same browser never share a draft.
const draftKey = 'flatfit:onboarding-draft'

/**
 * Turns the form data into the shape the profile API expects.
 * Photos can be passed in on their own, so we can save a fresh list right after an upload.
 */
function profilePayload(data: OnboardingData, photos = data.uploadedPhotos) {
  return {
    name: data.name.trim(),
    gender: data.gender,
    dob: data.dob,
    city: data.city,
    bio: data.bio,
    budgetMin: data.minBudget,
    budgetMax: data.maxBudget,
    moveInDate: data.moveInDate,
    occupation: data.occupation.trim(),
    mode: data.mode === 'have-flat' ? 'HAS_FLAT' : 'NEEDS_FLAT',
    photos,
  }
}

/**
 * Turns the form data into the shape the lifestyle API expects.
 * Times are sent as minutes after midnight. A sleep time like 25 (1 AM) wraps back into the 0 to 1439 range.
 */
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

/**
 * Small red error text under a field. Shows nothing when there is no message.
 */
function FieldError({ message }: { message?: string }) {
  const reduce = useReducedMotion()
  if (!message) return null
  // A new message gives a new key, so the text gives a short "no" shake each time an error appears.
  return (
    <motion.p
      key={message}
      className="mt-2 text-sm font-medium text-[#d92d20]"
      initial={{ opacity: 0 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, x: [0, -8, 7, -5, 3, 0] }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      {message}
    </motion.p>
  )
}

/**
 * Gives a choice a bouncy pop and a tiny buzz the moment it becomes selected.
 * It skips the first render, so choices that were already picked do not pop on load.
 */
function useSelectPop(selected: boolean) {
  const controls = useAnimationControls()
  const reduce = useReducedMotion()
  const wasSelected = useRef(selected)
  // Watch for the switch from "not selected" to "selected".
  useEffect(() => {
    if (selected && !wasSelected.current) {
      haptic(8)
      if (!reduce) {
        controls.set({ scale: 0.9 })
        void controls.start({ scale: 1, transition: spring.bouncy })
      }
    }
    wasSelected.current = selected
  }, [selected, reduce, controls])
  return controls
}

/**
 * A check mark that draws itself in, stroke by stroke.
 */
function DrawCheck({ size = 18 }: { size?: number }) {
  const reduce = useReducedMotion()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={{ pathLength: reduce ? 1 : 0, opacity: reduce ? 0 : 1 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut', delay: 0.08 }}
      />
    </svg>
  )
}

/**
 * Small lime badge with a drawn check. It pops in on the corner of a selected chip or button.
 */
function CornerCheck({ show }: { show: boolean }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span
          className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border-2 border-black bg-[#c8ff3d] text-black"
          initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { scale: 0, transition: { duration: 0.12 } }}
          transition={spring.bouncy}
        >
          <DrawCheck size={13} />
        </motion.span>
      )}
    </AnimatePresence>
  )
}

/**
 * Pill-shaped toggle button used for habits and deal-breakers.
 */
function Sticker({
  children,
  selected,
  onClick,
  tone = 'paper',
}: {
  children: React.ReactNode
  selected?: boolean
  onClick?: () => void
  tone?: 'paper' | 'lime' | 'sky'
}) {
  const reduce = useReducedMotion()
  const controls = useSelectPop(Boolean(selected))
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={Boolean(selected)}
      animate={controls}
      {...(reduce ? {} : choiceMotion)}
      className={`relative rounded-full border-2 border-black px-4 py-3 text-left text-sm font-bold shadow-[3px_3px_0_#111] transition-colors ${selected ? 'bg-[#ff4d2e] text-white' : tone === 'lime' ? 'bg-[#c8ff3d]' : tone === 'sky' ? 'bg-[#bfe3ff]' : 'bg-[#f4efe6]'}`}
    >
      {children}
      <CornerCheck show={Boolean(selected)} />
    </motion.button>
  )
}

/**
 * One broom button on the cleanliness step. The level the user picked pops and gets a check.
 */
function BroomButton({ level, value, onPick }: { level: number; value: number; onPick: () => void }) {
  const reduce = useReducedMotion()
  const controls = useSelectPop(value === level)
  return (
    <motion.button
      type="button"
      aria-label={`${level} out of 5`}
      aria-pressed={value === level}
      onClick={onPick}
      animate={controls}
      {...(reduce ? {} : choiceMotion)}
      className={`relative grid h-16 w-16 place-items-center rounded-2xl border-2 border-black transition-colors ${value >= level ? 'bg-[#ff4d2e] text-white' : 'bg-[#f4efe6]'}`}
    >
      <BrushCleaning size={28} />
      <CornerCheck show={value === level} />
    </motion.button>
  )
}

/**
 * The big number on the budget step. It rolls smoothly to the new value as a slider moves.
 */
function RollingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const smooth = useSpring(value, { stiffness: spring.soft.stiffness, damping: 30 })
  const text = useTransform(smooth, (current) => Math.round(current).toLocaleString('en-IN'))
  // Send each new value to the spring. With reduced motion it jumps straight there.
  useEffect(() => {
    if (reduce) smooth.jump(value)
    else smooth.set(value)
  }, [value, reduce, smooth])
  return <motion.span>{text}</motion.span>
}

/**
 * Big clock text on the sleep step. When the time changes, the old one flips away and the new one flips in.
 */
function FlipText({ text }: { text: string }) {
  const reduce = useReducedMotion()
  return (
    <span className="relative mt-5 block overflow-hidden py-1 font-display text-5xl font-black leading-none [perspective:400px]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          className="block"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: '-70%', rotateX: 80 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: '70%', rotateX: -80 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * The done screen. Confetti bursts twice, the phone buzzes, and the title bounces in.
 */
function DoneStep({ saving }: { saving: boolean }) {
  const reduce = useReducedMotion()
  const [secondBurst, setSecondBurst] = useState(false)
  // Buzz once and fire a second, wider burst a moment after the first.
  useEffect(() => {
    haptic([15, 50, 25])
    const timer = window.setTimeout(() => setSecondBurst(true), 380)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="text-center">
      <div className="relative mx-auto mb-8 grid h-24 w-24 place-items-center">
        <Burst burstKey="done" count={28} />
        {secondBurst && <Burst burstKey="done-again" count={18} spread={210} shapes="hearts" />}
        <motion.div
          className="grid h-24 w-24 place-items-center rounded-full border-2 border-black bg-[#c8ff3d] shadow-[4px_4px_0_#111]"
          initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -30 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={reduce ? { duration: 0.3 } : spring.bouncy}
        >
          <PartyPopper size={42} />
        </motion.div>
      </div>
      <motion.h1
        className="font-display text-5xl font-black md:text-7xl"
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={reduce ? { duration: 0.3 } : { ...spring.bouncy, delay: 0.12 }}
      >
        Profile ready.
      </motion.h1>
      <motion.p
        className="mx-auto mt-4 max-w-md text-lg"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduce ? { duration: 0.3, delay: 0.1 } : { ...spring.soft, delay: 0.3 }}
      >
        We’re finding the people who will make home feel like home.
      </motion.p>
      {saving && <p className="mt-5 font-mono text-sm">Saving your profile...</p>}
    </div>
  )
}

/**
 * The main onboarding screen. It holds all form state, moves between steps,
 * and saves progress to the backend as the user goes.
 */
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
  const reduce = useReducedMotion()
  // Saves run one after another through this promise chain,
  // so an older save can never finish after a newer one.
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const step = steps[index]
  // Width of the progress bar in percent. The last step always shows 100.
  const progress = index === steps.length - 1 ? 100 : Math.round((index / (steps.length - 1)) * 100)

  // Load the local draft once we know the user. An old draft saved without a user id
  // is moved over to the per-user key. A draft that fails to parse is thrown away.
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
          setData({
            ...initialData,
            ...draft.data,
            gender: canonicalGender(draft.data.gender),
            photos: [],
            uploadedPhotos: draft.data.uploadedPhotos ?? [],
          })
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

  // Keep the draft in localStorage up to date on every change. Picked photo files are left out
  // because they can't be stored as JSON. On the done step the draft is deleted.
  useEffect(() => {
    if (!resumeReady || !userId || !userDraftKey) return
    if (step === 'done') {
      localStorage.removeItem(userDraftKey)
      return
    }
    localStorage.setItem(userDraftKey, JSON.stringify({ index, data: { ...data, photos: [] } }))
  }, [data, index, resumeReady, step, userDraftKey, userId])

  // After the draft check, load the saved profile from the server.
  // A complete profile goes straight to /discover. If there is no local draft,
  // we fill the form from the server and jump to the first step that still needs input.
  useEffect(() => {
    if (!draftReady || !userId) return
    let active = true
    void getProfile()
      .then((profile) => {
        if (
          !active ||
          !profile?.name ||
          !profile?.city ||
          profile?.budgetMin == null ||
          !profile?.moveInDate ||
          !profile?.mode
        )
          return
        const lifestyle = profile.lifestyle ?? {}
        // A finished profile (basics and lifestyle saved) should never land back in onboarding after a refresh.
        if (lifestyle.cleanliness) {
          if (userDraftKey) localStorage.removeItem(userDraftKey)
          localStorage.removeItem(draftKey)
          router.replace('/discover')
          return
        }
        if (hasLocalDraft) return
        const photos = Array.isArray(profile.photos)
          ? profile.photos.filter((photo: unknown): photo is string => typeof photo === 'string')
          : []
        // Turn the server profile back into form values. Sleep time is stored in minutes,
        // so hours before 6 PM count as the next day (1 AM becomes 25) to fit the slider range.
        const remoteData: OnboardingData = {
          ...initialData,
          mode: profile.mode === 'HAS_FLAT' ? 'have-flat' : profile.mode === 'NEEDS_FLAT' ? 'need-flat' : '',
          name: profile.name ?? '',
          gender: canonicalGender(profile.gender),
          dob: typeof profile.dob === 'string' ? profile.dob.slice(0, 10) : '',
          city: profile.city ?? '',
          occupation: profile.occupation ?? '',
          minBudget: profile.budgetMin ?? initialData.minBudget,
          maxBudget: profile.budgetMax ?? initialData.maxBudget,
          moveInDate: typeof profile.moveInDate === 'string' ? profile.moveInDate.slice(0, 10) : '',
          sleepTime:
            lifestyle.sleepTime == null
              ? initialData.sleepTime
              : Math.min(
                  28,
                  Math.round(lifestyle.sleepTime / 60) % 24 < 18
                    ? (Math.round(lifestyle.sleepTime / 60) % 24) + 24
                    : Math.round(lifestyle.sleepTime / 60),
                ),
          wakeTime:
            lifestyle.wakeTime == null ? initialData.wakeTime : Math.round(lifestyle.wakeTime / 60) % 24,
          cleanliness: lifestyle.cleanliness ?? 0,
          habits: {
            smoking: Boolean(lifestyle.smoking),
            drinking: Boolean(lifestyle.drinking),
            pets: Boolean(lifestyle.pets),
            diet: Boolean(lifestyle.diet && lifestyle.diet !== 'ANY'),
            cooking: Boolean(lifestyle.cooking === true || lifestyle.cooking === 'OFTEN'),
            guests: (lifestyle.guestsLevel ?? 2) >= 4,
            noise: (lifestyle.noiseLevel ?? 2) >= 4,
          },
          dealBreakers: Array.isArray(profile.dealBreakers)
            ? profile.dealBreakers.map((item: { key: string }) => item.key)
            : [],
          photos: [],
          uploadedPhotos: photos,
          bio: profile.bio ?? '',
        }
        setData(remoteData)
        // Resume on the first step that is not done yet.
        setIndex(
          photos.length
            ? steps.indexOf('bio')
            : lifestyle.cleanliness
              ? steps.indexOf('photos')
              : steps.indexOf('sleep'),
        )
      })
      .catch(() => {})
      .finally(() => {
        if (active) setResumeReady(true)
      })
    return () => {
      active = false
    }
  }, [draftReady, hasLocalDraft, userId])

  // Autosave. Once the basics are valid, wait 700 ms after the last change and then save.
  // Lifestyle and deal-breakers are only sent once the user has reached those steps.
  useEffect(() => {
    if (!resumeReady || !userId) return
    const profileReady =
      data.mode &&
      data.name.trim().length >= 2 &&
      data.gender &&
      data.dob &&
      data.city &&
      data.occupation.trim().length >= 2 &&
      data.moveInDate &&
      data.maxBudget >= data.minBudget
    if (!profileReady) return
    const snapshot = { ...data }
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current
        .catch(() => {})
        .then(async () => {
          setSaveStatus('saving')
          try {
            await saveProfile(profilePayload(snapshot))
            if (snapshot.cleanliness > 0 && index >= steps.indexOf('cleanliness'))
              await saveLifestyle(lifestylePayload(snapshot))
            if (snapshot.dealBreakers.length && index >= steps.indexOf('dealBreakers'))
              await saveDealBreakers(snapshot.dealBreakers)
            setSaveStatus('saved')
          } catch (cause) {
            setSaveStatus('error')
            setErrors((current) => ({
              ...current,
              _save: cause instanceof Error ? cause.message : 'Progress could not be saved.',
            }))
          }
        })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [data, index, resumeReady, userId])

  // Merge a change into the form and clear old errors.
  const update = (patch: Partial<OnboardingData>) => {
    setData((current) => ({ ...current, ...patch }))
    setErrors({})
  }
  // Check the current step with its schema and keep one message per field.
  const validate = () => {
    const result = onboardingSchemas[step].safeParse(data)
    if (result.success) {
      setErrors({})
      return true
    }
    const next: Record<string, string> = {}
    result.error.issues.forEach((issue) => {
      next[String(issue.path[0] ?? step)] = issue.message
    })
    setErrors(next)
    return false
  }
  // Next button. Validates the step, saves what this step changed, then moves forward.
  // After the bio step we show the done screen and go to /discover a moment later.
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
      setErrors({
        _save: cause instanceof Error ? cause.message : 'Progress could not be saved. Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  // Upload up to three photos (JPG, PNG or WEBP, 5 MB max each). Each photo is saved
  // to the profile right after it uploads, so nothing is lost if the user leaves halfway.
  const uploadProfilePhotos = async (files: File[]) => {
    const remaining = Math.max(0, 3 - data.uploadedPhotos.length)
    const accepted = files
      .filter(
        (file) =>
          ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024,
      )
      .slice(0, remaining)
    if (!accepted.length) {
      setErrors({ photos: 'Choose JPG, PNG, or WEBP images under 5 MB each (up to three).' })
      return
    }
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

  // Remove a photo from the form and save the shorter list right away.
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

  // "Skip for now" moves past the photo step. Photos are optional.
  const skipPhotos = () => {
    if (uploadingPhotos) return
    setErrors({})
    setDirection(1)
    setIndex((current) => current + 1)
  }
  // Go back one step. Does nothing on the first step or while a save or upload is running.
  const back = () => {
    if (index === 0 || saving || uploadingPhotos) return
    playStepSound()
    setDirection(-1)
    setIndex((current) => current - 1)
  }

  return (
    <main className="min-h-screen bg-[#f4efe6] text-[#111]">
      {/* Header: back button, step counter and progress bar */}
      <header className="sticky top-0 z-30 border-b-2 border-black bg-[#f4efe6]/95 px-4 py-4 backdrop-blur md:px-8">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <motion.button
            type="button"
            aria-label="Go back"
            onClick={back}
            disabled={index === 0}
            whileTap={reduce || index === 0 ? undefined : { scaleX: 1.12, scaleY: 0.86 }}
            transition={spring.snappy}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-black bg-white disabled:opacity-30"
          >
            <ChevronLeft size={20} />
          </motion.button>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-[0.16em]">
              <span>Build your flatmate profile</span>
              {/* Step counter. The number pops each time it changes */}
              <span className="flex shrink-0 font-mono">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={index}
                    className="inline-block"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.4 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: reduce ? 0 : 8, transition: { duration: 0.1 } }}
                    transition={reduce ? { duration: 0.15 } : spring.bouncy}
                  >
                    {index + 1}
                  </motion.span>
                </AnimatePresence>
                /{steps.length}
              </span>
              {/* Hidden text so screen readers hear when progress is saved */}
              <span className="sr-only" role="status" aria-live="polite">
                {saveStatus === 'saving'
                  ? 'Saving progress'
                  : saveStatus === 'saved'
                    ? 'Progress saved'
                    : saveStatus === 'error'
                      ? 'Progress could not be saved'
                      : ''}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full border-2 border-black bg-white">
              {/* The fill grows with scaleX (cheaper than width) and has a thin shine sliding across it */}
              <motion.div
                className="relative h-full overflow-hidden bg-[#ff4d2e]"
                style={{ originX: 0 }}
                initial={false}
                animate={{ scaleX: progress / 100 }}
                transition={reduce ? { duration: 0.2 } : spring.soft}
              >
                {!reduce && (
                  <motion.span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                    animate={{ x: ['-100%', '300%'] }}
                    transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                  />
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </header>
      {/* Current step. It slides in from the right going forward and from the left going back,
          with a slight turn. The perspective here gives that turn depth. This wrapper is not an
          ancestor of the sticky header or footer, and overflow-x-clip stops the slide from causing a sideways scroll */}
      <div className="mx-auto flex min-h-[calc(100vh-91px)] max-w-5xl items-center overflow-x-clip px-4 py-10 [perspective:1200px] md:px-8">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.section
            key={step}
            custom={direction}
            variants={reduce ? fadeStep : stepSlide}
            initial="enter"
            animate="center"
            exit="exit"
            className="w-full"
          >
            <div className="mx-auto max-w-3xl">
              {/* Step 1: does the user have a flat or need one */}
              {step === 'mode' && (
                <Screen title="First, what brings you here?" eyebrow="Let’s set the scene">
                  <div className="grid gap-4 md:grid-cols-2">
                    <BigChoice
                      selected={data.mode === 'have-flat'}
                      onClick={() => update({ mode: 'have-flat' })}
                      title="I have a flat"
                      body="I need a flatmate to join my place."
                    />
                    <BigChoice
                      selected={data.mode === 'need-flat'}
                      onClick={() => update({ mode: 'need-flat' })}
                      title="I need a flat"
                      body="I need a flat and a flatmate."
                    />
                  </div>
                  <FieldError message={errors.mode} />
                </Screen>
              )}
              {/* Step 2: name, gender, date of birth, city and job */}
              {step === 'basics' && (
                <Screen title="The basics, please." eyebrow="A little context helps">
                  <div className="grid gap-6 md:grid-cols-2 [&_.field]:flex [&_.field]:flex-col [&_.field]:gap-1.5 [&_.field]:text-xs [&_.field]:font-bold [&_.field]:uppercase [&_.field]:tracking-[0.14em] [&_input]:w-full [&_input]:border-0 [&_input]:border-b-2 [&_input]:border-black/25 [&_input]:bg-transparent [&_input]:px-0 [&_input]:py-2 [&_input]:text-base [&_input]:font-medium [&_input]:normal-case [&_input]:tracking-normal [&_input]:text-[#111] [&_input]:outline-none [&_input]:transition-[border-color,box-shadow] [&_input]:duration-300 [&_input]:ease-out [&_input]:placeholder:font-normal [&_input]:placeholder:text-black/40 [&_input:focus]:border-black/60 [&_input:focus]:shadow-[0_1px_0_0_rgba(17,17,17,0.6)] [&_select]:w-full [&_select]:border-0 [&_select]:border-b-2 [&_select]:border-black/25 [&_select]:bg-transparent [&_select]:px-0 [&_select]:py-2 [&_select]:text-base [&_select]:font-medium [&_select]:normal-case [&_select]:tracking-normal [&_select]:text-[#111] [&_select]:outline-none [&_select]:transition-[border-color,box-shadow] [&_select]:duration-300 [&_select]:ease-out [&_select:focus]:border-black/60 [&_select:focus]:shadow-[0_1px_0_0_rgba(17,17,17,0.6)]">
                    <label className="field">
                      Name
                      <input
                        value={data.name}
                        onChange={(e) => update({ name: e.target.value })}
                        placeholder="What should we call you?"
                      />{' '}
                      <FieldError message={errors.name} />
                    </label>
                    {/* Gender and city press in like the other choices and get a drawn check once picked */}
                    <motion.label
                      className="field"
                      {...(reduce ? {} : { whileTap: { scale: 0.98 }, whileHover: { y: -2 } })}
                      transition={spring.snappy}
                    >
                      <span className="flex items-center gap-2">
                        Gender {data.gender && <DrawCheck size={14} />}
                      </span>
                      <select
                        value={data.gender}
                        onChange={(e) => {
                          if (e.target.value) haptic(8)
                          update({ gender: e.target.value })
                        }}
                      >
                        <option value="">Select one</option>
                        <option value="female">Woman</option>
                        <option value="male">Man</option>
                        <option value="non-binary">Non-binary</option>
                        <option value="prefer not to say">Prefer not to say</option>
                      </select>
                      <FieldError message={errors.gender} />
                    </motion.label>
                    <label className="field">
                      Date of birth
                      <input
                        type="date"
                        max={dateYearsAgo(18)}
                        value={data.dob}
                        onChange={(e) => update({ dob: e.target.value })}
                      />
                      <FieldError message={errors.dob} />
                    </label>
                    <motion.label
                      className="field"
                      {...(reduce ? {} : { whileTap: { scale: 0.98 }, whileHover: { y: -2 } })}
                      transition={spring.snappy}
                    >
                      <span className="flex items-center gap-2">
                        City {data.city && <DrawCheck size={14} />}
                      </span>
                      <select
                        value={data.city}
                        onChange={(e) => {
                          if (e.target.value) haptic(8)
                          update({ city: e.target.value })
                        }}
                      >
                        <option value="">Choose your city</option>
                        {cities.map((city) => (
                          <option key={city}>{city}</option>
                        ))}
                      </select>
                      <FieldError message={errors.city} />
                    </motion.label>
                    <label className="field md:col-span-2">
                      Occupation
                      <input
                        value={data.occupation}
                        onChange={(e) => update({ occupation: e.target.value })}
                        placeholder="Designer, founder, student..."
                      />
                      <FieldError message={errors.occupation} />
                    </label>
                  </div>
                </Screen>
              )}
              {/* Step 3: budget range and move-in date */}
              {step === 'budget' && (
                <Screen title="What feels comfortable?" eyebrow="Monthly rent, in INR">
                  <div className="rounded-3xl border-2 border-black bg-white p-5 md:p-8">
                    <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold uppercase tracking-widest">Budget range</p>
                        {/* The numbers roll to their new value while the sliders move */}
                        <p className="font-display text-4xl font-black tabular-nums">
                          ₹<RollingNumber value={data.minBudget} /> to ₹
                          <RollingNumber value={data.maxBudget} />
                        </p>
                      </div>
                      <span className="rounded-full bg-[#c8ff3d] px-3 py-1 text-xs font-bold">per month</span>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2">
                      <label className="field">
                        Minimum
                        <input
                          type="range"
                          min="5000"
                          max="80000"
                          step="1000"
                          value={data.minBudget}
                          onChange={(e) =>
                            update({ minBudget: Math.min(Number(e.target.value), data.maxBudget) })
                          }
                        />
                        <span className="font-mono text-sm">₹{data.minBudget.toLocaleString('en-IN')}</span>
                      </label>
                      <label className="field">
                        Maximum
                        <input
                          type="range"
                          min="10000"
                          max="100000"
                          step="1000"
                          value={data.maxBudget}
                          onChange={(e) =>
                            update({ maxBudget: Math.max(Number(e.target.value), data.minBudget) })
                          }
                        />
                        <span className="font-mono text-sm">₹{data.maxBudget.toLocaleString('en-IN')}</span>
                      </label>
                    </div>
                  </div>
                  <label className="field mt-6">
                    Move-in date
                    <input
                      type="date"
                      min={todayInputDate()}
                      value={data.moveInDate}
                      onChange={(e) => update({ moveInDate: e.target.value })}
                      className="mt-2 w-full rounded-xl border-2 border-black/20 bg-white px-3 py-3 font-sans text-base shadow-sm transition-all hover:border-black/50 focus:border-black/60 focus:outline-none focus:ring-0"
                    />
                    <FieldError message={errors.moveInDate} />
                  </label>
                </Screen>
              )}
              {/* Step 4: usual sleep and wake times */}
              {step === 'sleep' && (
                <Screen title="What does your day look like?" eyebrow="The little rhythms matter">
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="group rounded-3xl border-2 border-[#111] bg-[#17233a] p-6 text-white shadow-[5px_5px_0_#111]">
                      <span className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-white/65">
                          Lights out
                        </span>
                        {/* The moon bobs and tilts slowly, like it is drifting */}
                        <motion.span
                          className="grid size-11 place-items-center rounded-full bg-white/10"
                          animate={reduce ? undefined : { y: [0, -4, 0], rotate: [0, -12, 0] }}
                          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                        >
                          <Moon aria-hidden="true" />
                        </motion.span>
                      </span>
                      <FlipText text={formatTime(data.sleepTime)} />
                      <input
                        aria-label="Usual sleep time"
                        className="mt-5 w-full accent-[#c8ff3d]"
                        type="range"
                        min="18"
                        max="28"
                        value={data.sleepTime}
                        onChange={(e) => update({ sleepTime: Number(e.target.value) })}
                      />
                      <span className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-white/55">
                        <span>6 PM</span>
                        <span>4 AM</span>
                      </span>
                    </label>
                    <label className="group rounded-3xl border-2 border-[#111] bg-[#bfe3ff] p-6 text-[#111] shadow-[5px_5px_0_#111]">
                      <span className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#111]/60">
                          Up and about
                        </span>
                        {/* The sun floats and turns slowly */}
                        <motion.span
                          className="grid size-11 place-items-center rounded-full bg-[#c8ff3d]"
                          animate={reduce ? undefined : { y: [0, -4, 0], rotate: [0, 45, 90] }}
                          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                        >
                          <Sun aria-hidden="true" />
                        </motion.span>
                      </span>
                      <FlipText text={formatTime(data.wakeTime)} />
                      <input
                        aria-label="Usual wake time"
                        className="mt-5 w-full accent-[#ff4d2e]"
                        type="range"
                        min="5"
                        max="12"
                        value={data.wakeTime}
                        onChange={(e) => update({ wakeTime: Number(e.target.value) })}
                      />
                      <span className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-wider text-[#111]/55">
                        <span>5 AM</span>
                        <span>Noon</span>
                      </span>
                    </label>
                  </div>
                  <p className="mt-5 border-l-4 border-[#ff4d2e] pl-4 text-sm leading-relaxed text-[#111]/70">
                    Early bird or night owl, both are good. We use your usual hours to find someone whose
                    routine feels right beside yours.
                  </p>
                </Screen>
              )}
              {/* Step 5: cleanliness level from 1 to 5 */}
              {step === 'cleanliness' && (
                <Screen title="How tidy are we talking?" eyebrow="Pick your broom level">
                  <div className="flex flex-wrap justify-center gap-3 rounded-3xl border-2 border-black bg-[#c8ff3d] p-8">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <BroomButton
                        key={level}
                        level={level}
                        value={data.cleanliness}
                        onPick={() => update({ cleanliness: level })}
                      />
                    ))}
                  </div>
                  <FieldError message={errors.cleanliness} />
                </Screen>
              )}
              {/* Step 6: lifestyle habits */}
              {step === 'habits' && (
                <Screen title="Your flatmate non-negotiables?" eyebrow="Tap to toggle">
                  <div className="flex flex-wrap gap-3">
                    {habits.map((habit, index) => (
                      <Sticker
                        key={habit}
                        tone={index % 2 ? 'sky' : 'lime'}
                        selected={data.habits[habit] === true}
                        onClick={() => update({ habits: { ...data.habits, [habit]: !data.habits[habit] } })}
                      >
                        {habitLabels[habit]}
                      </Sticker>
                    ))}
                  </div>
                  <FieldError message={errors.habits} />
                </Screen>
              )}
              {/* Step 7: deal-breakers. People with these habits are not shown in discover */}
              {step === 'dealBreakers' && (
                <Screen title="What is a hard no?" eyebrow="These people will never show up">
                  <div className="flex flex-wrap gap-3">
                    {habits.map((habit) => (
                      <Sticker
                        key={habit}
                        selected={data.dealBreakers.includes(habit)}
                        onClick={() =>
                          update({
                            dealBreakers: data.dealBreakers.includes(habit)
                              ? data.dealBreakers.filter((item) => item !== habit)
                              : [...data.dealBreakers, habit],
                          })
                        }
                      >
                        {data.dealBreakers.includes(habit) ? 'Never ' : ''}
                        {habitLabels[habit]}
                      </Sticker>
                    ))}
                  </div>
                  <FieldError message={errors.dealBreakers} />
                </Screen>
              )}
              {/* Step 8: profile photos */}
              {step === 'photos' && (
                <PhotoStep
                  data={data}
                  onUpload={uploadProfilePhotos}
                  onRemove={removeProfilePhoto}
                  onSkip={next}
                  uploading={uploadingPhotos}
                  error={errors.photos}
                />
              )}
              {/* Step 9: short bio */}
              {step === 'bio' && (
                <Screen title="Give your future flatmate the gist." eyebrow="Keep it real">
                  <label className="field">
                    <textarea
                      value={data.bio}
                      maxLength={300}
                      onChange={(e) => update({ bio: e.target.value })}
                      placeholder="What makes living with you a good idea?"
                      rows={7}
                    />
                    <div className="mt-2 flex justify-between text-sm">
                      <FieldError message={errors.bio} />
                      <span className="font-mono">{data.bio.length}/300</span>
                    </div>
                  </label>
                </Screen>
              )}
              {/* Step 10: done screen, shown just before we go to /discover */}
              {step === 'done' && <DoneStep saving={saving} />}
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
      {/* Footer: save status, "Skip for now" on the photo step, and the Next button */}
      {step !== 'done' && (
        <div className="sticky bottom-0 border-t-2 border-black bg-[#f4efe6]/95 px-4 py-4 backdrop-blur md:px-8">
          <div className="mx-auto flex max-w-3xl justify-end">
            <div className="flex items-center gap-4">
              <p className="text-xs font-medium text-[#111]/65" aria-live="polite">
                {errors._save ??
                  (saveStatus === 'saving' || saving
                    ? 'Saving your progress…'
                    : saveStatus === 'saved'
                      ? 'Saved as you go'
                      : '')}
              </p>
              {step === 'photos' && !data.uploadedPhotos.length && (
                <button
                  type="button"
                  onClick={skipPhotos}
                  disabled={uploadingPhotos}
                  className="min-h-12 rounded-full px-4 py-3 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
                >
                  Skip for now
                </button>
              )}
              {/* Next button. On hover it sinks into its shadow and the arrow nudges forward; a press squashes it */}
              <motion.button
                type="button"
                onClick={next}
                disabled={saving || uploadingPhotos}
                initial={false}
                animate="rest"
                whileHover={reduce ? undefined : 'hover'}
                whileTap={reduce ? undefined : 'press'}
                variants={{
                  rest: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
                  hover: { x: 2, y: 2 },
                  press: { x: 4, y: 4, scaleX: 1.06, scaleY: 0.9 },
                }}
                transition={spring.snappy}
                className="flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 border-black bg-[#ff4d2e] px-6 py-3 font-bold text-white shadow-[4px_4px_0_#111] transition-shadow hover:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff4d2e] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {(saving || uploadingPhotos) && <Spinner />}
                {saving || uploadingPhotos
                  ? 'Saving…'
                  : index === steps.length - 2
                    ? 'Finish profile'
                    : 'Next'}{' '}
                <motion.span
                  className="inline-flex"
                  variants={{
                    rest: { x: 0 },
                    hover: {
                      x: [0, 4, 0],
                      transition: { duration: 0.7, repeat: Infinity, ease: 'easeInOut' },
                    },
                  }}
                >
                  <ChevronRight size={18} />
                </motion.span>
              </motion.button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

/**
 * Shared layout for every step: a small label, a big title, then the step content.
 */
function Screen({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const item = reduce ? fadeItem : rise
  // The label, the title and then the controls rise in one after another.
  return (
    <motion.div variants={stagger(0.07, 0.08)} initial="hidden" animate="show">
      <motion.p
        variants={item}
        className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#ff4d2e]"
      >
        {eyebrow}
      </motion.p>
      <motion.h1
        variants={item}
        className="mb-8 max-w-3xl font-display text-5xl font-black leading-[.95] md:text-7xl"
      >
        {title}
      </motion.h1>
      <motion.div variants={item}>{children}</motion.div>
    </motion.div>
  )
}
/**
 * Large card button used on the first step to pick a mode.
 */
function BigChoice({
  title,
  body,
  selected,
  onClick,
}: {
  title: string
  body: string
  selected: boolean
  onClick: () => void
}) {
  const reduce = useReducedMotion()
  const controls = useSelectPop(selected)
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      animate={controls}
      {...(reduce ? {} : { ...choiceMotion, whileHover: { y: -5 } })}
      className={`rounded-3xl border-2 border-black p-6 text-left shadow-[5px_5px_0_#111] transition-colors ${selected ? 'bg-[#ff4d2e] text-white' : 'bg-white'}`}
    >
      {/* Fixed height so the card does not jump when the check badge appears */}
      <div className="mb-8 flex h-8 justify-end">
        <AnimatePresence initial={false}>
          {selected && (
            <motion.span
              className="grid h-8 w-8 place-items-center rounded-full border-2 border-black bg-[#c8ff3d] text-black"
              initial={reduce ? { opacity: 0 } : { scale: 0, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { scale: 0, transition: { duration: 0.12 } }}
              transition={spring.bouncy}
            >
              <DrawCheck size={18} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <p className="font-display text-3xl font-black">{title}</p>
      <p className="mt-2 max-w-xs opacity-80">{body}</p>
    </motion.button>
  )
}
/**
 * Shows an hour number as a clock time. For example 23 becomes "11:00 PM" and 25 becomes "1:00 AM".
 */
function formatTime(hour: number) {
  const normalized = hour % 24
  const suffix = normalized >= 12 ? 'PM' : 'AM'
  const shown = normalized % 12 || 12
  return `${shown}:00 ${suffix}`
}
/** Maps old gender values to the ones the backend uses now. Older drafts and profiles stored "Man" or "Woman", but the select now uses "male" and "female". */
function canonicalGender(g?: string | null) {
  const v = (g ?? '').toLowerCase()
  return v === 'man' ? 'male' : v === 'woman' ? 'female' : v === 'unspecified' ? '' : v
}
/**
 * Today as YYYY-MM-DD in local time. Used as the earliest move-in date.
 */
function todayInputDate() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}
/**
 * The date some years ago as YYYY-MM-DD in local time.
 * Used so the date picker only allows people who are 18 or older.
 */
function dateYearsAgo(years: number) {
  const date = new Date()
  date.setFullYear(date.getFullYear() - years)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

/**
 * The photo step. Users can drag and drop or pick up to three photos,
 * see previews, and remove them.
 */
function PhotoStep({
  data,
  onUpload,
  onRemove,
  onSkip,
  uploading,
  error,
}: {
  data: OnboardingData
  onUpload: (files: File[]) => Promise<void>
  onRemove: (url: string) => Promise<void>
  onSkip: () => void
  uploading: boolean
  error?: string
}) {
  const [dragging, setDragging] = useState(false)
  const reduce = useReducedMotion()
  // Pass picked files to the upload handler.
  const handleFiles = (files: FileList | null) => {
    if (files?.length) void onUpload(Array.from(files))
  }
  return (
    <Screen title="Show us your corners." eyebrow="Up to three photos">
      {/* Drop zone. The real file input is hidden, and clicking the label opens it.
          It breathes gently while a file is dragged over it */}
      <motion.label
        htmlFor="profile-photo-upload"
        animate={dragging && !reduce ? { scale: [1, 1.025, 1] } : { scale: 1 }}
        transition={dragging ? { duration: 1, repeat: Infinity, ease: 'easeInOut' } : spring.snappy}
        whileHover={reduce || uploading ? undefined : { y: -2 }}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          void onUpload(Array.from(event.dataTransfer.files))
        }}
        aria-disabled={uploading}
        className={`block cursor-pointer rounded-3xl border-2 border-dashed border-black p-8 text-center transition-[background-color,box-shadow] hover:shadow-[4px_4px_0_#111] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#ff4d2e] ${dragging ? 'bg-[#c8ff3d]' : 'bg-white'} ${uploading ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input
          id="profile-photo-upload"
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={uploading || data.uploadedPhotos.length >= 3}
          onChange={(event) => {
            handleFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <CloudUpload className="mx-auto mb-3" size={38} aria-hidden="true" />
        <p className="font-display text-2xl font-black">
          {uploading ? 'Saving your photos…' : 'Drop photos here'}
        </p>
        <p className="mt-2 text-sm">JPG, PNG or WEBP · 5 MB max each · saved securely as you add them</p>
      </motion.label>
      {/* Skip link inside the step. It moves on without any photos */}
      <button
        type="button"
        onClick={onSkip}
        disabled={uploading}
        className="mt-4 rounded-full border border-black/20 px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-black/65 transition hover:border-black hover:text-black disabled:opacity-50"
      >
        Skip photos and continue <ChevronRight size={14} className="ml-1 inline" aria-hidden="true" />
      </button>
      {/* Previews of uploaded photos, each with a remove button. They pop in one after another,
          and a removed one shrinks away while the rest slide together */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {data.uploadedPhotos.map((url, index) => (
            <motion.div
              key={url}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, transition: { duration: 0.18 } }}
              transition={
                reduce ? { duration: 0.2 } : { ...spring.bouncy, delay: index * 0.07, layout: spring.soft }
              }
              className="group relative aspect-square overflow-hidden rounded-2xl border-2 border-black bg-white shadow-[3px_3px_0_#111]"
            >
              <img
                src={url}
                alt={`Profile photo ${index + 1}`}
                className="size-full object-cover transition duration-300 group-hover:scale-105"
              />
              <button
                type="button"
                aria-label={`Remove profile photo ${index + 1}`}
                disabled={uploading}
                onClick={() => void onRemove(url)}
                className="absolute right-2 top-2 grid size-8 place-items-center rounded-full border-2 border-black bg-[#ff4d2e] text-white transition hover:scale-105 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <FieldError message={error} />
    </Screen>
  )
}
