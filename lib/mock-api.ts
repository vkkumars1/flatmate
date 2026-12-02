// All the app's backend calls for discover, matches, chat, profile, agreements and blocks.
// Each function has a demo branch that uses sample data saved in localStorage,
// so the app still works when no backend is set up.

import { mockMatches, mockUser } from './mocks'
import { api, isDemoMode } from './api'

// True when we should use demo data instead of calling the backend.
const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true' || isDemoMode()

// The demo user's profile, kept in memory and copied to localStorage.
let profileStore: Record<string, unknown> = {
  ...mockUser,
  bio: '',
  plan: 'FREE',
  phone: true,
  email: false,
  selfie: false,
}
// localStorage keys for demo data. The version suffix lets us change the shape later.
const DEMO_PROFILE_KEY = 'flatfit:demo-profile:v1'
const DEMO_SWIPES_KEY = 'flatfit:demo-swipes:v1'

// Waits a random short time so demo calls feel like real network calls.
const wait = (min = 300, max = 700) =>
  new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * (max - min + 1)) + min))

// Loads the saved demo profile on top of the defaults. Broken saved data is ignored.
function readDemoProfile() {
  if (typeof window === 'undefined') return profileStore
  try {
    profileStore = {
      ...profileStore,
      ...(JSON.parse(window.localStorage.getItem(DEMO_PROFILE_KEY) ?? '{}') as Record<string, unknown>),
    }
  } catch {
    return profileStore
  }
  return profileStore
}

// Merges changes into the demo profile and saves it.
function saveDemoProfile(data: Record<string, unknown>) {
  profileStore = { ...profileStore, ...data }
  if (typeof window !== 'undefined')
    window.localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profileStore))
}

