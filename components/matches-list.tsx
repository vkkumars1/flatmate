'use client'

// The Matches screen: a list of everyone you matched with, their last message, unread count
// and compatibility score. It stays fresh through socket events plus a slow poll.

import { Avatar } from '@/components/avatar'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Variants,
} from 'framer-motion'
import { ArrowRight, Heart } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { getMatches } from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'
import { rise, spring, stagger } from '@/lib/motion'
import { Skeleton } from '@/components/ui/foundation'

// One match as the API returns it.
type Match = {
  matchId: string
  otherUser: {
    id: string
    name: string
    gender?: string | null
    age: number
    city: string
    occupation: string
    avatar: string
  }
  score: number
  lastMessage: string
  unreadCount: number
}

/** Round badge that fills up to show the compatibility score as a percent. */
function ScoreRing({ score }: { score: number }) {
  return (
    <div
      aria-label={`${score}% compatibility`}
      className="relative hidden size-14 shrink-0 items-center justify-center rounded-full min-[360px]:flex"
      style={{ background: `conic-gradient(#ff4d2e ${score * 3.6}deg, #ded8ce 0deg)` }}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-[#f4efe6]">
        <span className="font-mono text-xs font-black">{score}%</span>
      </div>
    </div>
  )
}

// How each row enters. A brand new match drops in from the top instead of rising from below.
const rowVariants: Variants = {
  hidden: (fresh: boolean) =>
    fresh ? { opacity: 0, y: -32, scale: 0.97 } : (rise.hidden as TargetAndTransition),
  show: rise.show,
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.18 } },
}
// Plain fade for people who ask for reduced motion.
const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
  exit: { opacity: 0 },
}

/**
 * Red "3 new" badge. It pops in (again each time the count changes) and a soft ring pulses behind it.
 */
