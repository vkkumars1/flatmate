'use client'
/**
 * Marketing home page. It is a stack of sections: hero, problem strip, how it works,
 * compatibility teaser, safety, pricing, FAQ and footer.
 * Most sections fade in as they scroll into view. The floating stickers and the scroll hint
 * stay still for users who prefer reduced motion.
 */

import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  LockKeyhole,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

// Bad flatmate moments that scroll across the red strip.
const nightmares = [
  'Parties at 2 AM',
  'Dishes wash themselves',
  '11-month agreement, 1 bad flatmate',
  'Mystery stains',
  'The rent is always “tomorrow”',
]
// The four steps shown in "How it works".
const steps = [
  {
    label: 'Profile',
    title: 'Say how you actually live.',
    copy: 'Sleep times, spice levels, cleaning energy. The real stuff.',
    icon: UserRound,
  },
  {
    label: 'Match',
    title: 'Meet your compatibility score.',
    copy: 'A smarter shortlist built around your habits, not your height.',
    icon: Sparkles,
  },
  {
    label: 'Chat',
    title: 'Skip the small talk.',
    copy: 'Start with the questions that make moving in feel easy.',
    icon: MessageCircle,
  },
  {
    label: 'Meet',
    title: 'Make it real, safely.',
    copy: 'Meet in public, verify first, and find your next home.',
    icon: Video,
  },
]
// FAQ entries as [question, answer].
const faqs = [
  ['Is FlatFit free?', 'Yes. You can build a profile, discover people, and start chatting for free.'],
  [
    'How do you calculate compatibility?',
    'We compare the everyday habits that make a home work: sleep, cleanliness, guests, pets, food, and more.',
  ],
  [
    'Is my address visible?',
    'Never before a match. Your exact address stays hidden until you choose to share it.',
  ],
  [
    'What cities are supported?',
    'FlatFit is starting in India’s biggest rental hubs, with more cities opening soon.',
  ],
]

/**
 * Fades and slides its children up the first time they scroll into view.
 */
function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Call-to-action link that leans a little toward the mouse.
 * A spring makes the movement smooth.
 */
function MagneticButton({
  children,
  href,
  tomato = false,
}: {
  children: React.ReactNode
  href: string
  tomato?: boolean
}) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 300, damping: 18 })
  const sy = useSpring(y, { stiffness: 300, damping: 18 })
  return (
    <motion.div
      style={{ x: sx, y: sy }}
      onMouseMove={(e) => {
        // Move 15% of the way from the button's center toward the mouse.
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - (r.left + r.width / 2)) * 0.15)
        y.set((e.clientY - (r.top + r.height / 2)) * 0.15)
      }}
      onMouseLeave={() => {
        // Snap back to the center when the mouse leaves.
        x.set(0)
        y.set(0)
      }}
    >
      <Link
        href={href}
        className={`inline-flex items-center gap-2 border-2 border-[#111] px-5 py-4 font-mono text-[10px] font-bold uppercase shadow-[5px_5px_0_#111] transition-all hover:shadow-[2px_2px_0_#111] ${tomato ? 'bg-[#ff4d2e] text-white' : 'bg-[#c8ff3d] text-[#111]'}`}
      >
        {children}
        <ArrowUpRight size={15} />
      </Link>
    </motion.div>
  )
}

/**
 * Small tilted label that floats in the hero.
 */
function Sticker({
  children,
  className = '',
  color = 'bg-white',
}: {
  children: React.ReactNode
  className?: string
  color?: string
}) {
  return (
    <div
      className={`hero-sticker absolute border-2 border-[#111] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[4px_4px_0_#111] ${color} ${className}`}
    >
      {children}
    </div>
  )
}

/**
 * Top section: big headline, intro text, main buttons and floating stickers.
 */