// The ids of people already swiped on in demo mode.
function readDemoSwipes() {
  if (typeof window === 'undefined') return [] as string[]
  try {
    return JSON.parse(window.localStorage.getItem(DEMO_SWIPES_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

// One card in the discover stack, as sent by the backend.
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
  // This person already liked (or boosted) me, so a right swipe is an instant match.
  likedYou?: boolean
  boostedYou?: boolean
  // A demo flatmate (sample profile), not a real person.
  demo?: boolean
}

/**
 * The discover filter settings.
 * They are saved on the server with the profile, so they stay the same after a refresh or on another device.
 */
export type DiscoverFilters = {
  city?: string
  budget?: 'ANY' | '10-20' | '20-35' | '35+'
  dealBreaker?: 'NONE' | 'NO_SMOKING' | 'NO_PETS' | 'NO_PARTIES'
}

/** Saves the discover filters. In demo mode it just returns them. */
export async function saveFilters(filters: DiscoverFilters) {
  if (USE_MOCKS) return { filters }
  return api<{ filters: DiscoverFilters }>('/me/filters', { method: 'PUT', body: JSON.stringify(filters) })
}

/**
 * Loads a page of people to swipe on, starting after the given cursor.
 * The real backend also sends the filters, swipes left today and when the limit resets.
 * In demo mode it builds cards from the sample matches and skips anyone already swiped on.
 */
export async function getDiscover(cursor?: string) {
  if (USE_MOCKS) {
    await wait()
    const reasons = [
      ['Early risers', 'Tidy shared spaces', 'Move-in dates align'],
      ['Plant lovers', 'Quiet weeknights', 'Similar rent range'],
      ['Home cooks', 'Social but considerate', 'Same neighborhood'],
    ]
    const swipedUsers = new Set(readDemoSwipes())
    const items = mockMatches
      .filter((match) => !swipedUsers.has(match.id.replace('m_', 'u_')))
      .map((match, index) => ({
        userId: match.id.replace('m_', 'u_'),
        name: match.name,
        age: 26 + index,
        city: match.locality,
        photos: [],
        score: match.score,
        topReasons: reasons[index % reasons.length],
        lifestyleChips: match.tags.map((label, chipIndex) => ({ label, same: chipIndex === 0 })),
        budgetMin: 15000 + index * 3000,
        budgetMax: 28000 + index * 3000,
      }))
    return { items, nextCursor: cursor ? undefined : 'page-2' }
  }
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''
  return api<{
    items: DiscoverItem[]
    nextCursor?: string
    filters?: DiscoverFilters
    myCity?: string
    myGender?: string
    swipesLeft?: number | null
    // Swipes bought with a Swipe Pack that are still unused.
    bonusSwipes?: number
    resetsAt?: string | null
    dailyLimit?: number
    // Boosts left (2 free per 24 hours plus bought ones), when the next free one frees up, and the daily limit.
    boostsLeft?: number
    boostResetsAt?: string | null
    boostDailyLimit?: number
  }>(`/discover${qs}`)
}

/**
 * Records a like, pass or super like.
 * The backend tells us if it is a match and how many free swipes are left.
 * In demo mode every like is a match, and the swipe is saved so the card does not come back.
 */
export async function swipe(toUserId: string, action: 'like' | 'pass' | 'super') {
  if (USE_MOCKS) {
    await wait()
    if (typeof window !== 'undefined')
      window.localStorage.setItem(
        DEMO_SWIPES_KEY,
        JSON.stringify([...new Set([...readDemoSwipes(), toUserId])]),
      )
    const index = Number(toUserId.replace('u_', '')) - 1
    return {
      toUserId,
      action,
      matched: action !== 'pass',
      matchId: action !== 'pass' ? mockMatches[index]?.id : undefined,
    }
  }
  const result = await api<{
    matched: boolean
    matchId?: string
    // Every 10th swipe can create a demo match with someone else; this is that match.
    bonusMatch?: { matchId: string; userId: string } | null
    swipesLeft?: number | null
    bonusSwipes?: number
    // Boosts left after this swipe (free plus bought).
    boostsLeft?: number
  }>('/swipes', {
    method: 'POST',
    body: JSON.stringify({ toUserId, action: action.toUpperCase() }),
  })
  return { toUserId, action, ...result }
}

/**
 * Loads the user's matches for the matches list.
 * Missing fields from the backend get safe defaults so the UI never shows "null".
 */
export async function getMatches() {
  if (USE_MOCKS) {
    await wait()
    return mockMatches.map((match, index) => ({
      matchId: match.id,
      otherUser: {
        id: `u_${index + 1}`,
        name: match.name,
        gender: null as string | null,
        age: 26 + index,
        city: match.locality,
        occupation: ['Product designer', 'Architect', 'Brand strategist', 'Software engineer'][index % 4],
        avatar: '',
      },
      score: match.score,
      lastMessage: [
        'Your kitchen rules are a green flag.',
        'Want to compare move-in dates?',
        'I also believe in a quiet Sunday.',
        'That neighborhood sounds perfect.',
      ][index % 4],
      unreadCount: index === 0 ? 2 : index === 2 ? 1 : 0,
    }))
  }
  const result = await api<{
    items: Array<{
      matchId: string
      otherUser: {
        id: string
        name: string
        gender?: string | null
        age: number | null
        city: string | null
        occupation: string | null
        avatar: string | null
      }
      score: number
      lastMessage: { text?: string } | null
      unreadCount: number
    }>
    nextCursor?: string
  }>('/matches')
  return result.items.map((match) => ({
    ...match,
    otherUser: {
      ...match.otherUser,
      name: match.otherUser.name ?? 'Flatmate',
      city: match.otherUser.city ?? '',
      occupation: match.otherUser.occupation ?? '',
      avatar: match.otherUser.avatar ?? '',
    },
    lastMessage: match.lastMessage?.text ?? 'Say hello to your match',
  }))
}

// Demo chat messages are saved per match in localStorage.
const DEMO_MESSAGES_KEY = 'flatfit:demo-conversations:v1'
type DemoMessage = { id: string; matchId: string; senderId: string; text: string; createdAt: string }

// Reads saved demo messages for one match. Broken saved data gives an empty list.
function readDemoMessages(matchId: string): DemoMessage[] {
  if (typeof window === 'undefined') return []
  try {
    const saved = JSON.parse(window.localStorage.getItem(DEMO_MESSAGES_KEY) ?? '{}') as Record<
      string,
      DemoMessage[]
    >
    return saved[matchId] ?? []
  } catch {
    return []
  }
}

// Adds one demo message to its conversation and saves it.
// The first time, it starts from the seed conversation so the earlier messages are kept.
function writeDemoMessage(message: DemoMessage) {
  if (typeof window === 'undefined') return
  try {
    const saved = JSON.parse(window.localStorage.getItem(DEMO_MESSAGES_KEY) ?? '{}') as Record<
      string,
      DemoMessage[]
    >
    saved[message.matchId] = [
      ...(saved[message.matchId] ?? demoConversationSeeds[message.matchId] ?? []),
      message,
    ]
    window.localStorage.setItem(DEMO_MESSAGES_KEY, JSON.stringify(saved))
  } catch {
    throw new Error('This demo conversation could not be saved in this browser.')
  }
}

// Starter conversations so demo chats do not open empty.
const demoConversationSeeds: Record<string, DemoMessage[]> = {
  m_1: [
    {
      id: 'm_1-seed-1',
      matchId: 'm_1',
      senderId: 'u_1',
      text: 'Hey Aarav! That 94% compatibility score feels promising.',
      createdAt: '2026-11-15T09:18:00.000Z',
    },
    {
      id: 'm_1-seed-2',
      matchId: 'm_1',
      senderId: 'u_001',
      text: 'The early-riser and tidy-kitchen overlap is doing a lot of work.',
      createdAt: '2026-11-15T09:23:00.000Z',
    },
    {
      id: 'm_1-seed-3',
      matchId: 'm_1',
      senderId: 'u_1',
      text: 'Right? I usually make coffee around 7. Want to compare move-in dates?',
      createdAt: '2026-11-15T09:26:00.000Z',
    },
  ],
  m_2: [
    {
      id: 'm_2-seed-1',
      matchId: 'm_2',
      senderId: 'u_2',
      text: 'Hi! I saw you are into plants too. My balcony jungle is getting out of hand.',
      createdAt: '2026-11-14T16:05:00.000Z',
    },
    {
      id: 'm_2-seed-2',
      matchId: 'm_2',
      senderId: 'u_001',
      text: 'There is no such thing as too many plants. What do you grow?',
      createdAt: '2026-11-14T16:14:00.000Z',
    },
  ],
  m_3: [
    {
      id: 'm_3-seed-1',
      matchId: 'm_3',
      senderId: 'u_3',
      text: 'Hey! Your profile says you enjoy cooking. What is your signature weeknight meal?',
      createdAt: '2026-11-16T18:42:00.000Z',
    },
  ],
}

/** Loads the chat messages for a match. */
export async function getMessages(matchId: string) {
  if (USE_MOCKS) {
    await wait()
    const saved = readDemoMessages(matchId)
    return saved.length ? saved : (demoConversationSeeds[matchId] ?? [])
  }
  const result = await api<{ items: any[]; nextCursor?: string }>(
    `/matches/${encodeURIComponent(matchId)}/messages`,
  )
  return result.items
}

/** Sends a chat message and returns the saved message. */
export async function sendMessage(matchId: string, text: string) {
  if (USE_MOCKS) {
    await wait()
    const message = {
      id: crypto.randomUUID(),
      matchId,
      senderId: mockUser.id,
      text,
      createdAt: new Date().toISOString(),
    }
    writeDemoMessage(message)
    return message
  }
  return api<{ id: string; matchId: string; senderId: string; text: string; createdAt: string }>(
    `/matches/${encodeURIComponent(matchId)}/messages`,
    { method: 'POST', body: JSON.stringify({ text }) },
  )
}

/** Loads the compatibility breakdown for a match: the score per area and the good and bad points. */
export async function getCompatibility(matchId: string) {
  if (USE_MOCKS) {
    await wait()
    return {
      matchId,
      score: 91,
      breakdown: [
        { label: 'Cleanliness', weight: 30, score: 95 },
        { label: 'Lifestyle', weight: 30, score: 88 },
        { label: 'Budget', weight: 25, score: 92 },
        { label: 'Social rhythm', weight: 15, score: 89 },
      ],
      reasons: {
        good: ['Both sleep before 11', 'Similar cleaning rhythm', 'Budgets overlap'],
        bad: ['Weekend guests', 'Different noise levels'],
      },
    }
  }
  return api(`/matches/${encodeURIComponent(matchId)}/compatibility`)
}

/**
 * Loads the signed-in user's profile.
 * The backend sends user, profile, lifestyle and verification separately, and we flatten them into one object.
 */
export async function getProfile() {
  if (USE_MOCKS) {
    await wait()
    return { ...readDemoProfile() }
  }
  const result = await api<{
    user: any
    profile: any
    lifestyle: any
    dealBreakers: any
    verification: { phone: boolean; email: boolean; selfie: boolean }
    plan: string
  }>('/me')
  return {
    ...(result.user ?? {}),
    ...(result.profile ?? {}),
    plan: result.plan,
    // The server sends 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED'; only VERIFIED counts.
    phone: String(result.verification?.phone) === 'VERIFIED',
    email: !!result.user?.emailVerified || String(result.verification?.email) === 'VERIFIED',
    selfie: String(result.verification?.selfie) === 'VERIFIED',
    lifestyle: result.lifestyle,
    dealBreakers: result.dealBreakers,
  }
}

/** Saves basic profile fields like name, bio and city. */
export async function saveProfile(data: Partial<typeof mockUser> & Record<string, unknown>) {
  if (USE_MOCKS) {
    await wait()
    saveDemoProfile(data)
    return { ...profileStore }
  }
  return api('/me/profile', { method: 'PUT', body: JSON.stringify(data) })
}

/** Saves lifestyle answers like sleep times, cleanliness and habits. */
export async function saveLifestyle(data: {
  sleepTime: number
  wakeTime: number
  cleanliness: number
  smoking: boolean
  drinking: boolean
  pets: boolean
  diet: string
  guestsLevel: number
  noiseLevel: number
  cooking: string
}) {
  if (USE_MOCKS) {
    await wait()
    saveDemoProfile({ lifestyle: data })
    return { ok: true }
  }
  return api('/me/lifestyle', { method: 'PUT', body: JSON.stringify(data) })
}

/** Saves the user's deal-breakers. The backend expects them as key and value pairs. */
export async function saveDealBreakers(items: string[]) {
  const data = items.map((key) => ({ key, value: 'true' }))
  if (USE_MOCKS) {
    await wait()
    saveDemoProfile({ dealBreakers: data })
    return { ok: true }
  }
  return api('/me/deal-breakers', { method: 'PUT', body: JSON.stringify(data) })
}

/**
 * Uploads a photo in two steps.
 * First the backend gives us a signed upload link, then we send the file straight to storage.
 * Returns the stored path and the public URL. Not available in demo mode.
 */
export async function uploadPhoto(file: File, purpose: 'profile' | 'listing') {
  if (USE_MOCKS) throw new Error('Photo uploads need an account connection.')
  const signed = await api<{
    uploadUrl?: string
    signedUrl?: string
    signedURL?: string
    path?: string
    publicUrl?: string
    url?: string
  }>('/me/photos/upload-url', {
    method: 'POST',
    body: JSON.stringify({ fileType: file.type, fileSize: file.size, purpose }),
  })
  // The storage service has used a few different names for the upload link, so we accept any of them.
  const uploadUrl = signed.uploadUrl ?? signed.signedUrl ?? signed.signedURL
  if (!uploadUrl || !signed.path || !(signed.publicUrl ?? signed.url)) {
    throw new Error(
      'The photo service returned an incomplete upload link. Please try again or skip photos for now.',
    )
  }
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type, 'x-upsert': 'true' },
    body: file,
  })
  if (!response.ok) {
    const detail = (await response.json().catch(() => null)) as { message?: string; error?: string } | null
    throw new Error(
      detail?.message ?? detail?.error ?? 'Photo upload failed. Please try again or skip photos for now.',
    )
  }
  return { path: signed.path, publicUrl: signed.publicUrl ?? signed.url! }
}

