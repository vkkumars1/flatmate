'use client'
/**
 * Match detail screen for one match. It has three tabs: Chat (live messages, typing and read receipts),
 * Compatibility (score ring and breakdown) and Agreement (house rules both people accept).
 * The header has a Block button, and if either person blocks, the chat closes on both phones.
 */

import { Avatar } from '@/components/avatar'
import { FlatmateCelebration } from '@/components/flatmate-celebration'
import { ConfirmSheet, TypingDots } from '@/components/ui/motion-kit'
import { haptic, pop, rise, spring, stagger } from '@/lib/motion'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from 'framer-motion'
import { ArrowLeft, Ban, Check, ChevronDown, Flag, Info, Send, ShieldCheck, Sparkles, Video, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  acceptAgreement,
  blockUser,
  reportUser,
  getAgreement,
  getCompatibility,
  getMatches,
  getMessages,
  saveAgreement,
  sendMessage,
  type AgreementRecord,
} from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'
import { useAuthStore } from '@/store/auth'
import { Skeleton, Spinner } from '@/components/ui/foundation'
import { chatSchema } from '@/lib/schemas'

// A match as returned by the matches API.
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
// One chat message.
// `key` stays the same when a just-sent message gets its real id from the server, so the bubble does not re-animate.
// `pending` is true until the server has saved it.
type Message = { id: string; senderId: string; text: string; createdAt: string; key?: string; pending?: boolean }

// Quick starter questions shown above the message box. Tapping one fills the input.
const icebreakers = ['What time do you sleep?', 'Do you cook?', 'Weekend guests okay?']
// House rules the two people can agree on in the Agreement tab.
const rules = ['Guests', 'Quiet hours', 'Dishes', 'Bills', 'Cleaning', 'Smoking', 'Pets']
// The tabs in the order they appear, so we know which way to slide when switching.
const tabs = ['Chat', 'Compatibility', 'Agreement'] as const

// Plain fade, used instead of moving things when the user asks for reduced motion.
const fade: Variants = { hidden: { opacity: 0 }, show: { opacity: 1 } }

// Tab content slides in from the side the user is moving toward. 1 = right, -1 = left.
const tabSlide: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 28 }),
  center: { opacity: 1, x: 0, transition: spring.soft },
  exit: (direction: number) => ({ opacity: 0, x: direction * -28, transition: { duration: 0.14 } }),
}

/**
 * Circle that fills up to the compatibility score. The ring and the number count up together from 0.
 */
