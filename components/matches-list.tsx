'use client'

import { Avatar } from '@/components/avatar'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Heart } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { getMatches } from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'

type Match = {
  matchId: string
  otherUser: { id: string; name: string; gender?: string | null; age: number; city: string; occupation: string; avatar: string }
  score: number
  lastMessage: string
  unreadCount: number
}

function ScoreRing({ score }: { score: number }) {
  return (
    <div
      aria-label={`${score}% compatibility`}
      className="relative flex size-14 shrink-0 items-center justify-center rounded-full"
      style={{ background: `conic-gradient(#ff4d2e ${score * 3.6}deg, #ded8ce 0deg)` }}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-[#f4efe6]">
        <span className="font-mono text-xs font-black">{score}%</span>
      </div>
    </div>
  )
}

export function MatchesList() {
  const [realtime, setRealtime] = useState(false)
  const { data: matches = [], mutate } = useSWR<Match[]>(['matches'], () => getMatches() as Promise<Match[]>, {
    refreshInterval: 15000,
    revalidateOnFocus: true,
  })

  useEffect(() => {
    const socket = getSocket()
    const refresh = () => { void mutate() }
    const onConnect = () => setRealtime(true)
    const onDisconnect = () => setRealtime(false)

    setRealtime(socket.connected)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('connect_error', onDisconnect)
    socket.on('match', refresh)
    socket.on('blocked', refresh)   // why: blocked matches disappear from both lists instantly
    socket.on('unblocked', refresh)
    socket.on('message', refresh)   // keep last message / unread badges live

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
    <main className="mx-auto min-h-screen max-w-5xl px-5 pb-28 pt-8 md:px-8 md:pt-16">
      <header className="flex flex-col gap-6 border-b-2 border-[#111] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.2em] text-[#ff4d2e]">Your people, maybe</p>
          <h1 className="mt-3 font-display text-6xl leading-[.86] md:text-8xl">Matches<span className="text-[#ff4d2e]">.</span></h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#111]/65">A good fit is about the everyday stuff: routines, shared space, and the little things that make a place feel like home.</p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#111]/15 bg-white px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider" role="status" aria-live="polite">
          <span className={`size-2 rounded-full ${realtime ? 'bg-[#2fa36b]' : 'bg-[#c2b8a8]'}`} />
          {realtime ? 'Live connection' : 'Checking for updates'}
        </div>
      </header>

      {matches.length > 0 ? (
        <div className="mt-8 grid gap-3">
          <AnimatePresence initial={false}>
            {matches.map((match, index) => (
              <motion.div key={match.matchId} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .06 }}>
                <Link href={`/matches/${match.matchId}`} className="group flex items-center gap-4 rounded-2xl border-2 border-[#111] bg-white p-4 shadow-[3px_3px_0_#111] transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#111] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff4d2e] md:gap-6 md:p-5">
                  <div className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-xl border-2 border-[#111] bg-[#c8ff3d] md:size-20">
                    <Avatar src={match.otherUser.avatar} seed={match.otherUser.id} gender={match.otherUser.gender} name={match.otherUser.name} className="size-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl leading-none md:text-3xl">{match.otherUser.name}, {match.otherUser.age}</h2>
                      {match.unreadCount > 0 && <span className="rounded-full bg-[#ff4d2e] px-2 py-1 font-mono text-[9px] font-black text-white">{match.unreadCount} new</span>}
                    </div>
                    <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#6f6a62]">{match.otherUser.occupation} · {match.otherUser.city}</p>
                    <p className="mt-3 truncate text-sm text-[#111]/75">{match.lastMessage || 'Start a conversation and see how it feels.'}</p>
                  </div>
                  <ScoreRing score={match.score} />
                  <ArrowRight aria-hidden="true" className="hidden shrink-0 transition-transform group-hover:translate-x-1 md:block" size={19} />
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <section className="mt-8 rounded-3xl border-2 border-dashed border-[#111]/35 bg-white/60 px-6 py-14 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#c8ff3d]"><Heart aria-hidden="true" /></div>
          <h2 className="mt-5 font-display text-3xl">Your next roommate story starts here.</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#111]/60">Keep your profile up to date and we&apos;ll show you people whose daily rhythms could fit yours.</p>
          <p className="mt-5 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[#6f6a62]">No matches yet</p>
        </section>
      )}

      <div className="mt-8 flex items-center gap-3 rounded-2xl border-2 border-[#111] bg-[#c8ff3d] p-4">
        <Heart aria-hidden="true" size={18} fill="currentColor" />
        <p className="font-mono text-[10px] font-bold uppercase leading-relaxed tracking-wider">A good match is a conversation, not a conclusion. Take it slow.</p>
      </div>
    </main>
  )
}
