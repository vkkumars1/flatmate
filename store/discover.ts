// Small zustand store that keeps the current list of discover listings.
import { create } from 'zustand'
import type { mockListings } from '@/lib/mocks'
// Listing shape is taken from the mock data so both stay in sync.
type Listing = (typeof mockListings)[number]
/** Holds the listings and a setter to replace them. */
export const useDiscoverStore = create<{ listings: Listing[]; setListings: (listings: Listing[]) => void }>(
  (set) => ({ listings: [], setListings: (listings) => set({ listings }) }),
)
