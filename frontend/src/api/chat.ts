import client from './client'

// ── HTTP API（会话 / 历史 / FAQ / 反馈）─────────────────────

export const chatAPI = {
  createSession: () => client.post('/chat/sessions'),

  getMessages: (sessionId: number) =>
    client.get(`/chat/sessions/${sessionId}/messages`),

  getFAQ: () => client.get('/chat/faq'),

  submitFeedback: (data: { message_id: number; rating: number }) =>
    client.post('/chat/feedback', data),
}

// ── WebSocket 连接管理 ──────────────────────────────────────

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
  private maxReconnectAttempts = 5
  private reconnectDelay = 2000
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
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return

    this.intentionalClose = false
    const token = sessionStorage.getItem('accessToken')
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const url = `${protocol}//${host}/api/v1/ws/chat/${this.sessionId}${token ? `?token=${encodeURIComponent(token)}` : ''}`

    this.ws = new WebSocket(url)

    this.ws.onopen = () => {
      this.reconnectAttempts = 0
      this.callbacks.onConnected()
      this.startPing()
      // 发送排队中的消息
      while (this.pendingMessages.length > 0) {
        const msg = this.pendingMessages.shift()!
        this.ws?.send(msg)
      }
    }

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        switch (msg.type) {
          case 'token':
            if (msg.token) this.callbacks.onToken(msg.token)
            break
          case 'intent':
            if (msg.intent) this.callbacks.onIntent(msg.intent)
            break
          case 'done':
            this.callbacks.onDone()
            break
          case 'error':
            this.callbacks.onError(msg.message || '未知错误')
            break
          case 'pong':
            break
        }
      } catch {
        // 忽略解析失败的消息
      }
    }

    this.ws.onclose = () => {
      this.stopPing()
      this.callbacks.onDisconnected()
      if (!this.intentionalClose) {
        this.scheduleReconnect()
      }
    }

    this.ws.onerror = () => {
      // onclose will fire after onerror
    }
  }

  send(content: string) {
    const data = JSON.stringify({ type: 'message', content })
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(data)
    } else if (!this.ws || this.ws.readyState === WebSocket.CONNECTING) {
      this.pendingMessages.push(data)
    } else {
      this.callbacks.onError('WebSocket 未连接，请稍后重试')
    }
  }

  auth(token: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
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
    this.sessionId = sessionId
    this.disconnect()
    this.connect()
  }

  private startPing() {
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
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
    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1)
    this.reconnectTimer = setTimeout(() => {
      this.connect()
    }, delay)
  }

  private clearReconnect() {
    this.reconnectTimer && clearTimeout(this.reconnectTimer)
    this.reconnectTimer = null
    this.reconnectAttempts = 0
  }
}
