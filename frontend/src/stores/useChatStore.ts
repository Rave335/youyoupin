import { create } from 'zustand'

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'system'
  content: string
  intent?: string
  createdAt: string
}

interface ChatState {
  sessionId: number | null
  messages: ChatMessage[]
  isStreaming: boolean
  isConnected: boolean
  streamingContent: string
  streamingIntent: string | null
  open: boolean
  contextProduct: { id: number; name: string } | null
  setSessionId: (id: number | null) => void
  setMessages: (messages: ChatMessage[]) => void
  addMessage: (message: ChatMessage) => void
  setStreaming: (streaming: boolean) => void
  setConnected: (connected: boolean) => void
  appendToken: (token: string) => void
  setStreamingIntent: (intent: string) => void
  commitStreaming: () => void
  clearStreaming: () => void
  setOpen: (open: boolean) => void
  setContextProduct: (product: { id: number; name: string } | null) => void
}

let nextId = 0
const genId = () => Date.now() * 1000 + nextId++

export const useChatStore = create<ChatState>((set) => ({
  sessionId: null,
  messages: [],
  isStreaming: false,
  isConnected: false,
  streamingContent: '',
  streamingIntent: null,
  open: false,
  contextProduct: null,
  setSessionId: (sessionId) => set({ sessionId }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  setStreaming: (isStreaming) => set({ isStreaming }),
  setConnected: (isConnected) => set({ isConnected }),
  appendToken: (token) =>
    set((s) => ({ streamingContent: s.streamingContent + token })),
  setStreamingIntent: (intent) => set({ streamingIntent: intent }),
  commitStreaming: () =>
    set((s) => ({
      messages: [
        ...s.messages,
        {
          id: genId(),
          role: 'assistant',
          content: s.streamingContent,
          intent: s.streamingIntent || undefined,
          createdAt: new Date().toISOString(),
        } as ChatMessage,
      ],
      streamingContent: '',
      streamingIntent: null,
      isStreaming: false,
    })),
  clearStreaming: () =>
    set({ streamingContent: '', streamingIntent: null, isStreaming: false }),
  setOpen: (open) => set({ open }),
  setContextProduct: (product) => set({ contextProduct: product }),
}))
