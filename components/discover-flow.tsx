'use client'
/**
 * Discover screen. Users go through a stack of profile cards and drag or tap buttons to like,
 * pass or super-like. Filters are saved to the backend, and free users see a paywall once their daily swipes run out.
 * A socket keeps the deck fresh: new profiles slide in, matches made on the server open the match popup,
 * and blocked users disappear.
 */

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type TargetAndTransition,
} from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  X,
  Heart,
  Zap,
  MapPin,
  RotateCcw,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getDiscover, getMatches, saveFilters, swipe, type DiscoverFilters } from '@/lib/mock-api'
import { ApiError } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { CITIES } from '@/lib/cities'
import { PaywallSheet } from '@/components/paywall-sheet'
import { PurchaseCelebration } from '@/components/purchase-celebration'
import { BoostSheet } from '@/components/boost-sheet'
import type { PurchaseResult } from '@/lib/payments-api'
import { getSocket } from '@/lib/socket'
import { Skeleton, Spinner } from '@/components/ui/foundation'
import { Avatar } from '@/components/avatar'
import { playMatchSound, playSwipeSound } from '@/lib/sounds'
import { haptic, rise, spring, stagger } from '@/lib/motion'
import { Burst } from '@/components/ui/motion-kit'

// One profile card in the deck, as returned by the discover API.
type DiscoverItem = {
  userId: string
  name: string
  gender?: string | null
  occupation?: string | null
  bio?: string | null
  age: number | null
  city: string
  photos?: string[]
  score: number
  topReasons: string[]
  lifestyleChips: { label: string; same: boolean }[]
  budgetMin: number
  budgetMax: number
  matchId?: string
  // This person already liked (or boosted) me, so liking back is an instant match.
  likedYou?: boolean
  boostedYou?: boolean
  // A demo flatmate (sample profile), not a real person.
  demo?: boolean
}
// The three ways to swipe a card.
type SwipeAction = 'like' | 'pass' | 'super'
// How the last card was thrown: which way and how fast the finger was moving (0 for button presses).
// The leaving card reads this to fly off the right way. null means it just fades out.
type Fling = { action: SwipeAction; velocity: number } | null

// Background colors for the card photo area, picked by position in the deck.
const colors = ['#ffd4c8', '#d8f1ff', '#e5d4ff', '#c8ff3d', '#f8d765']

// The match popup headline, revealed one letter at a time.
const HEADLINE = "It's a match!"
// Hearts that drift up behind the match popup: where they start, how big, and how slow.
const FLOATING_HEARTS = [
  { left: '6%', size: 26, delay: 0, duration: 7 },
  { left: '22%', size: 16, delay: 1.6, duration: 9 },
  { left: '48%', size: 20, delay: 0.8, duration: 8 },
  { left: '70%', size: 30, delay: 2.4, duration: 10 },
  { left: '88%', size: 18, delay: 0.4, duration: 7.5 },
]
// One headline letter: drops in from below with a little spin and settles with a bounce.
const letter = {
  hidden: { opacity: 0, y: 40, rotate: -14, scale: 0.6 },
  show: { opacity: 1, y: 0, rotate: 0, scale: 1, transition: spring.bouncy },
}

/**
 * Full-screen "It's a match!" popup with both avatars,
 * a link to start chatting, and a button to keep swiping.
 * The two tiles fly in from the sides and crash in the middle, which fires a burst of hearts.
 */
