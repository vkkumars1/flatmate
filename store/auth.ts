// Global auth state. It holds the logged in user and whether the saved session has been checked yet.
import { create } from 'zustand'
import { mockUser } from '@/lib/mocks'

// User shape is taken from the mock user so both stay in sync.
type User = typeof mockUser
type AuthState = {
  user: User | null
  sessionHydrated: boolean
  setSession: (user: User) => void
  clearSession: () => void
  markSessionHydrated: () => void
}
/**
 * Auth store. `sessionHydrated` turns true once the app has tried to restore the session,
 * so pages can wait for that before deciding the user is logged out.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  sessionHydrated: false,
  setSession: (user) => set({ user }),
  clearSession: () => set({ user: null }),
  markSessionHydrated: () => set({ sessionHydrated: true }),
}))