// The flatmate agreement: house rules and whether each person has accepted.
export type AgreementRecord = {
  id: string
  matchId: string
  rules: string[]
  acceptedByA: boolean
  acceptedByB: boolean
}

/** Loads the agreement for a match, or null if there is none yet. */
export async function getAgreement(matchId: string) {
  if (USE_MOCKS) {
    await wait()
    return {
      id: `agreement-${matchId}`,
      matchId,
      rules: ['Quiet hours after 11pm', 'Split utilities equally'],
      acceptedByA: false,
      acceptedByB: false,
    } satisfies AgreementRecord
  }
  return api<AgreementRecord | null>(`/matches/${encodeURIComponent(matchId)}/agreement`)
}

/** Creates or updates the house rules for a match. */
export async function saveAgreement(matchId: string, rules: string[]) {
  if (USE_MOCKS) {
    await wait()
    return {
      id: `agreement-${matchId}`,
      matchId,
      rules,
      acceptedByA: false,
      acceptedByB: false,
    } satisfies AgreementRecord
  }
  return api<AgreementRecord>(`/matches/${encodeURIComponent(matchId)}/agreement`, {
    method: 'POST',
    body: JSON.stringify({ rules }),
  })
}

/** Marks the agreement as accepted by the current user. */
export async function acceptAgreement(id: string) {
  if (USE_MOCKS) {
    await wait()
    return { id, accepted: true }
  }
  return api(`/agreements/${encodeURIComponent(id)}/accept`, { method: 'PUT' })
}