function MatchOverlay({ match, onClose }: { match: DiscoverItem; onClose: () => void }) {
  const reduce = useReducedMotion()
  // True once the two tiles have hit each other. That is the moment the bursts go off.
  const [collided, setCollided] = useState(false)
  // Give the phone a happy double buzz when the popup opens.
  useEffect(() => {
    haptic([20, 60, 30])
  }, [])
  // The tiles meet a little after they start moving. Fire the bursts right then.
  useEffect(() => {
    if (reduce) return
    const id = window.setTimeout(() => setCollided(true), 380)
    return () => window.clearTimeout(id)
  }, [reduce])
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[70] flex overflow-y-auto overflow-x-hidden overscroll-contain bg-[#ff4d2e] p-5"
    >
      {/* Hearts slowly floating up behind the card */}
      {!reduce &&
        FLOATING_HEARTS.map((heart) => (
          <motion.span
            key={heart.left}
            aria-hidden="true"
            className="pointer-events-none fixed bottom-0 text-white/50"
            style={{ left: heart.left, fontSize: heart.size }}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: '-110vh', opacity: [0, 0.9, 0.9, 0] }}
            transition={{ duration: heart.duration, delay: heart.delay, repeat: Infinity, ease: 'linear' }}
          >
            ♥
          </motion.span>
        ))}
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 40 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduce ? { duration: 0.2 } : spring.bouncy}
        className="relative m-auto w-full max-w-xl overflow-hidden border-2 border-[#111] bg-[#f4efe6] p-7 text-center shadow-[10px_10px_0_#111] md:p-12"
      >
        {/* Dotted background pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage: 'radial-gradient(#111 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <Sparkles className="absolute left-7 top-7" />
        <Sparkles className="absolute right-8 top-16 text-[#ff4d2e]" />
        <p className="relative font-mono text-[10px] font-bold uppercase tracking-[.2em]">
          Good chemistry, great timing
        </p>
        {/* Their avatar and "You", flying in from each side and crashing in the middle.
            The whole row gives a little squash on impact. */}
        <motion.div
          animate={collided ? { scale: [1, 1.12, 0.96, 1] } : { scale: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative my-8 flex items-center justify-center gap-[-8px]"
        >
          {collided && (
            <>
              <Burst
                burstKey="match-hearts"
                shapes="hearts"
                count={14}
                spread={150}
                colors={['#ff4d2e', '#ff8a73', '#111']}
              />
              <Burst burstKey="match-mixed" count={22} spread={210} />
            </>
          )}
          <motion.div
            initial={reduce ? { opacity: 0, rotate: -7 } : { x: -220, rotate: -35, opacity: 0 }}
            animate={{ x: 0, rotate: -7, opacity: 1 }}
            transition={reduce ? { duration: 0.2 } : { ...spring.bouncy, delay: 0.1 }}
            className="grid h-28 w-28 place-items-center overflow-hidden border-2 border-[#111] bg-white text-4xl shadow-[5px_5px_0_#111]"
            style={{ background: colors[0] }}
          >
            <Avatar
              src={match.photos?.[0]}
              seed={match.userId}
              gender={match.gender}
              name={match.name}
              className="size-full"
            />
          </motion.div>
          <motion.div
            initial={reduce ? { opacity: 0, rotate: 7 } : { x: 220, rotate: 35, opacity: 0 }}
            animate={{ x: 0, rotate: 7, opacity: 1 }}
            transition={reduce ? { duration: 0.2 } : { ...spring.bouncy, delay: 0.1 }}
            className="-ml-5 grid h-28 w-28 place-items-center border-2 border-[#111] bg-[#c8ff3d] text-2xl font-bold shadow-[5px_5px_0_#111]"
          >
            You
          </motion.div>
        </motion.div>
        {/* Headline, one letter at a time. Words stay whole so it wraps nicely on small phones */}
        <motion.h2
          aria-label={HEADLINE}
          variants={stagger(0.04, 0.45)}
          initial={reduce ? false : 'hidden'}
          animate="show"
          className="relative font-display text-6xl font-extrabold leading-none tracking-[-.08em] md:text-8xl"
        >
          {HEADLINE.split(' ').map((word, w) => (
            <span key={w}>
              {w > 0 && ' '}
              <span aria-hidden="true" className="inline-block whitespace-nowrap">
                {[...word].map((char, c) => (
                  <motion.span key={c} variants={letter} className="inline-block">
                    {char}
                  </motion.span>
                ))}
              </span>
            </span>
          ))}
        </motion.h2>
        <p className="relative mx-auto mt-5 max-w-sm text-sm leading-6 text-[#111]/70">
          You and {match.name} both said yes. Start with a hello or keep exploring the neighborhood.
        </p>
        {/* Actions: open the chat or keep swiping. They rise in after the headline */}
        <motion.div
          variants={stagger(0.08, 0.95)}
          initial={reduce ? false : 'hidden'}
          animate="show"
          className="relative mt-8 grid gap-3 sm:grid-cols-2"
        >
          <motion.div variants={rise}>
            <Link
              href={match.matchId ? `/matches/${match.matchId}` : '/matches'}
              className="block border-2 border-[#111] bg-[#c8ff3d] px-5 py-4 font-mono text-[11px] font-bold uppercase shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
            >
              Say hi
            </Link>
          </motion.div>
          <motion.div variants={rise}>
            <button
              onClick={onClose}
              className="w-full border-2 border-[#111] bg-white px-5 py-4 font-mono text-[11px] font-bold uppercase shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
            >
              Keep swiping
            </button>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

// Filter choices for city. 'ALL' means any city.
const CITY_OPTIONS = ['ALL', ...CITIES]
// Filter choices for budget, as [value sent to the API, label shown to the user].
const BUDGET_OPTIONS: [NonNullable<DiscoverFilters['budget']>, string][] = [
  ['ANY', 'Any budget'],
  ['10-20', '₹10k to ₹20k'],
  ['20-35', '₹20k to ₹35k'],
  ['35+', '₹35k+'],
]
// Filter choices for deal-breakers, as [value sent to the API, label shown to the user].
const DEAL_OPTIONS: [NonNullable<DiscoverFilters['dealBreaker']>, string][] = [
  ['NONE', 'No deal-breaker'],
  ['NO_SMOKING', 'No smoking'],
  ['NO_PETS', 'No pets'],
  ['NO_PARTIES', 'No parties'],
]

/**
 * One choice in a filter group. The lime highlight is a single shape per group
 * that slides from the old choice to the new one.
 */
function FilterOption({
  group,
  active,
  onClick,
  children,
}: {
  group: string
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      variants={rise}
      aria-pressed={active}
      onClick={onClick}
      whileHover={active || reduce ? undefined : { y: -2 }}
      whileTap={reduce ? undefined : { scale: 0.96 }}
      className={`relative rounded-xl border-2 border-[#111] px-4 py-3 text-left text-sm font-semibold ${active ? '' : 'bg-white'}`}
    >
      {active && (
        <motion.span
          layoutId={`filter-${group}`}
          aria-hidden="true"
          transition={reduce ? { duration: 0 } : spring.snappy}
          className="absolute -inset-[2px] rounded-xl border-2 border-[#111] bg-[#c8ff3d] shadow-[3px_3px_0_#111]"
        />
      )}
      <span className="relative">{children}</span>
    </motion.button>
  )
}

/** Side drawer with the discover filters. The choices are saved to the backend (profile.filters), and the deck reloads with them applied. */
function FilterDrawer({
  initial,
  myCity,
  onClose,
  onApply,
}: {
  initial: DiscoverFilters
  myCity?: string
  onClose: () => void
  onApply: (filters: DiscoverFilters) => Promise<void>
}) {
  const [city, setCity] = useState(initial.city ?? myCity ?? 'ALL')
  const [budget, setBudget] = useState(initial.budget ?? 'ANY')
  const [deal, setDeal] = useState(initial.dealBreaker ?? 'NONE')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reduce = useReducedMotion()
  // Each group of choices reveals its buttons one after another as the drawer opens.
  const group = {
    variants: stagger(0.03, 0.12),
    initial: reduce ? (false as const) : 'hidden',
    animate: 'show',
  }
  // Save the filters through the parent, then close.
  // If saving fails, keep the drawer open and show the error.
  async function apply() {
    setSaving(true)
    setError('')
    try {
      await onApply({ city, budget, dealBreaker: deal })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save filters')
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      {/* Dark backdrop. Clicking it closes the drawer */}
      <motion.div
        data-scroll-lock
        className="fixed inset-0 z-[64] bg-[#111]/40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 330, damping: 30 }}
        className="fixed right-0 top-0 z-[65] flex h-[100dvh] w-full max-w-sm flex-col border-l-2 border-[#111] bg-[#f4efe6] shadow-[-8px_0_0_#111]"
      >
        {/* Title and close button */}
        <div className="flex items-center justify-between p-6 pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">
              Dial it in
            </p>
            <h2 className="font-display text-4xl font-extrabold tracking-[-.07em]">Filters</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close filters"
            className="grid h-10 w-10 place-items-center rounded-full border-2 border-[#111] bg-white"
          >
            <X size={18} />
          </button>
        </div>
        {/* Filter groups: city, budget and deal-breaker */}
        {/* layoutScroll lets the sliding highlight measure itself correctly while this list is scrolled */}
        <motion.div layoutScroll className="sheet-scroll min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-6 pb-6">
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">City</legend>
            <motion.div {...group} className="mt-3 grid grid-cols-2 gap-2">
              {CITY_OPTIONS.map((value) => (
                <FilterOption key={value} group="city" active={city === value} onClick={() => setCity(value)}>
                  {value === 'ALL' ? 'All cities' : value}
                </FilterOption>
              ))}
            </motion.div>
          </fieldset>
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">Budget</legend>
            <motion.div {...group} className="mt-3 grid gap-2">
              {BUDGET_OPTIONS.map(([value, label]) => (
                <FilterOption
                  key={value}
                  group="budget"
                  active={budget === value}
                  onClick={() => setBudget(value)}
                >
                  {label}
                </FilterOption>
              ))}
            </motion.div>
          </fieldset>
          <fieldset>
            <legend className="font-mono text-[10px] font-bold uppercase tracking-[.14em]">
              Deal-breaker
            </legend>
            <motion.div {...group} className="mt-3 grid grid-cols-2 gap-2">
              {DEAL_OPTIONS.map(([value, label]) => (
                <FilterOption key={value} group="deal" active={deal === value} onClick={() => setDeal(value)}>
                  {label}
                </FilterOption>
              ))}
            </motion.div>
          </fieldset>
        </motion.div>
        {/* Error message and apply button */}
        <div className="border-t-2 border-[#111] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="mb-3 text-sm text-[#d92d20]">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void apply()}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#111] bg-[#ff4d2e] px-5 py-4 font-mono text-[11px] font-bold uppercase text-white shadow-[4px_4px_0_#111] disabled:opacity-60"
          >
            {saving && <Spinner className="size-3.5" />}
            {saving ? 'Saving…' : 'Apply filters'}
          </button>
        </div>
      </motion.aside>
    </>
  )
}

/**
 * Where a swiped card flies when it leaves. Like goes right and a little up, pass goes left,
 * super goes straight up. A fast flick makes the flight shorter, so the card keeps the speed of your finger.
 */
function throwOff(fling: Fling, reduce: boolean | null): TargetAndTransition {
  if (reduce || !fling) return { opacity: 0, scale: 0.96, transition: { duration: 0.2 } }
  const width = typeof window === 'undefined' ? 800 : window.innerWidth
  const height = typeof window === 'undefined' ? 900 : window.innerHeight
  const speed = Math.min(Math.abs(fling.velocity), 3000)
  const duration = 0.5 - (speed / 3000) * 0.25
  const transition = {
    duration,
    // From a button the card starts still and speeds up. From a flick it is already moving, so it eases out.
    ease: speed > 300 ? ('easeOut' as const) : ([0.5, 0, 0.75, 0] as const),
    // Fade out only at the very end, in case a wide screen would show it reaching the edge.
    opacity: { duration, times: [0, 0.7, 1] },
  }
  const base = { pointerEvents: 'none' as const, opacity: [1, 1, 0], transition }
  if (fling.action === 'super') return { ...base, y: -height * 1.1, scale: 0.92 }
  const dir = fling.action === 'like' ? 1 : -1
  return { ...base, x: dir * width * 1.1, y: dir > 0 ? -120 : 40, rotateZ: dir * 24 }
}

/**
 * One card in the stack. The top card can be dragged: it tilts in 3D, the LIKE or PASS stamp grows in,
 * and a colored glow shows which way it will go. Cards behind it spring forward when the top one leaves.
 */
function DeckCard({
  card,
  index,
  depth,
  expanded,
  fling,
  onToggle,
  onSwipe,
}: {
  card: DiscoverItem
  index: number
  depth: number
  expanded: boolean
  fling: Fling
  onToggle: () => void
  onSwipe: (action: SwipeAction, velocity: number) => void
}) {
  const reduce = useReducedMotion()
  const isTop = depth === 0
  // Drag position of this card. As it moves, the card tilts
  // and the LIKE or PASS stamp grows in.
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-220, 220], [-15, 15])
  const rotateY = useTransform(x, [-220, 220], [-10, 10])
  const likeOpacity = useTransform(x, [0, 120], [0, 1])
  const passOpacity = useTransform(x, [-120, 0], [1, 0])
  const likeScale = useTransform(x, [0, 120], [0.5, 1])
  const passScale = useTransform(x, [-120, 0], [1, 0.5])
  const likeGlow = useTransform(x, [20, 160], [0, 1])
  const passGlow = useTransform(x, [-160, -20], [1, 0])
  return (
    <motion.article
      className="discover-card absolute inset-x-0 top-0 mx-auto h-[clamp(340px,calc(100dvh-420px),560px)] max-w-[560px] border-2 border-[#111] bg-white p-5 shadow-[8px_8px_0_#111]"
      style={{
        zIndex: index + 1,
        x,
        rotate,
        rotateY: reduce ? 0 : rotateY,
        transformPerspective: 900,
        // Sideways drags swipe the card; up and down finger moves still scroll the page on phones.
        touchAction: 'pan-y',
      }}
      // New cards slide in from behind the stack.
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: (depth + 1) * 14, scale: 0.85 }}
      // Cards behind the top one sit lower, smaller, faded and a little crooked.
      // x is here too so a card that comes back after a failed swipe lands in the middle again.
      animate={{
        x: 0,
        y: depth * 14,
        scale: isTop ? 1 : 0.96 - depth * 0.035,
        opacity: isTop ? 1 : 0.7,
        rotateZ: isTop ? 0 : index % 2 ? -3 : 3,
      }}
      transition={reduce ? { duration: 0.2 } : spring.soft}
      custom={fling}
      variants={{ exit: (current: Fling) => throwOff(current, reduce) }}
      exit="exit"
      drag={isTop ? 'x' : false}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.95}
      onDragEnd={(_, info) => {
        if (info.offset.x > 120) onSwipe('like', info.velocity.x)
        else if (info.offset.x < -120) onSwipe('pass', info.velocity.x)
      }}
      onClick={() => isTop && onToggle()}
    >
      {/* Soft glow around the inside edge: lime when heading for a like, tomato when heading for a pass */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: likeGlow }}
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_3px_#c8ff3d,inset_0_0_40px_6px_#c8ff3d]"
      />
      <motion.div
        aria-hidden="true"
        style={{ opacity: passGlow }}
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_3px_#ff4d2e,inset_0_0_40px_6px_#ff4d2e]"
      />
      {/* Photo area with score badge and LIKE / PASS stamps */}
      <div
        className="relative h-[46%] min-h-36 overflow-hidden border-2 border-[#111] md:h-64"
        style={{ background: colors[index % colors.length] }}
      >
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 size-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45"
        />
        {card.photos?.[0] ? (
          <Avatar
            src={card.photos[0]}
            seed={card.userId}
            gender={card.gender}
            name={card.name}
            className="absolute inset-0 size-full"
          />
        ) : (
          <Avatar
            seed={card.userId}
            gender={card.gender}
            name={card.name}
            className="absolute bottom-0 left-1/2 h-[92%] w-auto -translate-x-1/2 !object-contain object-bottom"
          />
        )}
        <div className="absolute right-4 top-4 grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] bg-[#c8ff3d] font-display text-lg font-extrabold shadow-[3px_3px_0_#111]">
          {card.score}%
        </div>
        {/* This person already liked or boosted you, so liking back is an instant match */}
        {card.likedYou && (
          <motion.div
            initial={reduce ? false : { scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: -4 }}
            transition={spring.bouncy}
            className={`absolute left-4 top-4 flex items-center gap-1 rounded-full border-2 border-[#111] px-3 py-1.5 font-mono text-[10px] font-black uppercase shadow-[3px_3px_0_#111] ${card.boostedYou ? 'bg-[#f8d765]' : 'bg-[#ff4d2e] text-white'}`}
          >
            {card.boostedYou ? <Zap size={12} fill="currentColor" /> : <Heart size={12} fill="currentColor" />}
            {card.boostedYou ? 'Boosted you' : 'Likes you'}
          </motion.div>
        )}
        {/* Sample profiles are labelled, so nobody mistakes them for a real person */}
        {card.demo && (
          <span
            title="A sample profile that shows how FlatFit works"
            className={`absolute left-4 ${card.likedYou ? 'top-14' : 'top-4'} rounded-full border-2 border-[#111] bg-white/90 px-2.5 py-1 font-mono text-[9px] font-black uppercase tracking-wider shadow-[2px_2px_0_#111] backdrop-blur`}
          >
            Demo
          </span>
        )}
        <motion.div
          style={{ opacity: likeOpacity, scale: reduce ? 1 : likeScale, rotate: -12 }}
          className="absolute right-6 top-8 border-4 border-[#3c7a19] px-3 py-2 font-mono text-2xl font-bold text-[#3c7a19]"
        >
          LIKE
        </motion.div>
        <motion.div
          style={{ opacity: passOpacity, scale: reduce ? 1 : passScale, rotate: -12 }}
          className="absolute left-6 top-8 border-4 border-[#ff4d2e] px-3 py-2 font-mono text-2xl font-bold text-[#ff4d2e]"
        >
          PASS
        </motion.div>
      </div>
      {/* Name, city, bio, lifestyle chips and budget */}
      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-3xl md:text-4xl font-extrabold tracking-[-.07em]">
            {card.name}
            {card.age ? `, ${card.age}` : ''}
          </h3>
          <p className="mt-1 flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[.12em] text-[#111]/60">
            <MapPin size={13} />
            {card.city}
            {card.occupation ? ` · ${card.occupation}` : ''}
          </p>
          {card.bio && <p className="mt-2 line-clamp-2 text-sm leading-snug text-[#111]/75">{card.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {card.lifestyleChips.map((chip) => (
              <span
                key={chip.label}
                className={`border border-[#111] px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider ${chip.same ? 'bg-[#dfff9e]' : 'bg-[#ffd4c8]'}`}
              >
                {chip.label}
              </span>
            ))}
          </div>
        </div>
        <div className="hidden sm:block">
          <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#111]/50">Budget</p>
          <p className="mt-1 font-display text-2xl font-bold">
            ₹{Math.round(card.budgetMin / 1000)}k to ₹{Math.round(card.budgetMax / 1000)}k
          </p>
        </div>
      </div>
      {/* Top reasons, shown when the card is tapped */}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          className="mt-5 border-t-2 border-[#111] pt-4"
        >
          <div className="grid gap-2">
            {card.topReasons.map((reason) => (
              <p
                key={reason}
                className="border border-[#111]/15 bg-white/70 px-3 py-2 font-mono text-[10px] font-bold uppercase"
              >
                {reason}
              </p>
            ))}
          </div>
        </motion.div>
      )}
    </motion.article>
  )
}

