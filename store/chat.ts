// Small zustand store that keeps chat messages in memory.
import { create } from 'zustand'
// One chat bubble, sent either by me or by the other person.
type Message = { id: string; text: string; sender: 'me' | 'them' }
/** Holds the message list and a helper to append a new message. */
export const useChatStore = create<{ messages: Message[]; addMessage: (message: Message) => void }>(
  (set) => ({
    messages: [],
    addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  }),
)