// Blocking. A block takes effect on the server right away, and the socket tells both people.
// A person the user has blocked, as shown in the profile settings.
export type BlockedUser = {
  userId: string
  name: string
  gender: string | null
  city: string | null
  avatar: string | null
}

/** Loads the list of blocked people. */
export async function getBlocks(): Promise<BlockedUser[]> {
  if (USE_MOCKS) return []
  return (await api<{ items: BlockedUser[] }>('/blocks')).items
}

/** Blocks a person. */
export async function blockUser(targetUserId: string) {
  if (USE_MOCKS) return
  await api('/blocks', { method: 'POST', body: JSON.stringify({ targetUserId }) })
}

/** Removes a block. */
export async function unblockUser(userId: string) {
  if (USE_MOCKS) return
  await api(`/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' })
}

/** What a live match request contains: who liked or boosted me. Sent over the socket as "like:received". */
export type LikeRequest = {
  fromUserId: string
  name: string
  gender: string | null
  city: string | null
  occupation: string | null
  avatar: string | null
  age: number | null
  boosted: boolean
}

/** Match requests still waiting for my answer (people who liked or boosted me), newest first. */
export async function getLikeRequests() {
  return (await api<{ items: LikeRequest[] }>('/swipes/requests')).items
}

/** Accepts or declines a live match request. Accepting makes the match; it does not cost a swipe. */
export async function respondToLike(fromUserId: string, accept: boolean) {
  return api<{ matched: boolean; matchId: string | null }>('/swipes/respond', {
    method: 'POST',
    body: JSON.stringify({ fromUserId, accept }),
  })
}

/** Reports a person to the FlatFit team. */
export async function reportUser(targetUserId: string, reason: string) {
  if (USE_MOCKS) return
  await api('/reports', { method: 'POST', body: JSON.stringify({ targetUserId, reason }) })
}

/** Sends the "confirm your email" link again. */
export async function resendVerifyEmail() {
  if (USE_MOCKS) return { sent: false, verified: true }
  return api<{ sent: boolean; verified: boolean }>('/me/verify-email', { method: 'POST' })
}

/** Deletes the account for good. The caller then wipes the browser session. */
export async function deleteAccount() {
  if (USE_MOCKS) return
  await api('/me', { method: 'DELETE' })
}
