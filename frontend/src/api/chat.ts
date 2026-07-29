import client from './client'

export const chatAPI = {
  createSession: () => client.post('/chat/sessions'),
  getMessages: (sessionId: number) => client.get(`/chat/sessions/${sessionId}/messages`),
  getFAQ: () => client.get('/chat/faq'),
  submitFeedback: (data: { message_id: number; rating: number }) => client.post('/chat/feedback', data),
}

export interface ChatCallbacks {
  onToken: (token: string) => void
  onIntent: (intent: string) => void
  onDone: () => void
  onError: (message: string) => void
  onConnected: () => void
  onDisconnected: () => void
}

export class ChatSocket {
  private ws: WebSocket | null = null
  sessionId: number
  private callbacks: ChatCallbacks
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private readonly maxReconnectAttempts = 5
  private readonly reconnectDelay = 2000
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private intentionalClose = false
  private pendingMessages: string[] = []

  constructor(sessionId: number, callbacks: Partial<ChatCallbacks> = {}) {
    this.sessionId = sessionId
    this.callbacks = {
      onToken: callbacks.onToken || (() => {}),
      onIntent: callbacks.onIntent || (() => {}),
      onDone: callbacks.onDone || (() => {}),
      onError: callbacks.onError || (() => {}),
      onConnected: callbacks.onConnected || (() => {}),
      onDisconnected: callbacks.onDisconnected || (() => {}),
    }
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }

    this.intentionalClose = false
    const token = sessionStorage.getItem('accessToken')
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const query = token ? `?token=${encodeURIComponent(token)}` : ''
    this.ws = new WebSocket(`${protocol}//${host}/api/v1/ws/chat/${this.sessionId}${query}`)

    this.ws.onopen = () => {
      this.reconnectAttempts = 0
      this.callbacks.onConnected()
      this.startPing()
      while (this.pendingMessages.length > 0) {
        const message = this.pendingMessages.shift()
        if (message) {
          this.ws?.send(message)
        }
      }
    }

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        switch (message.type) {
          case 'token':
            if (message.token) this.callbacks.onToken(message.token)
            break
          case 'intent':
            if (message.intent) this.callbacks.onIntent(message.intent)
            break
          case 'done':
            this.callbacks.onDone()
            break
          case 'error':
            this.callbacks.onError(message.message || '聊天服务异常')
            break
          case 'pong':
          case 'auth_ok':
          default:
            break
        }
      } catch {
        this.callbacks.onError('消息解析失败')
      }
    }

    this.ws.onclose = () => {
      this.stopPing()
      this.callbacks.onDisconnected()
      this.ws = null
      if (!this.intentionalClose) {
        this.scheduleReconnect()
      }
    }

    this.ws.onerror = () => {
      // onclose will run afterwards
    }
  }

  send(content: string) {
    const payload = JSON.stringify({ type: 'message', content })
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(payload)
      return
    }

    this.pendingMessages.push(payload)
    this.connect()
  }

  auth(token: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'auth', token }))
    }
  }

  disconnect() {
    this.intentionalClose = true
    this.stopPing()
    this.clearReconnect()
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  updateSessionId(sessionId: number) {
    if (this.sessionId === sessionId) return
    this.sessionId = sessionId
    this.disconnect()
    this.connect()
  }

  private startPing() {
    this.stopPing()
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }))
      }
    }, 30000)
  }

  private stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return
    this.reconnectAttempts += 1
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1)
    this.reconnectTimer = setTimeout(() => {
      this.connect()
    }, delay)
  }

  private clearReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    this.reconnectAttempts = 0
  }
}