function UnreadBadge({ count }: { count: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      key={count}
      className="relative inline-flex"
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring.bouncy}
    >
      {!reduce && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#ff4d2e]"
          animate={{ scale: [1, 1.35], opacity: [0.45, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      <span className="relative rounded-full bg-[#ff4d2e] px-2 py-1 font-mono text-[9px] font-black text-white">
        {count} new
      </span>
    </motion.span>
  )
}

/** List of matches with a live status pill, or a friendly empty state when there are none yet. */
export function MatchesList() {
  const [realtime, setRealtime] = useState(false)
  const reduce = useReducedMotion()
  // Load matches and poll every 15 seconds in case the socket misses something.
  const { data, mutate, isLoading, error } = useSWR<Match[]>(['matches'], () => getMatches() as Promise<Match[]>, {
    refreshInterval: 15000,
    revalidateOnFocus: true,
  })
  const matches = data ?? []

  // Spot matches that were not in the list last time, so they can slide in with a lime flash.
  // This runs during render (React's way to adjust state when data changes) so the new row
  // already knows it is new on its very first frame.
  const [previous, setPrevious] = useState<Match[] | undefined>(undefined)
  const [freshIds, setFreshIds] = useState<string[]>([])
  if (data !== previous) {
    setPrevious(data)
    if (previous && data) {
      const added = data.filter((item) => !previous.some((old) => old.matchId === item.matchId))
      if (added.length) setFreshIds(added.map((item) => item.matchId))
    }
  }
  // Forget the "new" mark after the flash has faded.
  useEffect(() => {
    if (!freshIds.length) return
    const timer = window.setTimeout(() => setFreshIds([]), 1800)
    return () => window.clearTimeout(timer)
  }, [freshIds])

  // Refetch the list on socket events, and track whether the socket is connected.
  useEffect(() => {
    const socket = getSocket()
    const refresh = () => {
      void mutate()
    }
    const onConnect = () => setRealtime(true)
    const onDisconnect = () => setRealtime(false)

    setRealtime(socket.connected)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onDisconnect)
    socket.on('match', refresh)
    socket.on('blocked', refresh) // Blocked matches disappear from both lists right away.
    socket.on('unblocked', refresh)
    socket.on('message', refresh) // Keeps the last message and unread badges up to date.

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('connect_error', onDisconnect)
      socket.off('match', refresh)
      socket.off('blocked', refresh)
      socket.off('unblocked', refresh)
      socket.off('message', refresh)
    }
  }, [mutate])

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-8 sm:px-5 pt-8 md:px-8 md:pt-16">
      {/* Header: title, intro text and live connection status */}
      <header className="flex flex-col gap-6 border-b-2 border-[#111] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">
            Your people, maybe
          </p>
          <h1 className="mt-3 font-display text-6xl leading-[.86] md:text-8xl">
            Matches<span className="text-[#ff4d2e]">.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#111]/65">
            A good fit is about the everyday stuff: routines, shared space, and the little things that make a
            place feel like home.
          </p>
        </div>
        <div
          className="inline-flex w-fit items-center gap-2 rounded-full border border-[#111]/15 bg-white px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider"
          role="status"
          aria-live="polite"
        >
          <span className={`size-2 rounded-full ${realtime ? 'bg-[#2fa36b]' : 'bg-[#c2b8a8]'}`} />
          {realtime ? 'Live connection' : 'Checking for updates'}
        </div>
      </header>

      {isLoading && !data ? (
        // First load: grey placeholder rows in the shape of real match rows
        <div className="mt-8 grid gap-3" role="status" aria-busy="true">
          <span className="sr-only">Loading your matches</span>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 rounded-2xl border-2 border-[#111]/15 bg-white p-4 md:gap-6 md:p-5"
            >
              <Skeleton className="size-14 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-40 max-w-full rounded" />
                <Skeleton className="h-3 w-56 max-w-full rounded" />
              </div>
              <Skeleton className="size-14 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      ) : error && !data ? (
        // The list could not be loaded. This is not the same as having no matches.
        <section className="mt-8 rounded-3xl border-2 border-[#111] bg-white px-6 py-12 text-center">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">Connection trouble</p>
          <h2 className="mt-3 font-display text-3xl">Could not load your matches.</h2>
          <button
            type="button"
            onClick={() => void mutate()}
            className="mt-6 border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
          >
            Try again
          </button>
        </section>
      ) : matches.length > 0 ? (
        // Rows rise in one after another. Tapping a row presses it down a little.
        <motion.div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-3" variants={stagger(0.06)} initial="hidden" animate="show">
          <AnimatePresence>
            {matches.map((match) => (
              <motion.div
                key={match.matchId}
                layout={reduce ? false : 'position'}
                custom={freshIds.includes(match.matchId)}
                variants={reduce ? fadeVariants : rowVariants}
                exit="exit"
                whileTap={reduce ? undefined : { scale: 0.98 }}
                transition={spring.soft}
              >
                {/* Match row: avatar, name, details, last message, score ring and arrow */}
                <Link
                  href={`/matches/${match.matchId}`}
                  className="group relative flex min-w-0 items-center gap-3 rounded-2xl border-2 border-[#111] bg-white p-4 shadow-[3px_3px_0_#111] transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff4d2e] md:gap-6 md:p-5"
                >
                  {/* Lime flash over a brand new match that fades away. */}
                  {freshIds.includes(match.matchId) && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl bg-[#c8ff3d] mix-blend-multiply"
                      initial={{ opacity: 0.9 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 1.2, delay: 0.35, ease: 'easeOut' }}
                    />
                  )}
                  <div className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-xl border-2 border-[#111] bg-[#c8ff3d] md:size-20">
                    <Avatar
                      src={match.otherUser.avatar}
                      seed={match.otherUser.id}
                      gender={match.otherUser.gender}
                      name={match.otherUser.name}
                      className="size-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="min-w-0 truncate font-display text-xl leading-none sm:text-2xl md:text-3xl">
                        {match.otherUser.name}, {match.otherUser.age}
                      </h2>
                      {match.unreadCount > 0 && <UnreadBadge count={match.unreadCount} />}
                    </div>
                    <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f6a62]">
                      {match.otherUser.occupation} · {match.otherUser.city}
                    </p>
                    <p className="mt-3 truncate text-sm text-[#111]/75">
                      {match.lastMessage || 'Start a conversation and see how it feels.'}
                    </p>
                  </div>
                  <ScoreRing score={match.score} />
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden shrink-0 transition-transform group-hover:translate-x-1 md:block"
                    size={19}
                  />
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        // Empty state when there are no matches yet
        <section className="mt-8 rounded-3xl border-2 border-dashed border-[#111]/35 bg-white/60 px-6 py-14 text-center">
          {/* The heart floats up and down gently. */}
          <motion.div
            className="mx-auto grid size-14 place-items-center rounded-full bg-[#c8ff3d]"
            animate={reduce ? undefined : { y: [0, -8, 0], rotate: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Heart aria-hidden="true" />
          </motion.div>
          <h2 className="mt-5 font-display text-3xl">Your next roommate story starts here.</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#111]/60">
            Keep your profile up to date and we&apos;ll show you people whose daily rhythms could fit yours.
          </p>
          <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[#6f6a62]">
            No matches yet
          </p>
        </section>
      )}

      {/* Footer note */}
      <div className="mt-8 flex items-center gap-3 rounded-2xl border-2 border-[#111] bg-[#c8ff3d] p-4">
        <Heart aria-hidden="true" size={18} fill="currentColor" />
        <p className="font-mono text-[10px] font-bold uppercase leading-relaxed tracking-wider">
          A good match is a conversation, not a conclusion. Take it slow.
        </p>
      </div>
    </main>
  )
}
