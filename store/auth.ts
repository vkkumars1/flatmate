import { create } from 'zustand'
import { mockUser } from '@/lib/mocks'

type User = typeof mockUser
type AuthState = { user: User | null; sessionHydrated: boolean; setSession: (user: User) => void; clearSession: () => void; markSessionHydrated: () => void }
export const useAuthStore = create<AuthState>((set) => ({ user: null, sessionHydrated: false, setSession: (user) => set({ user }), clearSession: () => set({ user: null }), markSessionHydrated: () => set({ sessionHydrated: true }) }))