/**
 * A round pass / super / like button. It lifts on hover, squashes when pressed,
 * sends a ring rippling out, and gives the phone a small buzz.
 */
function SwipeButton({
  label,
  className,
  buzz,
  onPress,
  children,
}: {
  label: string
  className: string
  buzz: number
  onPress: () => void
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  // Goes up by one on every press. Each new number draws a fresh ripple ring.
  const [ripple, setRipple] = useState(0)
  return (
    <motion.button
      onClick={() => {
        haptic(buzz)
        setRipple((n) => n + 1)
        onPress()
      }}
      whileHover={reduce ? undefined : { y: -4 }}
      whileTap={reduce ? undefined : { scale: 0.88, y: 0 }}
      transition={spring.snappy}
      className={`relative grid h-14 w-14 place-items-center rounded-full border-2 border-[#111] shadow-[3px_3px_0_#111] ${className}`}
      aria-label={label}
    >
      {ripple > 0 && !reduce && (
        <motion.span
          key={ripple}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[2px] rounded-full border-2 border-[#111]"
          initial={{ scale: 1, opacity: 0.7 }}
          animate={{ scale: 1.8, opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      )}
      {children}
    </motion.button>
  )
}

/** What we keep in sessionStorage so a refresh paints the deck and counters instantly. */
type DeckSnapshot = {
  cards: DiscoverItem[]
  cursor?: string
  swipesLeft: number | null
  bonusSwipes: number
  boostsLeft: number | null
  dailyLimit: number
  filters: DiscoverFilters
  myCity?: string
}
// Per user and per tab. sessionStorage ends with the tab and logout wipes it, so nothing outlives the session.
const snapshotKey = (userId: string) => `ff.deck.${userId}`
/** Reads this tab's saved deck for the user, or null if there is none or it cannot be read. */
function readSnapshot(userId: string): DeckSnapshot | null {
  try {
    return JSON.parse(sessionStorage.getItem(snapshotKey(userId)) ?? 'null')
  } catch {
    return null
  }
}

/**
 * The discover screen. It owns the card deck, the filters, the swipe allowance and all overlays.
 */
export default function DiscoverFlow() {
  const [cards, setCards] = useState<DiscoverItem[]>([])
  const [cursor, setCursor] = useState<string | undefined>()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [match, setMatch] = useState<DiscoverItem | null>(null)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(true)
  // True when the first page could not be loaded. loadAttempt goes up by one to try again.
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [filters, setFilters] = useState<DiscoverFilters>({})
  const [myCity, setMyCity] = useState<string | undefined>()
  // My city and gender as refs, so the realtime handler can check them without re-subscribing.
  const myCityRef = useRef<string | undefined>(undefined)
  const myGenderRef = useRef<string | undefined>(undefined)
  const [swipesLeft, setSwipesLeft] = useState<number | null>(null)
  // Unused Swipe Pack swipes. When there are some, the counter shows a plain total instead of "x/10".
  const [bonusSwipes, setBonusSwipes] = useState(0)
  // Boosts left today (2 free per 24 hours plus bought ones), and the boost pack sheet.
  const [boostsLeft, setBoostsLeft] = useState<number | null>(null)
  const [boostSheet, setBoostSheet] = useState<{ resetsAt?: string } | null>(null)
  const [boostResetsAt, setBoostResetsAt] = useState<string | undefined>()
  // The purchase to celebrate after a successful payment, or null.
  const [purchase, setPurchase] = useState<PurchaseResult | null>(null)
  const [dailyLimit, setDailyLimit] = useState(10)
  const [paywall, setPaywall] = useState<{ resetsAt?: string } | null>(null)
  const [resetsAt, setResetsAt] = useState<string | undefined>()
  // How the last card was thrown, so it flies off the right way. Cleared once it is gone.
  const [fling, setFling] = useState<Fling>(null)
  const reduce = useReducedMotion()
  // Cards with a swipe request in flight, so a double tap cannot send two swipes.
  const pending = useRef(new Set<string>())
  const seen = useRef(new Set<string>()) // people already swiped this session, so we never add them back
  const shownMatches = useRef(new Set<string>()) // stops a second popup when both the HTTP reply and the socket report the same match

  // Fetch a page of cards. With a cursor we add to the end of the deck, without one we replace it.
  // The reply also carries the saved filters, the user's city and the swipe allowance.
  /**
   * Re-reads only the swipe counters from the server, leaving the deck and the current card alone.
   * Runs when the paywall closes: if a payment went through (for example confirmed by Razorpay's webhook
   * after a retry), the new swipes show up without a reload.
   */
  const refreshQuota = useCallback(async () => {
    const result = await getDiscover().catch(() => null)
    if (!result) return
    if ('swipesLeft' in result) setSwipesLeft(result.swipesLeft ?? null)
    if ('bonusSwipes' in result) setBonusSwipes(result.bonusSwipes ?? 0)
    if ('boostsLeft' in result) setBoostsLeft(result.boostsLeft ?? null)
  }, [])

  const load = useCallback(async (next?: string) => {
    const result = await getDiscover(next)
    setCards((current) => (next ? [...current, ...result.items] : result.items))
    setCursor(result.nextCursor)
    if ('filters' in result && result.filters) setFilters(result.filters)
    if ('myCity' in result && result.myCity) {
      setMyCity(result.myCity)
      myCityRef.current = result.myCity
    }
    if ('myGender' in result && result.myGender) myGenderRef.current = result.myGender
    if ('swipesLeft' in result) setSwipesLeft(result.swipesLeft ?? null)
    if ('bonusSwipes' in result) setBonusSwipes(result.bonusSwipes ?? 0)
    if ('dailyLimit' in result && result.dailyLimit) setDailyLimit(result.dailyLimit)
    if ('resetsAt' in result) setResetsAt(result.resetsAt ?? undefined)
    if ('boostsLeft' in result) setBoostsLeft(result.boostsLeft ?? null)
    if ('boostResetsAt' in result) setBoostResetsAt(result.boostResetsAt ?? undefined)
    setLoading(false)
  }, [])

  // Load the first page when the screen opens. If this tab already has a snapshot, show it at once
  // (no spinner after a refresh), then the server's fresh copy replaces it.
  const userId = useAuthStore((s) => s.user?.id)
  useEffect(() => {
    const snap = userId ? readSnapshot(userId) : null
    if (snap?.cards.length) {
      setCards(snap.cards)
      setCursor(snap.cursor)
      setSwipesLeft(snap.swipesLeft)
      setBonusSwipes(snap.bonusSwipes)
      setBoostsLeft(snap.boostsLeft)
      setDailyLimit(snap.dailyLimit)
      setFilters(snap.filters)
      setMyCity(snap.myCity)
      setLoading(false)
    }
    // The free server can be slow to wake up, so try three times before showing "could not load".
    let alive = true
    setLoadFailed(false)
    void (async () => {
      for (let attempt = 1; attempt <= 3 && alive; attempt++) {
        try {
          await load()
          return
        } catch {
          if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
        }
      }
      if (!alive) return
      // Keep showing a saved deck if there is one; otherwise offer a retry.
      if (!snap?.cards.length) setLoadFailed(true)
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [load, userId, loadAttempt])
  // Keep the snapshot up to date (only the first 20 cards, to stay small).
  useEffect(() => {
    if (!userId || loading) return
    try {
      const snap: DeckSnapshot = { cards: cards.slice(0, 20), cursor, swipesLeft, bonusSwipes, boostsLeft, dailyLimit, filters, myCity }
      sessionStorage.setItem(snapshotKey(userId), JSON.stringify(snap))
    } catch {
      // Storage full or blocked (private mode): the deck still works, it just loads from the server.
    }
  }, [userId, loading, cards, cursor, swipesLeft, bonusSwipes, boostsLeft, dailyLimit, filters, myCity])

  /**
   * Shows the match popup for a match the server made (not the card on screen).
   * It waits a moment, looks the match up, and skips it if we already showed it,
   * because the same match can arrive both in the swipe reply and as a socket event.
   */
  const showServerMatch = useCallback((matchId: string) => {
    window.setTimeout(async () => {
      if (shownMatches.current.has(matchId)) return
      const found = (await getMatches().catch(() => [])).find((item) => item.matchId === matchId)
      if (!found || shownMatches.current.has(matchId)) return
      shownMatches.current.add(matchId)
      playMatchSound()
      setMatch({
        userId: found.otherUser.id,
        name: found.otherUser.name,
        gender: found.otherUser.gender,
        age: found.otherUser.age,
        city: found.otherUser.city,
        photos: found.otherUser.avatar ? [found.otherUser.avatar] : [],
        score: found.score,
        topReasons: [],
        lifestyleChips: [],
        budgetMin: 0,
        budgetMax: 0,
        matchId,
      })
    }, 700)
  }, [])

  // Realtime updates. New profiles slide into the deck, matches made on the server (including the demo buddy)
  // open the match popup, and blocked users disappear.
  useEffect(() => {
    const socket = getSocket()
    let refreshTimer: number | undefined
    // Someone's profile changed, so look for new people to add to the deck. We only reload when that person
    // could be in my deck (same city and gender), so one signup does not make every online user reload.
    const onRefresh = (event?: { city?: string | null; gender?: string | null }) => {
      const otherCity = event?.city?.toLowerCase()
      const mine = myCityRef.current?.toLowerCase()
      if (otherCity && mine && otherCity !== mine) return
      const bothBinary =
        ['male', 'female'].includes(event?.gender ?? '') &&
        ['male', 'female'].includes(myGenderRef.current ?? '')
      if (bothBinary && event?.gender !== myGenderRef.current) return
      // Onboarding autosaves often, so we wait for a quiet moment and fetch once per burst.
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(async () => {
        const fresh = await getDiscover().catch(() => null)
        if (!fresh) return
        setCards((current) => {
          const have = new Set(current.map((card) => card.userId))
          const added = fresh.items.filter((card) => !have.has(card.userId) && !seen.current.has(card.userId))
          // Keep the card the user is looking at on top. New people go right behind it.
          return current.length ? [current[0], ...added, ...current.slice(1)] : added
        })
      }, 1200)
    }
    // A match was made on the server (a friend liked back, or an every-10 demo match): show its popup.
    const onMatch = ({ matchId }: { matchId: string }) => showServerMatch(matchId)
    // Remove anyone involved in a block from the deck.
    const onBlocked = ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
      setCards((current) => current.filter((card) => card.userId !== blockerId && card.userId !== blockedId))
    }
    socket.on('discover:refresh', onRefresh)
    socket.on('match', onMatch)
    socket.on('blocked', onBlocked)
    return () => {
      window.clearTimeout(refreshTimer)
      socket.off('discover:refresh', onRefresh)
      socket.off('match', onMatch)
      socket.off('blocked', onBlocked)
    }
  }, [])
  // Fetch the next page when the deck runs low, so the stack never looks empty while more people exist.
  useEffect(() => {
    if (cards.length <= 5 && cursor) void load(cursor)
  }, [cards.length, cursor, load])
  // Hide the toast after a few seconds.
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(id)
  }, [toast])

  // The card on top of the stack.
  const active = cards[0]
  // Swipe the top card. We remove it right away so the screen feels quick, then tell the server.
  // If the request fails, the card goes back on top. With no swipes left, we show the paywall instead.
  // velocity is the finger speed from a drag (0 for buttons and keys); it only changes how fast the card flies off.
  const sendSwipe = async (action: SwipeAction, velocity = 0) => {
    if (!active || pending.current.has(active.userId)) return
    // Boosts have their own allowance. With none left, offer a boost pack instead.
    if (action === 'super' && boostsLeft === 0) {
      setBoostSheet({ resetsAt: boostResetsAt })
      return
    }
    if (action !== 'super' && swipesLeft === 0) {
      setPaywall({ resetsAt })
      return
    }
    pending.current.add(active.userId)
    seen.current.add(active.userId)
    const removed = active
    // Count down straight away, one per swipe (or one boost), so the number moves with your finger.
    // The server's reply then sets the exact numbers, and a failed swipe puts the old ones back.
    const before = { swipesLeft, bonusSwipes, boostsLeft }
    if (action === 'super') setBoostsLeft((n) => (n == null ? n : Math.max(0, n - 1)))
    else {
      setSwipesLeft((n) => (n == null ? n : Math.max(0, n - 1)))
      if (swipesLeft !== null && bonusSwipes > 0 && swipesLeft <= bonusSwipes) setBonusSwipes((n) => Math.max(0, n - 1))
    }
    setFling({ action, velocity })
    setCards((current) => current.slice(1))
    setExpanded(null)
    try {
      const result = await swipe(removed.userId, action)
      if ('swipesLeft' in result) setSwipesLeft(result.swipesLeft ?? null)
      if ('bonusSwipes' in result) setBonusSwipes(result.bonusSwipes ?? 0)
      if ('boostsLeft' in result && typeof result.boostsLeft === 'number') setBoostsLeft(result.boostsLeft)
      if (action === 'super' && !result.matched) setToast(`Boosted ${removed.name.split(' ')[0]}. They’ll see you first ⚡`)
      // The 3rd or 4th swipe, then every 10th, brings a demo match, even after a pass.
      if ('bonusMatch' in result && result.bonusMatch) showServerMatch(result.bonusMatch.matchId)
      playSwipeSound(action !== 'pass')
      if (result.matched && action !== 'pass') {
        if (result.matchId) shownMatches.current.add(result.matchId)
        playMatchSound()
        setMatch({ ...removed, matchId: result.matchId })
      }
    } catch (cause) {
      setCards((current) => [removed, ...current])
      seen.current.delete(removed.userId)
      setSwipesLeft(before.swipesLeft)
      setBonusSwipes(before.bonusSwipes)
      setBoostsLeft(before.boostsLeft)
      // The free daily limit is reached. Show the upgrade sheet instead of a vague error.
      if (cause instanceof ApiError && cause.code === 'BOOST_LIMIT') {
        setBoostsLeft(0)
        setBoostSheet({ resetsAt: cause.details?.resetsAt ?? boostResetsAt })
        return
      }
      if (cause instanceof ApiError && cause.code === 'SWIPE_LIMIT') {
        setSwipesLeft(0)
        setPaywall({ resetsAt: cause.details?.resetsAt ?? resetsAt })
        return
      }
      setToast('That didn’t stick. We put them back.')
    } finally {
      pending.current.delete(active.userId)
    }
  }

  // Arrow keys work too: left to pass, right to like. This effect runs after every render,
  // so the handler always sees the current top card.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') void sendSwipe('pass')
      if (event.key === 'ArrowRight') void sendSwipe('like')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Only the top three cards are drawn, which keeps the stack light.
  const avatars = useMemo(() => cards.slice(0, 3), [cards])
  return (
    // overflow-x-clip stops a thrown card from making the page scroll sideways mid-flight.
    // It is not a transform, so the fixed overlays inside still cover the whole screen.
    <main className="mx-auto min-h-screen max-w-7xl overflow-x-clip px-4 pb-8 pt-4 sm:px-5 md:px-8 md:pb-16 md:pt-14">
      {/* Header: title, swipes left and filter button */}
      <header className="mb-4 flex items-end justify-between gap-4 md:mb-8">
        <div>
          <p className="hidden font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e] md:block">
            The good kind of complicated
          </p>
          <h1 className="font-display text-[2.4rem] font-extrabold leading-[.88] tracking-[-.08em] md:mt-2 md:text-7xl">
            Find your
            <br />
            <span className="italic text-[#ff4d2e]">flat person.</span>
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Unlimited plan: a simple badge instead of a counter */}
          {swipesLeft === null && !loading && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={spring.bouncy}
              className="rounded-full border-2 border-[#111] bg-[#c8ff3d] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[2px_2px_0_#111]"
            >
              ∞ <span className="hidden sm:inline">Unlimited</span>
            </motion.span>
          )}
          {/* Swipes left counter. Tapping it at zero opens the paywall */}
          {swipesLeft !== null && (
            // The number rolls up when it changes, and the pill gives a short shake when it hits zero.
            <motion.button
              type="button"
              onClick={() => swipesLeft === 0 && setPaywall({ resetsAt })}
              aria-live="polite"
              animate={swipesLeft === 0 && !reduce ? { x: [0, -7, 7, -5, 5, -2, 0] } : { x: 0 }}
              transition={{ duration: 0.45 }}
              className={`rounded-full border-2 border-[#111] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[2px_2px_0_#111] ${swipesLeft === 0 ? 'bg-[#ff4d2e] text-white' : 'bg-white'}`}
            >
              <span className="relative inline-flex overflow-hidden align-bottom">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={swipesLeft}
                    className="inline-block"
                    initial={reduce ? { opacity: 0 } : { y: '110%', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { y: '-110%', opacity: 0 }}
                    transition={spring.snappy}
                  >
                    {swipesLeft}
                  </motion.span>
                </AnimatePresence>
              </span>
              {bonusSwipes > 0 ? '' : `/${dailyLimit}`} <span className="hidden sm:inline">swipes left</span>
              <span className="sm:hidden">left</span>
            </motion.button>
          )}
          <button
            onClick={() => setFilterOpen(true)}
            className="relative grid h-12 w-12 place-items-center border-2 border-[#111] bg-[#c8ff3d] shadow-[4px_4px_0_#111] transition hover:translate-x-1 hover:translate-y-1 hover:shadow-none"
            aria-label="Open filters"
          >
            <SlidersHorizontal size={20} />
            {/* Small dot when any filter is on */}
            {(filters.budget && filters.budget !== 'ANY') ||
            (filters.dealBreaker && filters.dealBreaker !== 'NONE') ||
            filters.city ? (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 size-3.5 rounded-full border-2 border-[#111] bg-[#ff4d2e]"
              />
            ) : null}
          </button>
        </div>
      </header>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        {/* Card stack */}
        <section>
          <div className="relative mx-auto min-h-[clamp(340px,calc(100dvh-420px),560px)] max-w-[560px]">
            {/* Loading state */}
            {loading && (
              // A grey card in the shape of a real profile card
              <div
                role="status"
                aria-busy="true"
                className="flex h-[clamp(340px,calc(100dvh-420px),560px)] flex-col border-2 border-[#111] bg-white p-4"
              >
                <Skeleton className="h-[46%] min-h-36 w-full" />
                <Skeleton className="mt-5 h-8 w-2/3 rounded" />
                <Skeleton className="mt-3 h-4 w-1/3 rounded" />
                <Skeleton className="mt-4 h-4 w-full rounded" />
                <Skeleton className="mt-2 h-4 w-4/5 rounded" />
                <p className="mt-auto text-center font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[#111]/55">
                  Finding your people...
                </p>
              </div>
            )}
            {/* The deck could not be loaded: say so and offer a retry */}
            {!loading && loadFailed && !active && (
              <div className="grid h-[clamp(340px,calc(100dvh-420px),560px)] place-items-center border-2 border-[#111] bg-white p-8 text-center shadow-[8px_8px_0_#111]">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
                    Connection trouble
                  </p>
                  <h2 className="mt-3 font-display text-4xl font-extrabold tracking-[-.06em]">Could not load flatmates</h2>
                  <p className="mt-3 text-sm text-[#111]/65">Check your connection and try again.</p>
                  <button
                    onClick={() => {
                      setLoading(true)
                      setLoadAttempt((n) => n + 1)
                    }}
                    className="mt-6 border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
                  >
                    Try again
                  </button>
                </div>
              </div>
            )}
            {/* Empty state when there is nobody left to show */}
            {!loading && !loadFailed && !active && (
              <div className="grid h-[clamp(340px,calc(100dvh-420px),560px)] place-items-center border-2 border-[#111] bg-[#c8ff3d] p-8 text-center shadow-[8px_8px_0_#111]">
                {/* The icon bobs gently, and the text rises in one line at a time */}
                <motion.div variants={stagger(0.09, 0.1)} initial={reduce ? false : 'hidden'} animate="show">
                  <motion.div variants={rise}>
                    <motion.div
                      className="mx-auto mb-5 w-fit"
                      animate={reduce ? undefined : { y: [0, -8, 0], rotate: [0, -10, 0] }}
                      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <RotateCcw size={32} />
                    </motion.div>
                  </motion.div>
                  <motion.h2
                    variants={rise}
                    className="font-display text-5xl font-extrabold tracking-[-.08em]"
                  >
                    You&apos;ve seen everyone nearby
                  </motion.h2>
                  <motion.p variants={rise} className="mt-4 text-sm text-[#111]/70">
                    Try widening your city or budget filters to find a new flatmate orbit.
                  </motion.p>
                  <motion.div variants={rise}>
                    <button
                      onClick={() => setFilterOpen(true)}
                      className="mt-7 border-2 border-[#111] bg-white px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
                    >
                      Widen filters
                    </button>
                  </motion.div>
                </motion.div>
              </div>
            )}
            {/* The top three cards. The list is reversed so the first card is drawn last and sits on top.
                AnimatePresence keeps a swiped card on screen long enough to throw it off in the swipe direction.
                It stays mounted when the deck is empty, so the last card can still fly away. */}
            {!loading && (
              <AnimatePresence custom={fling} onExitComplete={() => setFling(null)}>
                {avatars
                  .slice()
                  .reverse()
                  .map((card, index) => (
                    <DeckCard
                      key={card.userId}
                      card={card}
                      index={index}
                      depth={avatars.length - 1 - index}
                      expanded={expanded === card.userId}
                      fling={fling}
                      onToggle={() => setExpanded(expanded === card.userId ? null : card.userId)}
                      onSwipe={(action, velocity) => void sendSwipe(action, velocity)}
                    />
                  ))}
              </AnimatePresence>
            )}
          </div>
          {/* Pass, super-like and like buttons */}
          <div className="mx-auto mt-4 flex max-w-[560px] items-center justify-center gap-3 md:mt-7">
            <SwipeButton label="Pass" className="bg-white" buzz={8} onPress={() => void sendSwipe('pass')}>
              <X />
            </SwipeButton>
            {/* Boost: 2 free a day. The badge shows how many are left. */}
            <div className="relative">
              <SwipeButton
                label={`Boost${boostsLeft != null ? `, ${boostsLeft} left` : ''}`}
                className="h-16 w-16 bg-[#f8d765]"
                buzz={25}
                onPress={() => void sendSwipe('super')}
              >
                <Zap fill="currentColor" />
              </SwipeButton>
              {boostsLeft != null && (
                <motion.span
                  key={boostsLeft}
                  initial={reduce ? false : { scale: 1.6 }}
                  animate={{ scale: 1 }}
                  transition={spring.bouncy}
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#111] px-1 font-mono text-[10px] font-black ${boostsLeft === 0 ? 'bg-[#ff4d2e] text-white' : 'bg-white'}`}
                >
                  {boostsLeft}
                </motion.span>
              )}
            </div>
            <SwipeButton
              label="Like"
              className="bg-[#c8ff3d]"
              buzz={15}
              onPress={() => void sendSwipe('like')}
            >
              <Heart fill="currentColor" />
            </SwipeButton>
          </div>
          {/* Keyboard and tap hints */}
          <p className="mt-4 text-center font-mono text-[9px] font-bold uppercase tracking-[.15em] text-[#111]/45">
            <ArrowLeft size={12} className="mr-1 inline" /> pass <span className="mx-2">•</span> like{' '}
            <ArrowRight size={12} className="ml-1 inline" />{' '}
            <span className="ml-2">tap a card to expand</span>
          </p>
        </section>
        {/* Side panel: profile status, how it works, and a link to edit the profile */}
        <aside className="space-y-5">
          <div className="border-2 border-[#111] bg-[#c8ff3d] p-5 shadow-[5px_5px_0_#111]">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">
                  Your match profile
                </p>
                <p className="mt-3 font-display text-4xl font-extrabold tracking-[-.08em]">Looking good.</p>
              </div>
              <Sparkles size={23} />
            </div>
            <p className="mt-4 text-sm leading-5">
              Your profile is dialled in. Keep your deal-breakers honest and the good matches get easier.
            </p>
          </div>
          <div className="border-2 border-[#111] bg-white p-5 shadow-[5px_5px_0_#111]">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#ff4d2e]">
              How this works
            </p>
            <ol className="mt-5 space-y-4">
              {[
                'We show the best fit first',
                'Like, pass, or boost (2 free a day)',
                'Chat only after a mutual yes',
              ].map((text, i) => (
                <li key={text} className="flex gap-3 text-sm font-semibold">
                  <span className="grid h-6 w-6 shrink-0 place-items-center border-2 border-[#111] bg-[#f4efe6] font-mono text-[10px]">
                    0{i + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
      {/* Overlays: filter drawer and match popup */}
      <AnimatePresence>
        {filterOpen && (
          <FilterDrawer
            initial={filters}
            myCity={myCity}
            onClose={() => setFilterOpen(false)}
            onApply={async (next) => {
              // Saving is quick; the new deck loads after the drawer has closed, under the usual card skeleton.
              await saveFilters(next)
              setFilters(next)
              setLoading(true)
              seen.current.clear()
              void load()
            }}
          />
        )}
        {match && <MatchOverlay match={match} onClose={() => setMatch(null)} />}
      </AnimatePresence>
      {/* Paywall sheet, opened when the daily swipes run out */}
      <PaywallSheet
        open={!!paywall}
        resetsAt={paywall?.resetsAt}
        onClose={() => {
          setPaywall(null)
          void refreshQuota()
        }}
        onUpgraded={(result) => {
          setSwipesLeft(result.swipesLeft)
          setBonusSwipes(result.bonusSwipes)
          setPurchase(result)
        }}
      />
      {/* Boost packs, opened when the free daily boosts run out */}
      <BoostSheet
        open={!!boostSheet}
        resetsAt={boostSheet?.resetsAt}
        onClose={() => {
          setBoostSheet(null)
          void refreshQuota()
        }}
        onBought={(result) => {
          setBoostsLeft(result.boostsLeft)
          setPurchase(result)
        }}
      />
      {/* "Hurray, plan added" celebration. Continue closes it and you are back on the same card. */}
      <PurchaseCelebration result={purchase} onContinue={() => setPurchase(null)} />
      {/* Short toast message at the bottom */}
      {toast && (
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-24 left-1/2 z-[80] -translate-x-1/2 border-2 border-[#111] bg-white px-4 py-3 font-mono text-[10px] font-bold uppercase shadow-[4px_4px_0_#111]"
        >
          {toast}
        </motion.div>
      )}
    </main>
  )
}
