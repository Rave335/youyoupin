import { create } from 'zustand'

interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  createdAt: string
}

interface ChatState {
  sessionId: number | null
  messages: ChatMessage[]
  isStreaming: boolean
  setSessionId: (id: number) => void
  setMessages: (messages: ChatMessage[]) => void
  addMessage: (message: ChatMessage) => void
  setStreaming: (streaming: boolean) => void
}

export const useChatStore = create<ChatState>((set) => ({
  sessionId: null,
  messages: [],
  isStreaming: false,
  setSessionId: (sessionId) => set({ sessionId }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  setStreaming: (isStreaming) => set({ isStreaming }),
}))
