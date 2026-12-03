'use client'

// The frame around every signed in page: top navbar on desktop, bottom tab bar on mobile,
// smooth scrolling, and the auth gate that guards the page content.

import { motion, useReducedMotion } from 'framer-motion'
import useSWR from 'swr'
import Lenis from 'lenis'
import { Compass, Heart, UserRound, LogOut } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { getMatches } from '@/lib/mock-api'
import { getSocket } from '@/lib/socket'
import { AuthGate } from './auth-gate'
import { MatchRequests } from './match-requests'
import { AppPrompts } from './app-prompts'
import { useAuthStore } from '@/store/auth'
import { logout } from '@/lib/auth-api'

// Main navigation links, shared by the desktop navbar and the mobile tab bar.
const tabs = [
  { label: 'Discover', href: '/discover', icon: Compass },
  { label: 'Matches', href: '/matches', icon: Heart },
  { label: 'Profile', href: '/profile', icon: UserRound },
]

/** Live match count for the Matches tab badge. It refetches on socket match, block and unblock events. */
function useMatchCount() {
  const user = useAuthStore((s) => s.user)
  // Same cache key as the Matches page, so the list and the badge share one request instead of two.
  const { data, mutate } = useSWR(user ? ['matches'] : null, () => getMatches(), {
    refreshInterval: 30000,
    dedupingInterval: 1500,
  })
  // Refresh the count whenever a match is made, or someone is blocked or unblocked.
  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    // A burst of events (a reply, then a read receipt) becomes one refetch.
    let timer = 0
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void mutate(), 800)
    }
    const events = ['match', 'message', 'read', 'blocked', 'unblocked']
    for (const event of events) socket.on(event, refresh)
    return () => {
      window.clearTimeout(timer)
      for (const event of events) socket.off(event, refresh)
    }
  }, [user, mutate])
  // Opening or leaving a chat marks messages read, so re-count when the page changes.
  const pathname = usePathname()
  useEffect(() => {
    if (user) void mutate()
  }, [pathname, user, mutate])
  // Matches with something new to read (a fresh match says hi within seconds), shown as a red badge.
  return user ? (data ?? []).filter((m: { unreadCount?: number }) => (m.unreadCount ?? 0) > 0).length : 0
}