function ScoreRing({ score }: { score: number }) {
  const reduce = useReducedMotion()
  // One number drives both the ring and the text, so they always match.
  const value = useMotionValue(0)
  const shown = useTransform(value, (latest) => Math.round(latest))
  const fill = useTransform(value, (latest) => Math.min(Math.max(latest, 0), 100) / 100)
  // Count up to the score when it loads. With reduced motion, jump straight to it.
  useEffect(() => {
    if (reduce) {
      value.set(score)
      return
    }
    const controls = animate(value, score, { duration: 1.2, ease: [0.22, 1, 0.36, 1] })
    return () => controls.stop()
  }, [score, reduce, value])
  return (
    <div className="relative mx-auto flex size-44 items-center justify-center rounded-full">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="43" fill="none" stroke="#ded8ce" strokeWidth="14" />
        <motion.circle
          cx="50"
          cy="50"
          r="43"
          fill="none"
          stroke="#ff4d2e"
          strokeWidth="14"
          style={{ pathLength: fill }}
        />
      </svg>
      <div className="relative flex size-32 items-center justify-center rounded-full bg-[#f4efe6]">
        <div className="text-center" aria-label={`${score}% compatible`}>
          <motion.span className="font-display text-5xl leading-none">{shown}</motion.span>
          <span className="font-mono text-xl">%</span>
          <p className="font-mono text-[9px] font-bold uppercase tracking-widest">compatible</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Chat tab. Loads past messages, then listens on the socket for new messages,
 * typing and read receipts.
 */
function ChatTab({ matchId, name }: { matchId: string; name: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [read, setRead] = useState(false)
  const [error, setError] = useState('')
  // True until the first batch of messages has arrived (or failed), so placeholders can show.
  const [loadingChat, setLoadingChat] = useState(true)
  // Ids of the messages that came with the first load. These show up at once instead of animating.
  const [historyIds, setHistoryIds] = useState<Set<string>>(() => new Set())
  // Goes up by one on every send, which replays the paper plane "fly" on the send button.
  const [flights, setFlights] = useState(0)
  const reduce = useReducedMotion()
  const currentUserId = useAuthStore((state) => state.user?.id)
  // My newest message. Only this one shows the Sent or Read label, like most messaging apps.
  const lastMineId = useMemo(
    // A plain backwards loop instead of findLast, which older phones (before 2022) do not support.
    () => [...messages].reverse().find((item) => item.senderId === currentUserId)?.id,
    [messages, currentUserId],
  )

  // Load the conversation and subscribe to live chat events.
  // The listeners are removed when the match changes or the tab closes.
  useEffect(() => {
    let active = true
    let typingTimeout: number | undefined
    const socket = getSocket()
    // A new message arrived. Add it only once, since our own sends can come back here too,
    // and let the sender know we read it.
    const onMessage = (message: Message & { matchId?: string }) => {
      if (message.matchId !== matchId) return
      // A small buzz when the other person writes to us.
      if (message.senderId !== currentUserId) haptic(10)
      setMessages((current) => {
        if (current.some((item) => item.id === message.id)) return current
        // My own message can come back on the socket before the send request answers: swap it for the pending copy.
        const temp = current.findIndex((item) => item.pending && item.senderId === message.senderId && item.text === message.text)
        if (temp < 0) return [...current, message]
        const next = [...current]
        next[temp] = { ...message, key: current[temp].key }
        return next
      })
      socket.emit('read', { matchId })
    }
    // The other person read our messages.
    const onRead = (event: { matchId: string }) => {
      if (event.matchId === matchId) setRead(true)
    }
    // The other person is typing. Hide the hint if nothing new comes for 1.8 seconds.
    const onTyping = (event: { matchId: string; userId: string }) => {
      if (event.matchId !== matchId || event.userId === currentUserId) return
      setTyping(true)
      window.clearTimeout(typingTimeout)
      typingTimeout = window.setTimeout(() => setTyping(false), 1800)
    }

    void getMessages(matchId)
      .then((items) => {
        if (active) {
          setHistoryIds(new Set((items as Message[]).map((item) => item.id)))
          setMessages(items as Message[])
        }
        socket.emit('read', { matchId })
      })
      .catch(() => {
        if (active) setError('Could not load this conversation.')
      })
      .finally(() => {
        if (active) setLoadingChat(false)
      })
    socket.on('message', onMessage)
    socket.on('typing', onTyping)
    socket.on('read', onRead)
    return () => {
      active = false
      window.clearTimeout(typingTimeout)
      socket.off('message', onMessage)
      socket.off('typing', onTyping)
      socket.off('read', onRead)
    }
  }, [matchId, currentUserId])

  // Send a message after checking it with the chat schema.
  // We skip duplicates because the socket may deliver the same message.
  // The bubble shows at once (marked "Sending…") and the box clears, so typing the next message never waits on
  // the network. When the server answers, the bubble gets its real id; if it fails, it is removed and the text
  // goes back in the box.
  async function submit(value = text) {
    const parsed = chatSchema.safeParse(value)
    if (!parsed.success || !currentUserId) return
    haptic(8)
    setFlights((count) => count + 1)
    setError('')
    setText('')
    setRead(false)
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setMessages((current) => [
      ...current,
      { id: tempId, key: tempId, senderId: currentUserId, text: parsed.data, createdAt: new Date().toISOString(), pending: true },
    ])
    try {
      const message = (await sendMessage(matchId, parsed.data)) as Message
      setMessages((current) =>
        current.some((item) => item.id === message.id)
          ? current.filter((item) => item.id !== tempId)
          : current.map((item) => (item.id === tempId ? { ...message, key: tempId } : item)),
      )
    } catch (cause) {
      setMessages((current) => current.filter((item) => item.id !== tempId))
      setText((now) => now || parsed.data)
      setError(cause instanceof Error ? cause.message : 'Message could not be sent.')
    }
  }

  // Keep the newest message in view: jump on first load, glide when a new one arrives.
  // If I scrolled up to read older messages, a new message from the other person does not pull me back down.
  const listRef = useRef<HTMLDivElement>(null)
  const loadedOnce = useRef(false)
  const nearBottom = useRef(true)
  const lastSenderId = messages[messages.length - 1]?.senderId
  useEffect(() => {
    const el = listRef.current
    if (!el || !messages.length) return
    if (loadedOnce.current && !nearBottom.current && lastSenderId !== currentUserId) return
    el.scrollTo({ top: el.scrollHeight, behavior: loadedOnce.current ? 'smooth' : 'auto' })
    loadedOnce.current = true
  }, [messages.length, lastSenderId, currentUserId])

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="flex flex-col border-2 border-[#111] bg-white md:min-h-[560px]">
        {/* Message list */}
        {/* Scrolls on its own; the top and bottom edges fade out so messages glide in and out of view */}
        <div
          ref={listRef}
          onScroll={(event) => {
            const el = event.currentTarget
            nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
          }}
          className="chat-scroll h-[calc(100dvh-20rem)] min-h-[240px] space-y-3 overflow-y-auto overscroll-contain scroll-smooth p-3 md:h-[62vh] md:space-y-4 md:p-6"
          aria-live="polite"
          aria-busy={loadingChat}
        >
          {/* While the history loads: grey bubbles on both sides, like a real chat */}
          {loadingChat &&
            ['w-48', 'w-64', 'w-40', 'w-56'].map((width, i) => (
              <div key={i} className={`flex ${i % 2 ? 'justify-end' : 'justify-start'}`}>
                <Skeleton className={`h-11 max-w-[80%] rounded-2xl ${width}`} />
              </div>
            ))}
          {messages.map((message) => {
            const mine = message.senderId === currentUserId
            return (
              <div key={message.key ?? message.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {/* The bubble springs out of its tail corner. Messages from the first load just appear. */}
                <motion.p
                  initial={
                    historyIds.has(message.id)
                      ? false
                      : reduce
                        ? { opacity: 0 }
                        : { opacity: 0, x: mine ? 28 : -28, y: 10, scale: 0.85 }
                  }
                  animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  transition={spring.bouncy}
                  style={{ originX: mine ? 1 : 0, originY: 1 }}
                  className={`max-w-[80%] break-words rounded-2xl border-2 border-[#111] px-4 py-3 text-sm shadow-[2px_2px_0_#111] ${mine ? 'rounded-br-md bg-[#c8ff3d]' : 'rounded-bl-md bg-[#f4efe6]'}`}
                >
                  {message.text}
                </motion.p>
                {message.id === lastMineId &&
                  (message.pending ? (
                    <span className="mt-1 font-mono text-[9px] uppercase tracking-wider text-[#111]/45">Sending…</span>
                  ) : (
                    <ReadReceipt read={read} />
                  ))}
              </div>
            )
          })}
          {/* Typing hint: three bouncing dots that pop in and out */}
          <AnimatePresence>
            {typing && <TypingDots key="typing" label={`${name} is typing`} />}
          </AnimatePresence>
        </div>
        {/* Composer: icebreakers, message input and send button */}
        <div className="border-t-2 border-[#111] p-4">
          <div className="mb-3 flex flex-wrap gap-2 pb-1">
            {icebreakers.map((icebreaker) => (
              <button
                type="button"
                key={icebreaker}
                onClick={() => setText(icebreaker)}
                className="shrink-0 border border-[#111] px-2 py-1 font-mono text-[9px] font-bold uppercase transition hover:bg-[#c8ff3d]"
              >
                {icebreaker}
              </button>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void submit()
            }}
            className="flex gap-2"
          >
            {/* The glow behind the input fades in while the input has focus. */}
            <div className="group relative min-w-0 flex-1">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 bg-[#c8ff3d] opacity-0 blur-md transition-opacity duration-300 group-focus-within:opacity-80"
              />
              <input
                value={text}
                onChange={(event) => {
                  setText(event.target.value)
                  // Tell the other person we are typing.
                  if (event.target.value.trim()) getSocket().emit('typing', { matchId })
                }}
                onKeyDown={(event) => {
                  // Ignore Enter while an input method (for example a Hindi or Japanese keyboard)
                  // is still composing text, so we don't send half a word.
                  if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229))
                    event.preventDefault()
                }}
                aria-label="Message"
                className="relative w-full border-2 border-[#111] bg-[#f4efe6] px-3 py-3 text-sm outline-none transition focus:ring-2 focus:ring-[#ff4d2e]"
                placeholder={`Message ${name}`}
              />
            </div>
            {/* Send button: squashes when pressed, and the icon flies off and comes back on each send. */}
            <motion.button
              type="submit"
              disabled={!text.trim()}
              aria-label="Send message"
              whileTap={reduce ? undefined : { scaleX: 1.08, scaleY: 0.86 }}
              transition={spring.snappy}
              className="grid size-12 shrink-0 place-items-center overflow-hidden border-2 border-[#111] bg-[#ff4d2e] text-white shadow-[3px_3px_0_#111] transition-[translate,box-shadow,opacity] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <motion.span
                key={flights}
                className="grid place-items-center"
                animate={
                  flights && !reduce
                    ? { x: [0, 26, -26, 0], y: [0, -26, 26, 0], opacity: [1, 0, 0, 1] }
                    : undefined
                }
                transition={{ duration: 0.5, times: [0, 0.4, 0.41, 1], ease: 'easeOut' }}
              >
                <Send size={18} />
              </motion.span>
            </motion.button>
          </form>
          {error && (
            <p className="mt-3 text-sm font-medium text-[#c53030]" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      {/* Side card with meetup tips */}
      <MeetupCard />
    </div>
  )
}

/**
 * The small "Sent" or "Read" label under my newest message.
 * It crossfades when the state changes, and "Read" draws a little check mark.
 */
function ReadReceipt({ read }: { read: boolean }) {
  return (
    <span className="mt-1 h-4 font-mono text-[9px] text-[#111]/50" role="status">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={read ? 'read' : 'sent'}
          className="inline-flex items-center gap-1"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
        >
          {read && (
            <svg viewBox="0 0 12 12" className="size-3 text-[#2fa36b]" aria-hidden="true">
              <motion.path
                d="M2 6.5 5 9.5 10 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
              />
            </svg>
          )}
          {read ? 'Read' : 'Sent'}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/**
 * Side card that suggests safe next steps and can show some safety tips.
 */
function MeetupCard() {
  const [open, setOpen] = useState(false)
  return (
    <aside className="border-2 border-[#111] bg-[#c8ff3d] p-5 self-start">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">Good next step</p>
      <h3 className="mt-2 font-display text-4xl leading-none">Meet IRL.</h3>
      <ol className="mt-5 space-y-3">
        {['Chat', 'Video call', 'Meet in a public place'].map((step, index) => (
          <li key={step} className="flex items-center gap-3 font-mono text-[10px] font-bold uppercase">
            <span className="grid size-7 place-items-center border-2 border-[#111] bg-white">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <button
        onClick={() => setOpen(!open)}
        className="mt-5 flex items-center gap-2 font-mono text-[10px] font-bold uppercase underline"
      >
        Safety tips <Info size={14} />
      </button>
      {open && (
        <p className="mt-3 border-t-2 border-[#111] pt-3 text-xs leading-relaxed">
          Tell someone where you are going, meet during the day, and keep your own transport home.
        </p>
      )}
    </aside>
  )
}

/**
 * Compatibility tab. Shows the score ring, a bar for each part of the score,
 * and the reasons you match or should talk.
 */
function CompatibilityTab({ matchId }: { matchId: string }) {
  const [data, setData] = useState<any>(null)
  // True when the data could not be loaded. attempt goes up by one to try again.
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const reduce = useReducedMotion()
  // Load the compatibility data for this match.
  useEffect(() => {
    setFailed(false)
    getCompatibility(matchId)
      .then(setData)
      .catch(() => setFailed(true))
  }, [matchId, attempt])
  if (failed && !data)
    return (
      <div className="border-2 border-[#111] bg-white p-10 text-center">
        <p className="font-display text-2xl">Could not load compatibility.</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-5 border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
        >
          Try again
        </button>
      </div>
    )
  if (!data)
    return (
      <div className="border-2 border-[#111] bg-white p-6 md:p-8" role="status" aria-busy="true">
        <span className="sr-only">Loading compatibility</span>
        <div className="flex items-center gap-6">
          <Skeleton className="size-28 shrink-0 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-6 w-48 max-w-full rounded" />
            <Skeleton className="h-4 w-64 max-w-full rounded" />
          </div>
        </div>
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-5 w-full rounded" />
          ))}
        </div>
      </div>
    )
  // The breakdown can come as a list or as an object of label to score. Turn both into a list.
  const breakdown = Array.isArray(data.breakdown)
    ? data.breakdown
    : Object.entries(data.breakdown).map(([label, score]) => ({ label, score, weight: 25 }))
  // Scores can be 0 to 1 or 0 to 100. Show both as a whole percent.
  const percentage = (score: number) => Math.round(score <= 1 ? score * 100 : score)
  const good = data.reasons?.good ?? []
  const bad = data.reasons?.bad ?? []
  return (
    <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
      {/* Score ring */}
      <div className="border-2 border-[#111] bg-white p-8">
        <ScoreRing score={data.score} />
      </div>
      <div className="space-y-6">
        {/* Breakdown bars */}
        <div className="border-2 border-[#111] bg-white p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
            Breakdown
          </p>
          <div className="mt-5 space-y-4">
            {breakdown.map((item: any, index: number) => (
              <div key={item.label}>
                <div className="flex justify-between font-mono text-[10px] font-bold uppercase">
                  <span>{item.label}</span>
                  <span>{percentage(item.score)}%</span>
                </div>
                <div className="mt-2 h-3 border-2 border-[#111] bg-[#f4efe6]">
                  {/* The bar grows from the left, one after another. */}
                  <motion.div
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: percentage(item.score) / 100 }}
                    transition={{ ...spring.soft, delay: 0.15 + index * 0.08 }}
                    style={{ originX: 0 }}
                    className="h-full w-full bg-[#ff4d2e]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Why you match, and what is worth discussing. The reasons pop in one by one. */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="border-2 border-[#111] bg-[#c8ff3d] p-5">
            <h3 className="font-display text-3xl">Why you match</h3>
            <motion.ul
              className="mt-4 space-y-2 font-mono text-[10px] font-bold uppercase"
              variants={stagger(0.07, 0.3)}
              initial="hidden"
              animate="show"
            >
              {good.length ? (
                good.map((reason: string) => (
                  <motion.li key={reason} variants={reduce ? fade : pop} style={{ originX: 0 }}>
                    + {reason}
                  </motion.li>
                ))
              ) : (
                <motion.li variants={reduce ? fade : pop} style={{ originX: 0 }}>
                  + Your profiles have a shared starting point
                </motion.li>
              )}
            </motion.ul>
          </div>
          <div className="border-2 border-[#111] bg-[#ff8e7b] p-5">
            <h3 className="font-display text-3xl">Worth discussing</h3>
            <motion.ul
              className="mt-4 space-y-2 font-mono text-[10px] font-bold uppercase"
              variants={stagger(0.07, 0.3)}
              initial="hidden"
              animate="show"
            >
              {bad.length ? (
                bad.map((reason: string) => (
                  <motion.li key={reason} variants={reduce ? fade : pop} style={{ originX: 0 }}>
                    - {reason}
                  </motion.li>
                ))
              ) : (
                <motion.li variants={reduce ? fade : pop} style={{ originX: 0 }}>
                  - Keep talking through your house preferences
                </motion.li>
              )}
            </motion.ul>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Agreement tab. The two people pick house rules and accept them.
 * When both have accepted, a celebration opens.
 */
function AgreementTab({
  matchId,
  otherUserId,
  them,
}: {
  matchId: string
  otherUserId: string
  them: Match['otherUser']
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [agreement, setAgreement] = useState<AgreementRecord | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const me = useAuthStore((state) => state.user)
  const currentUserId = me?.id
  const [saveError, setSaveError] = useState('')
  // True until the saved agreement has loaded, so the rules do not flash as "not agreed" first.
  const [loadingRules, setLoadingRules] = useState(true)
  const reduce = useReducedMotion()
  // The backend stores the two people as A and B, sorted by user id. Work out which one we are.
  const isA = Boolean(currentUserId && currentUserId < otherUserId)
  const accepted = Boolean(agreement && (isA ? agreement.acceptedByA : agreement.acceptedByB))
  const otherAccepted = Boolean(agreement && (isA ? agreement.acceptedByB : agreement.acceptedByA))
  // Load the saved agreement and its rules.
  useEffect(() => {
    getAgreement(matchId)
      .then((value) => {
        setAgreement(value)
        setSelected(Array.isArray(value?.rules) ? value.rules : [])
      })
      .catch(() => {})
      .finally(() => setLoadingRules(false))
  }, [matchId])
  // When the other person accepts on their phone, update live.
  // If that completes the agreement, show the celebration.
  useEffect(() => {
    const socket = getSocket()
    // Only handle updates for this match.
    const onAgreement = (value: AgreementRecord) => {
      if (value.matchId !== matchId) return
      // The other person changed the rules: show their version right away.
      if (Array.isArray(value.rules)) setSelected(value.rules as string[])
      setAgreement((previous) => {
        if (value.acceptedByA && value.acceptedByB && !(previous?.acceptedByA && previous?.acceptedByB))
          setCelebrate(true)
        return value
      })
    }
    socket.on('agreement', onAgreement)
    return () => {
      socket.off('agreement', onAgreement)
    }
  }, [matchId])
  // Turn a rule on or off.
  function toggle(rule: string) {
    setSelected((current) =>
      current.includes(rule) ? current.filter((item) => item !== rule) : [...current, rule],
    )
  }
  // "Save and accept": save the chosen rules, mark our side as accepted, then open the celebration.
  async function accept() {
    setSaveError('')
    try {
      const saved = await saveAgreement(matchId, selected)
      const updated = (await acceptAgreement(saved.id)) as AgreementRecord
      setAgreement(updated)
      setCelebrate(true)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Could not save the agreement.')
    }
  }
  if (loadingRules)
    return (
      <div className="border-2 border-[#111] bg-white p-5 md:p-8" role="status" aria-busy="true">
        <span className="sr-only">Loading house rules</span>
        <Skeleton className="h-10 w-56 max-w-full rounded" />
        <div className="mt-8 space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded" />
          ))}
        </div>
      </div>
    )
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <div className="border-2 border-[#111] bg-white p-5 md:p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
              House rules
            </p>
            <h2 className="mt-2 font-display text-5xl">Make it easy.</h2>
          </div>
          <ShieldCheck size={28} />
        </div>
        {/* Rule list. Tap a rule to switch between agreed and discuss */}
        <div className="mt-8 space-y-2">
          {rules.map((rule) => {
            const agreed = selected.includes(rule)
            return (
              // The row presses in when tapped, and gives a small pop when it turns to Agreed.
              <motion.button
                key={rule}
                onClick={() => toggle(rule)}
                whileTap={reduce ? undefined : { scale: 0.97 }}
                animate={reduce ? undefined : { scale: agreed ? [0.97, 1.03, 1] : 1 }}
                transition={spring.snappy}
                className={`flex w-full items-center justify-between border-2 border-[#111] p-4 text-left transition-colors ${agreed ? 'bg-[#c8ff3d]' : 'bg-[#f4efe6]'}`}
              >
                <span className="font-mono text-[10px] font-bold uppercase">{rule}</span>
                <span className="flex items-center gap-2 overflow-hidden text-xs">
                  {/* The label slides up out of the way and the new one slides in. */}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={agreed ? 'agreed' : 'discuss'}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                      transition={{ duration: 0.16 }}
                    >
                      {agreed ? 'Agreed' : 'Discuss'}
                    </motion.span>
                  </AnimatePresence>
                  <ChevronDown size={15} />
                </span>
              </motion.button>
            )
          })}
        </div>
        {/* Save and accept button. It squashes a little when pressed. */}
        <motion.button
          onClick={() => void accept()}
          whileTap={reduce ? undefined : { scaleX: 1.02, scaleY: 0.9, y: 2 }}
          transition={spring.snappy}
          className="mt-6 w-full border-2 border-[#111] bg-[#ff4d2e] py-4 font-mono text-[10px] font-black uppercase tracking-widest text-white shadow-[4px_4px_0_#111]"
        >
          Save and accept
        </motion.button>
        {saveError && (
          <p role="alert" className="mt-3 text-sm text-[#d92d20]">
            {saveError}
          </p>
        )}
        {/* Celebration popup */}
        <FlatmateCelebration
          open={celebrate}
          onClose={() => setCelebrate(false)}
          me={{
            id: me?.id ?? 'me',
            name: me?.name ?? 'You',
            gender: (me as { gender?: string } | null)?.gender,
          }}
          them={{ id: them.id, name: them.name, gender: them.gender, avatar: them.avatar }}
          rules={agreement?.rules?.length ? agreement.rules : selected}
          bothAccepted={Boolean(agreement?.acceptedByA && agreement?.acceptedByB)}
        />
        <p className="mt-4 text-center font-mono text-[9px] uppercase tracking-wider text-[#6f6a62]">
          This is a friendly agreement, not a legal document.
        </p>
      </div>
      {/* Status: who has accepted so far */}
      <div className="self-start border-2 border-[#111] bg-[#c8ff3d] p-5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest">Status</p>
        <div className="mt-5 space-y-4 font-mono text-[10px] font-bold uppercase">
          <p className="flex items-center justify-between">
            You{' '}
            {accepted ? (
              <Check className="text-[#2fa36b]" />
            ) : (
              <span className="text-[#6f6a62]">Waiting</span>
            )}
          </p>
          <p className="flex items-center justify-between">
            Them{' '}
            {otherAccepted ? (
              <Check className="text-[#2fa36b]" />
            ) : (
              <span className="text-[#6f6a62]">Waiting</span>
            )}
          </p>
        </div>
        {accepted && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.soft}
            className="mt-6 border-t-2 border-[#111] pt-5 text-center font-display text-3xl italic"
          >
            Your part is signed.
          </motion.div>
        )}
      </div>
    </div>
  )
}

/**
 * Page for one match. Loads the match, shows the header with a Block button,
 * and switches between the Chat, Compatibility and Agreement tabs.
 */
export function MatchDetail({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null)
  const [loading, setLoading] = useState(true)
  // True when the match list could not be loaded at all. loadAttempt goes up by one to try again.
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [tab, setTab] = useState<(typeof tabs)[number]>('Chat')
  // Which way the tab content slides: 1 when moving right, -1 when moving left.
  const [tabDirection, setTabDirection] = useState(1)
  const [ended, setEnded] = useState(false)
  const [blocking, setBlocking] = useState(false)
  // True while the "Block this person?" sheet is open.
  const [confirmBlock, setConfirmBlock] = useState(false)
  // True while the "Report this person?" sheet is open.
  const [confirmReport, setConfirmReport] = useState(false)
  const reduce = useReducedMotion()
  const router = useRouter()
  const otherId = match?.otherUser.id
  // If either person blocks, the chat closes right away on both phones.
  useEffect(() => {
    if (!otherId) return
    const socket = getSocket()
    // Close the chat if the block involves the other person.
    const onBlocked = ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
      if (blockerId === otherId || blockedId === otherId) setEnded(true)
    }
    socket.on('blocked', onBlocked)
    return () => {
      socket.off('blocked', onBlocked)
    }
  }, [otherId])
  // Runs after the user confirms in the sheet: block the other person, then go back to the matches list.
  async function block() {
    if (!match || blocking) return
    setBlocking(true)
    try {
      await blockUser(match.otherUser.id)
      router.push('/matches')
    } catch {
      setBlocking(false)
    }
  }
  // Find this match in the user's match list. A slow network or a server that is still waking up is not the
  // same as "this match does not exist", so we try three times and then offer a retry instead of a 404.
  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadFailed(false)
    void (async () => {
      for (let attempt = 1; attempt <= 3 && active; attempt++) {
        try {
          const items = (await getMatches()) as Match[]
          if (active) setMatch(items.find((item) => item.matchId === matchId) ?? null)
          break
        } catch {
          if (attempt === 3 && active) setLoadFailed(true)
          else await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
        }
      }
      if (active) setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [matchId, loadAttempt])
  // Shown after a block closed the conversation. This early return comes after every hook on purpose,
  // because React needs the same hooks to run in the same order on every render.
  // The card swings shut from the top like a door closing, then settles.
  if (ended)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-5 py-24 text-center">
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.55, y: -16 }}
          animate={{ opacity: 1, scaleY: 1, y: 0 }}
          transition={spring.soft}
          style={{ originY: 0 }}
          className="mx-auto max-w-md border-2 border-[#111] bg-[#f4efe6] p-10 shadow-[8px_8px_0_#111]"
        >
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">Conversation closed</p>
          <h1 className="mt-4 font-display text-5xl leading-none">This chat is no longer available.</h1>
          <Link
            href="/matches"
            className="mt-7 inline-flex border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-[10px] font-bold uppercase text-white shadow-[3px_3px_0_#111]"
          >
            Back to matches
          </Link>
        </motion.div>
      </main>
    )
  // Loading state.
  if (loading)
    return (
      // Placeholders in the shape of the real page: header, tabs and the chat box
      <main className="mx-auto min-h-screen max-w-6xl px-5 pb-8 pt-8 md:px-8 md:pt-12" role="status" aria-busy="true">
        <span className="sr-only">Opening your conversation</span>
        <Skeleton className="h-4 w-28 rounded" />
        <div className="mt-8 flex items-center gap-4 border-b-2 border-[#111]/15 pb-6">
          <Skeleton className="size-20 shrink-0 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-3 w-32 rounded" />
            <Skeleton className="h-10 w-64 max-w-full rounded" />
          </div>
        </div>
        <div className="mt-6 flex gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-28 rounded" />
          ))}
        </div>
        <Skeleton className="mt-8 h-[50dvh] w-full rounded" />
      </main>
    )
  // The list could not be loaded (network trouble or the server waking up): offer a retry, not a 404.
  if (loadFailed)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-5 py-24 text-center">
        <div className="mx-auto max-w-md border-2 border-[#111] bg-white p-10 shadow-[8px_8px_0_#111]">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">Connection trouble</p>
          <h1 className="mt-4 font-display text-4xl leading-none">Could not open this chat.</h1>
          <p className="mt-3 text-sm text-[#111]/65">Your match is safe. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => setLoadAttempt((n) => n + 1)}
            className="mt-7 inline-flex border-2 border-[#111] bg-[#c8ff3d] px-5 py-3 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111]"
          >
            Try again
          </button>
        </div>
      </main>
    )
  // The match was not found, for example because it was removed.
  if (!match)
    return (
      <main className="mx-auto min-h-screen max-w-3xl px-5 py-24 text-center">
        <div className="mx-auto max-w-md border-2 border-[#111] bg-[#c8ff3d] p-10 shadow-[8px_8px_0_#111]">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">
            404 / flatmate not found
          </p>
          <h1 className="mt-4 font-display text-6xl leading-none">Not this one.</h1>
          <p className="mt-4 text-sm">
            This match may have moved on. There are plenty more good humans out there.
          </p>
          <Link
            href="/matches"
            className="mt-7 inline-flex border-2 border-[#111] bg-[#ff4d2e] px-5 py-3 font-mono text-[10px] font-bold uppercase text-white shadow-[3px_3px_0_#111]"
          >
            Back to matches
          </Link>
        </div>
      </main>
    )
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-3 pb-4 pt-4 sm:px-5 md:px-8 md:pb-8 md:pt-12">
      {/* Back link */}
      <Link
        href="/matches"
        className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest"
      >
        <ArrowLeft size={16} /> All matches
      </Link>
      {/* Header: avatar, name, score and Block button. The avatar and name rise in one after the other. */}
      <motion.div
        className="mt-3 flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#111] pb-3 md:mt-8 md:gap-5 md:pb-6"
        variants={stagger(0.08)}
        initial="hidden"
        animate="show"
      >
        <div className="flex min-w-0 items-center gap-3 md:gap-4">
          <motion.div variants={reduce ? fade : rise} className="shrink-0">
            <Avatar
              src={match.otherUser.avatar}
              seed={match.otherUser.id}
              gender={match.otherUser.gender}
              name={match.otherUser.name}
              className="size-12 rounded-xl border-2 border-[#111] bg-[#c8ff3d] md:size-20 md:rounded-2xl"
            />
          </motion.div>
          <motion.div variants={reduce ? fade : rise} className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ff4d2e]">
              {match.otherUser.occupation} / {match.otherUser.city}
            </p>
            <h1 className="mt-1 truncate font-display text-3xl leading-none sm:text-5xl md:mt-2 md:text-6xl">
              {match.otherUser.name}
              <span className="text-[#ff4d2e]">.</span>
            </h1>
          </motion.div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* The match badge pops in last. */}
          <motion.div
            variants={reduce ? fade : pop}
            className="flex items-center gap-2 border-2 border-[#111] bg-[#c8ff3d] px-3 py-2 font-mono text-[10px] font-black uppercase md:px-4 md:py-3"
          >
            <Sparkles size={16} /> {match.score}% match
          </motion.div>
          <button
            type="button"
            onClick={() => setConfirmBlock(true)}
            disabled={blocking}
            className="flex items-center gap-2 border-2 border-[#111] bg-white px-3 py-2 font-mono text-[10px] font-black uppercase transition md:px-4 md:py-3 hover:bg-[#111] hover:text-white disabled:opacity-50"
          >
            {blocking ? <Spinner /> : <Ban size={15} />} {blocking ? 'Blocking…' : 'Block'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmReport(true)}
            disabled={blocking}
            className="flex items-center gap-2 border-2 border-[#111] bg-white px-3 py-2 md:px-4 md:py-3 font-mono text-[10px] font-black uppercase text-[#a32f1d] transition hover:bg-[#a32f1d] hover:text-white disabled:opacity-50"
          >
            <Flag size={15} /> Report
          </button>
        </div>
      </motion.div>
      {/* Asks "are you sure?" before blocking. Cancel is ignored while the block is running. */}
      <ConfirmSheet
        open={confirmBlock}
        title={`Block ${match.otherUser.name.split(' ')[0]}?`}
        body="They won't be able to see or message you. You can unblock anytime from your profile."
        confirmLabel="Block"
        busyLabel="Blocking…"
        busy={blocking}
        tone="danger"
        onConfirm={() => void block()}
        onCancel={() => {
          if (!blocking) setConfirmBlock(false)
        }}
      />
      {/* Report also blocks, so the person can't keep messaging while we review. */}
      <ConfirmSheet
        open={confirmReport}
        title={`Report ${match.otherUser.name.split(' ')[0]}?`}
        body="Our team will review this profile. We'll also block them, so they can't see or message you."
        confirmLabel="Report & block"
        busyLabel="Reporting…"
        busy={blocking}
        tone="danger"
        onConfirm={async () => {
          if (otherId) await reportUser(otherId, 'Reported from chat').catch(() => undefined)
          setConfirmReport(false)
          await block()
        }}
        onCancel={() => {
          if (!blocking) setConfirmReport(false)
        }}
      />
      {/* Tabs. The black active block slides to the tab you pick. */}
      <div className="mt-3 flex gap-1 border-b-2 border-[#111] md:mt-6">
        {tabs.map((item) => (
          <button
            key={item}
            onClick={() => {
              setTabDirection(tabs.indexOf(item) >= tabs.indexOf(tab) ? 1 : -1)
              setTab(item)
            }}
            className={`relative border-2 border-b-0 border-[#111] px-4 py-3 font-mono text-[10px] font-bold uppercase transition-colors ${tab === item ? 'text-white' : 'bg-transparent'}`}
          >
            {tab === item && (
              <motion.span
                layoutId="match-tab-indicator"
                className="absolute inset-0 bg-[#111]"
                transition={reduce ? { duration: 0 } : spring.snappy}
              />
            )}
            <span className="relative">{item}</span>
          </button>
        ))}
      </div>
      {/* Content of the active tab. It slides in from the direction of the tab you picked. */}
      <div className="mt-3 md:mt-8">
        <AnimatePresence mode="wait" custom={tabDirection} initial={false}>
          <motion.div
            key={tab}
            custom={tabDirection}
            variants={reduce ? fade : tabSlide}
            initial={reduce ? 'hidden' : 'enter'}
            animate={reduce ? 'show' : 'center'}
            exit={reduce ? 'hidden' : 'exit'}
          >
            {tab === 'Chat' && <ChatTab matchId={matchId} name={match.otherUser.name} />}
            {tab === 'Compatibility' && <CompatibilityTab matchId={matchId} />}
            {tab === 'Agreement' && (
              <AgreementTab matchId={matchId} otherUserId={match.otherUser.id} them={match.otherUser} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  )
}