function Hero() {
  // If the user prefers less motion, we hide the bouncing scroll hint.
  const reduce = useReducedMotion()
  return (
    <section className="relative mx-auto flex min-h-[calc(100vh-88px)] max-w-7xl flex-col justify-center overflow-hidden px-5 pb-24 pt-14 md:px-8 md:pt-20">
      {/* Floating habit stickers */}
      <Sticker
        color="bg-[#c8ff3d]"
        className="right-[7%] top-[14%] rotate-6 motion-safe:animate-[float_4s_ease-in-out_infinite]"
      >
        No smoking
      </Sticker>
      <Sticker
        color="bg-[#bfe3ff]"
        className="right-[18%] top-[28%] -rotate-6 motion-safe:animate-[float_5s_ease-in-out_infinite_reverse]"
      >
        Night owl
      </Sticker>
      <Sticker color="bg-[#ff4d2e] text-white" className="right-[5%] top-[52%] rotate-3">
        Dishes done
      </Sticker>
      <Sticker color="bg-white" className="right-[28%] top-[67%] -rotate-3">
        Pet friendly
      </Sticker>
      {/* Eyebrow, headline and intro */}
      <Reveal>
        <p className="mb-6 inline-block rotate-[-2deg] border-2 border-[#111] bg-[#bfe3ff] px-3 py-2 font-mono text-[10px] font-bold uppercase shadow-[4px_4px_0_#111]">
          Flatmates, but make it fit
        </p>
      </Reveal>
      <Reveal delay={0.06}>
        <h1 className="max-w-5xl font-display text-[clamp(4.2rem,12vw,10.5rem)] font-extrabold leading-[.8] tracking-[-.1em]">
          Don&apos;t adopt a{' '}
          <span className="font-serif font-normal italic text-[#ff4d2e]">full-grown child</span>.
        </h1>
      </Reveal>
      <Reveal delay={0.12}>
        <p className="mt-8 max-w-lg text-lg leading-relaxed text-[#111]/70 md:text-xl">
          Find a flatmate who matches your habits, budget, and very specific opinions about leaving the fan
          on.
        </p>
      </Reveal>
      {/* Main buttons */}
      <Reveal delay={0.18}>
        <div className="mt-9 flex flex-wrap items-center gap-5">
          <MagneticButton href="/onboarding" tomato>
            Find my flatmate
          </MagneticButton>
          <Link
            href="/discover"
            className="font-mono text-[10px] font-bold uppercase underline decoration-2 underline-offset-4 hover:text-[#ff4d2e]"
          >
            Try demo →
          </Link>
        </div>
      </Reveal>
      {/* Scroll hint */}
      {!reduce && (
        <motion.div
          className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 font-mono text-[9px] uppercase tracking-[.25em] md:block"
          animate={{ y: [0, 7, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          Scroll to fit ↓
        </motion.div>
      )}
    </section>
  )
}

/**
 * Red strip with a scrolling row of flatmate horror stories.
 * The list is doubled so the loop has no visible gap.
 */
function ProblemStrip() {
  return (
    <section className="overflow-hidden border-y-2 border-[#111] bg-[#ff4d2e] py-5 text-white">
      <div className="marquee flex w-max gap-4">
        {[...nightmares, ...nightmares].map((item, i) => (
          <div
            key={`${item}-${i}`}
            className={`whitespace-nowrap border-2 border-[#111] bg-[#f4efe6] px-4 py-3 font-display text-lg font-bold text-[#111] shadow-[4px_4px_0_#111] ${i % 2 ? 'rotate-2' : '-rotate-2'}`}
          >
            {item}
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * "How it works" section. As the user scrolls, the phone mockup moves through the four steps.
 * Clicking a step also selects it.
 */
function HowItWorks() {
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.2 })
  // While the section is on screen, turn the scroll position inside it into a step from 0 to 3.
  useEffect(() => {
    if (!inView) return
    // How far through the section we are, from 0 to just under 1.
    const onScroll = () => {
      const progress = Math.min(
        0.999,
        Math.max(
          0,
          (window.scrollY - (ref.current?.offsetTop ?? 0) + window.innerHeight * 0.3) /
            ((ref.current?.offsetHeight ?? 1) - window.innerHeight * 0.55),
        ),
      )
      setActive(Math.min(3, Math.floor(progress * 4)))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [inView])
  const step = steps[active]
  const Icon = step.icon
  return (
    <section
      ref={ref}
      className="relative border-t-2 border-[#111] bg-[#bfe3ff] px-5 py-24 md:min-h-[170vh] md:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">02 / How it works</p>
          <h2 className="mt-4 max-w-2xl font-display text-5xl font-extrabold leading-[.9] tracking-[-.07em] md:text-8xl">
            The right fit is a <span className="font-serif font-normal italic">feeling.</span>
          </h2>
        </Reveal>
        <div className="mt-16 grid gap-10 md:sticky md:top-24 md:grid-cols-[1fr_280px_1fr] md:items-center">
          {/* Step list */}
          <div className="space-y-8">
            {steps.map((s, i) => (
              <button
                key={s.label}
                onClick={() => setActive(i)}
                className={`block text-left transition-opacity ${active === i ? 'opacity-100' : 'opacity-35 hover:opacity-70'}`}
              >
                <span className="font-mono text-[10px] uppercase">
                  0{i + 1} / {s.label}
                </span>
                <p className="mt-2 font-display text-3xl font-bold tracking-[-.04em]">{s.title}</p>
              </button>
            ))}
          </div>
          {/* Phone mockup for the current step */}
          <motion.div
            key={step.label}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mx-auto flex h-[430px] w-[230px] flex-col rounded-[32px] border-[7px] border-[#111] bg-[#f4efe6] p-3 shadow-[10px_10px_0_#111]"
          >
            <div className="mx-auto mb-5 h-2 w-20 rounded-full bg-[#111]" />
            <div className="flex flex-1 flex-col justify-between border-2 border-[#111] bg-[#c8ff3d] p-4">
              <div>
                <div className="flex items-center justify-between font-mono text-[9px] font-bold uppercase">
                  <span>flatfit</span>
                  <span>9:41</span>
                </div>
                <div className="mt-10 flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#111] bg-[#ff4d2e] text-white">
                  <Icon size={32} />
                </div>
                <p className="mt-8 font-display text-4xl font-bold leading-[.9]">
                  {step.label}
                  <br />
                  <span className="font-serif font-normal italic">mode.</span>
                </p>
              </div>
              <div className="border-t-2 border-[#111] pt-3 font-mono text-[9px] uppercase">{step.copy}</div>
            </div>
          </motion.div>
          {/* Side note */}
          <div className="hidden border-l-2 border-[#111] pl-8 md:block">
            <p className="font-mono text-[10px] font-bold uppercase">The good stuff</p>
            <p className="mt-5 text-xl leading-relaxed">
              No endless swiping. Just the signals that make sharing a home feel natural.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Compatibility teaser. When the section comes into view, a score counts up to 92%.
 */
function Compatibility() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true })
  const score = useMotionValue(0)
  const rounded = useTransform(score, (v) => `${Math.round(v)}%`)
  // Animate the number once, frame by frame. The stop flag ends the loop if the section unmounts.
  useEffect(() => {
    if (inView) {
      const controls = { stop: false }
      let start = performance.now()
      // One animation frame. It eases out, so the count slows down near the end.
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / 1100)
        score.set(92 * (1 - Math.pow(1 - progress, 3)))
        if (progress < 1 && !controls.stop) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      return () => {
        controls.stop = true
      }
    }
  }, [inView, score])
  return (
    <section ref={ref} className="border-t-2 border-[#111] px-5 py-24 md:px-8">
      <div className="mx-auto grid max-w-7xl items-center gap-14 md:grid-cols-2">
        <Reveal>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">
            03 / Compatibility teaser
          </p>
          <h2 className="mt-4 max-w-xl font-display text-5xl font-extrabold leading-[.9] tracking-[-.07em] md:text-7xl">
            Roommates, <span className="font-serif font-normal italic text-[#ff4d2e]">not</span> randoms.
          </h2>
          <p className="mt-7 max-w-md text-lg leading-relaxed text-[#111]/70">
            A score built from the tiny details that become the big details when you share a kitchen.
          </p>
        </Reveal>
        {/* Score circle and example reasons */}
        <Reveal delay={0.1}>
          <div className="relative mx-auto flex max-w-sm flex-col items-center">
            <motion.div className="flex h-64 w-64 items-center justify-center rounded-full border-2 border-[#111] bg-[#c8ff3d] shadow-[8px_8px_0_#111]">
              <motion.span
                className="font-display text-8xl font-extrabold tracking-[-.1em]"
                style={{ color: '#111' }}
              >
                {rounded}
              </motion.span>
            </motion.div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <span className="border-2 border-[#111] bg-[#c8ff3d] px-3 py-2 font-mono text-[10px] font-bold uppercase">
                <Check size={12} className="mr-1 inline" /> Both sleep before 11
              </span>
              <span className="border-2 border-[#111] bg-[#ff4d2e] px-3 py-2 font-mono text-[10px] font-bold uppercase text-white">
                <X size={12} className="mr-1 inline" /> You smoke, they don&apos;t
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/**
 * Dark section that lists the safety features.
 */
function Safety() {
  // Each card is [label, icon].
  const cards = [
    ['Phone check', Smartphone],
    ['Same-gender matching', ShieldCheck],
    ['Address hidden until match', LockKeyhole],
    ['Report and block', X],
  ] as const
  return (
    <section className="border-t-2 border-[#111] bg-[#111] px-5 py-24 text-[#f4efe6] md:px-8">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-[#c8ff3d]">
            04 / Safety first
          </p>
          <h2 className="mt-4 max-w-3xl font-display text-5xl font-extrabold leading-[.88] tracking-[-.07em] md:text-8xl">
            Good vibes need <span className="font-serif font-normal italic text-[#ff4d2e]">guardrails.</span>
          </h2>
        </Reveal>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(([label, Icon], i) => (
            <Reveal key={label} delay={i * 0.06}>
              <div
                className={`h-full border-2 border-[#f4efe6] p-5 ${i === 1 ? 'rotate-2 bg-[#bfe3ff] text-[#111]' : i === 2 ? '-rotate-2 bg-[#c8ff3d] text-[#111]' : 'bg-[#111]'}`}
              >
                <Icon size={28} />
                <p className="mt-16 font-display text-2xl font-bold leading-none">{label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/**
 * Pricing preview with three plans. Each card links to the full pricing page.
 */
function Pricing() {
  return (
    <section className="border-t-2 border-[#111] px-5 py-24 md:px-8">
      <div className="mx-auto max-w-7xl">
        <Reveal>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">05 / Plans that fit</p>
          <h2 className="mt-4 font-display text-5xl font-extrabold tracking-[-.07em] md:text-7xl">
            Start free. <span className="font-serif font-normal italic text-[#ff4d2e]">Fit better.</span>
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {/* Plans as [name, price, tagline, description] */}
          {[
            ['Free', '₹0', '10 swipes a day', 'Build your profile, swipe, match and chat'],
            ['Swipe Pack', '₹199', '+40 swipes', 'Extra swipes that never expire, plus a Verified badge'],
            ['Unlimited', '₹299', '30 days', 'Swipe as much as you like, top of the discover stack'],
          ].map(([name, price, sub, copy], i) => (
            <Reveal key={name} delay={i * 0.06}>
              <Link
                href="/pricing"
                className={`group block border-2 border-[#111] p-6 shadow-[6px_6px_0_#111] transition-transform hover:-translate-y-1 ${i === 1 ? 'bg-[#ff4d2e] text-white' : i === 2 ? 'bg-[#bfe3ff]' : 'bg-[#c8ff3d]'}`}
              >
                <div className="flex items-start justify-between">
                  <p className="font-mono text-[10px] font-bold uppercase">{name}</p>
                  <ArrowUpRight className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                </div>
                <p className="mt-10 font-display text-5xl font-extrabold tracking-[-.08em]">{price}</p>
                <p className="mt-5 font-bold">{sub}</p>
                <p className="mt-2 max-w-xs text-sm opacity-70">{copy}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/**
 * FAQ accordion. Only one answer is open at a time, and the first one starts open.
 */
function FAQ() {
  const [open, setOpen] = useState(0)
  return (
    <section className="border-t-2 border-[#111] bg-[#bfe3ff] px-5 py-24 md:px-8">
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[.7fr_1.3fr]">
        <Reveal>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em]">06 / FAQ</p>
          <h2 className="mt-4 font-display text-5xl font-extrabold leading-[.9] tracking-[-.07em] md:text-7xl">
            Questions,
            <br />
            <span className="font-serif font-normal italic">answered.</span>
          </h2>
        </Reveal>
        <div>
          {faqs.map(([question, answer], i) => (
            <div key={question} className="border-t-2 border-[#111]">
              <button
                onClick={() => setOpen(open === i ? -1 : i)}
                className="flex w-full items-center justify-between py-5 text-left font-display text-2xl font-bold tracking-[-.03em]"
              >
                <span>{question}</span>
                <ChevronDown className={`transition-transform ${open === i ? 'rotate-180' : ''}`} />
              </button>
              <motion.div
                initial={false}
                animate={{ height: open === i ? 'auto' : 0, opacity: open === i ? 1 : 0 }}
                className="overflow-hidden"
              >
                <p className="max-w-xl pb-5 text-base leading-relaxed">{answer}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/**
 * Footer with a last call to action and a big wordmark.
 */
function Footer() {
  return (
    <footer className="border-t-2 border-[#111] px-5 pb-10 pt-20 md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.18em]">FlatFit / India</p>
            <p className="mt-4 max-w-sm text-lg">A better home starts with a better match.</p>
          </div>
          <Link
            href="/onboarding"
            className="border-2 border-[#111] bg-[#c8ff3d] px-5 py-4 font-mono text-[10px] font-bold uppercase shadow-[5px_5px_0_#111]"
          >
            Find your fit →
          </Link>
        </div>
        <p className="wordmark mt-20 select-none text-center font-display text-[clamp(5rem,19vw,18rem)] font-extrabold uppercase leading-[.72] tracking-[-.12em]">
          FLATFIT
        </p>
        <div className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-3 border-t-2 border-[#111] pt-4 font-mono text-[9px] uppercase">
          <span>© 2026 FlatFit</span>
          <span className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/flatmates" className="hover:underline">
              Cities
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
            <Link href="/refund" className="hover:underline">
              Refunds
            </Link>
            <Link href="/shipping" className="hover:underline">
              Shipping
            </Link>
            <Link href="/contact" className="hover:underline">
              Contact
            </Link>
          </span>
          <span>Made for better Mondays</span>
        </div>
      </div>
    </footer>
  )
}

/**
 * The marketing home page. Each section is its own component, in page order.
 */
export function LandingPage() {
  return (
    <>
      <Hero />
      <ProblemStrip />
      <HowItWorks />
      <Compatibility />
      <Safety />
      <Pricing />
      <FAQ />
      <Footer />
    </>
  )
}
