'use client'

// The frame around every signed in page: top navbar on desktop, bottom tab bar on mobile,
// smooth scrolling, and the auth gate that guards the page content.

import { useReducedMotion } from 'framer-motion'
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
  const { data, mutate } = useSWR(
    user ? ['match-count', user.id] : null,
    // Matches with something new to read (a fresh match says hi within seconds), shown as a red badge.
    async () => (await getMatches()).filter((m: { unreadCount?: number }) => (m.unreadCount ?? 0) > 0).length,
    { refreshInterval: 30000 },
  )
  // Refresh the count whenever a match is made, or someone is blocked or unblocked.
  useEffect(() => {
    if (!user) return
    const socket = getSocket()
    const refresh = () => {
      void mutate()
    }
    const events = ['match', 'message', 'read', 'blocked', 'unblocked']
    for (const event of events) socket.on(event, refresh)
    return () => {
      for (const event of events) socket.off(event, refresh)
    }
  }, [user, mutate])
  // Opening or leaving a chat marks messages read, so re-count when the page changes.
  const pathname = usePathname()
  useEffect(() => {
    if (user) void mutate()
  }, [pathname, user, mutate])
  return user ? (data ?? 0) : 0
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

/** Desktop top bar with the logo, the Discover and Matches links, and the auth button. */
function Navbar() {
  const pathname = usePathname()
  const matchCount = useMatchCount()
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between border-b border-[#111]/15 px-4 py-3 sm:px-5 md:px-8 md:py-5">
      <Link href="/" className="font-display text-3xl font-extrabold tracking-[-.08em]">
        flat<span className="text-[#ff4d2e]">fit</span>
        <sup className="ml-1 align-top font-mono text-[9px] tracking-normal">IN</sup>
      </Link>
      {/* Links are hidden on mobile, where the bottom tab bar takes over */}
      <nav className="hidden items-center gap-7 md:flex">
        {tabs.slice(0, 2).map((tab) => (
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
function TabBar() {
  const pathname = usePathname()
  const matchCount = useMatchCount()
  if (pathname.startsWith('/onboarding')) return null
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-3 border-t-2 border-[#111] bg-[#f4efe6] pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(({ label, href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex flex-col items-center gap-1 py-3 font-mono text-[9px] uppercase tracking-wider ${
            pathname.startsWith(href) ? 'text-[#ff4d2e]' : ''
          }`}
        >
          <span className="relative">
            <Icon size={18} strokeWidth={2.5} />
            {href === '/matches' && <CountBadge count={matchCount} className="absolute -right-3 -top-2" />}
          </span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}

/** Page layout used by all app routes: navbar, guarded page content, and mobile tab bar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  // Turn on Lenis smooth scrolling, unless the user prefers reduced motion.
  useEffect(() => {
    if (reduce) return
    const lenis = new Lenis({ duration: 1.1 })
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
  // Page transitions and their sound live only in app/template.tsx. A second animated wrapper here played the
  // sound twice and left a permanent CSS perspective, which breaks position:fixed overlays (match popup, paywall).
  return (
    <div className="min-h-screen overflow-x-hidden">
      <Navbar />
      <main>
        <AuthGate>{children}</AuthGate>
      </main>
      {/* Live "match request from ..." pop-up, on every page */}
      <MatchRequests />
      <TabBar />
    </div>
  )
}