/** Small red badge with the match count. Hidden when the count is zero, capped at 99+. */
function CountBadge({ count, className = 'relative' }: { count: number; className?: string }) {
  if (!count) return null
  return (
    <span
      aria-label={`${count} new`}
      className={`isolate grid min-w-[18px] place-items-center rounded-full border-2 border-[#111] bg-[#ff4d2e] px-1 font-mono text-[9px] font-black leading-[14px] text-white ${className}`}
    >
      {/* A soft red pulse so a new match catches the eye */}
      <span aria-hidden="true" className="absolute inset-0 -z-10 animate-ping rounded-full bg-[#ff4d2e]/60" />
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** Log out button when signed in, or a Sign in link when not. */
function AuthButton() {
  const user = useAuthStore((s) => s.user)
  // Ends the session everywhere, wipes this browser, and reloads on the landing page.
  async function handleLogout() {
    await logout()
  }
  if (user) {
    return (
      <button
        onClick={handleLogout}
        className="inline-flex items-center gap-1.5 border-2 border-[#111] bg-[#c8ff3d] px-4 py-2 font-mono text-[10px] font-bold uppercase shadow-[3px_3px_0_#111] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
      >
        <LogOut size={12} strokeWidth={3} />
        Logout
      </button>
    )
  }
  return (
    <Link
      href="/onboarding"
      className="border-2 border-[#111] bg-[#ff4d2e] px-4 py-2 font-mono text-[10px] font-bold uppercase text-white shadow-[3px_3px_0_#111] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
    >
      Sign in
    </Link>
  )
}

/** Desktop top bar with the logo, the Discover, Matches and Profile links, and the auth button. */
function Navbar({ matchCount }: { matchCount: number }) {
  const pathname = usePathname()
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-[#111]/15 px-4 py-3 sm:px-5 md:px-8 md:py-5">
      <Link href="/" className="font-display text-3xl font-extrabold tracking-[-.08em]">
        flat<span className="text-[#ff4d2e]">fit</span>
        <sup className="ml-1 align-top font-mono text-[9px] tracking-normal">IN</sup>
      </Link>
      {/* Links are hidden on mobile, where the bottom tab bar takes over */}
      <nav className="hidden items-center gap-7 md:flex">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`relative py-2 font-mono text-[10px] font-bold uppercase tracking-[.16em] transition-colors hover:text-[#ff4d2e] ${
              pathname.startsWith(tab.href)
                ? 'text-[#ff4d2e] after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:bg-[#ff4d2e]'
                : ''
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {tab.label}
              {tab.href === '/matches' && <CountBadge count={matchCount} />}
            </span>
          </Link>
        ))}
        <AuthButton />
      </nav>
    </header>
  )
}

/** Mobile bottom tab bar. Hidden during onboarding so the user can focus on the steps. */
function TabBar({ matchCount }: { matchCount: number }) {
  const pathname = usePathname()
  if (pathname.startsWith('/onboarding')) return null
  return (
    // A solid bar pinned to the bottom edge, like a native app. Its ::after "skirt" covers the strip below it
    // where iPhone Safari's floating toolbar lets page content show through.
    // A solid bar pinned to the bottom edge, like a native app. The page reserves exactly its height
    // (see AppShell), so content always ends above it and nothing scrolls underneath.
    <nav className="fixed inset-x-0 bottom-0 z-40 grid after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-[50vh] after:bg-[#f4efe6] h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-3 border-t-2 border-[#111] bg-[#f4efe6] pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(({ label, href, icon: Icon }) => {
        const active = pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 font-mono text-[9px] uppercase tracking-wider ${
              active ? 'text-[#ff4d2e]' : ''
            }`}
          >
            {/* The active tab gets a small bar on top that slides between tabs */}
            {active && (
              <motion.span
                layoutId="tab-indicator"
                aria-hidden="true"
                className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-[#ff4d2e]"
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
              />
            )}
            <span className="relative">
              <Icon size={18} strokeWidth={2.5} />
              {href === '/matches' && <CountBadge count={matchCount} className="absolute -right-3 -top-2" />}
            </span>
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

/** Page layout used by all app routes: navbar, guarded page content, and mobile tab bar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  // One badge count for both bars (it used to be two hooks, so every chat message refetched twice).
  const matchCount = useMatchCount()
  // Turn on Lenis smooth scrolling, unless the user prefers reduced motion.
  // Inner scroll areas (chat, filter list) scroll themselves. While an overlay marked data-scroll-lock is open,
  // Lenis steps aside and the page behind stays still (see globals.css).
  useEffect(() => {
    if (reduce) return
    const lenis = new Lenis({
      duration: 1.1,
      allowNestedScroll: true,
      prevent: () => !!document.querySelector('[data-scroll-lock]'),
    })
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [reduce])
  // The tab bar is hidden during onboarding, so no space is kept for it there.
  const showTabs = !usePathname().startsWith('/onboarding')
  // Page transitions and their sound live only in app/template.tsx. A second animated wrapper here played the
  // sound twice and left a permanent CSS perspective, which breaks position:fixed overlays (match popup, paywall).
  return (
    <div className="min-h-screen overflow-x-hidden">
      <Navbar matchCount={matchCount} />
      {/* On phones, leave room for the tab bar so the end of every page sits right above it */}
      <main className={showTabs ? 'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0' : ''}>
        <AuthGate>{children}</AuthGate>
      </main>
      {/* Live "match request from ..." pop-up, on every page */}
      <MatchRequests />
      {/* Install app and notification pop-ups */}
      <AppPrompts />
      <TabBar matchCount={matchCount} />
    </div>
  )
}
