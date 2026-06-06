import { useState, useRef, useEffect, useCallback } from 'react'
import { Button, Input, Space, Typography, Tooltip, Badge } from 'antd'
import {
  MessageOutlined,
  SendOutlined,
  RobotOutlined,
  UserOutlined,
  MinusOutlined,
} from '@ant-design/icons'
import { useChatStore } from '@/stores/useChatStore'
import { chatAPI, ChatSocket } from '@/api/chat'

const { Text } = Typography

let globalSocket: ChatSocket | null = null

function getOrCreateSocket(sid: number) {
  const store = useChatStore.getState()
  if (!globalSocket || globalSocket.sessionId !== sid) {
    globalSocket = new ChatSocket(sid, {
      onToken: (t) => store.appendToken(t),
      onIntent: (i) => store.setStreamingIntent(i),
      onDone: () => store.commitStreaming(),
      onError: (msg) => { store.appendToken(msg); store.commitStreaming() },
      onConnected: () => store.setConnected(true),
      onDisconnected: () => store.setConnected(false),
    })
  }
  globalSocket.connect()
  return globalSocket
}

export default function ChatWidget() {
  const [input, setInput] = useState('')
  const [creatingSession, setCreatingSession] = useState(false)
  const [autoSent, setAutoSent] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<any>(null)

  const {
    sessionId, messages, isStreaming, isConnected,
    streamingContent, open, contextProduct,
    setSessionId, addMessage, setStreaming,
    setOpen, setContextProduct,
  } = useChatStore()

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => { scrollToBottom() }, [messages, streamingContent, scrollToBottom])

  useEffect(() => {
    if (open && !isStreaming) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open, isStreaming])

  // 从商品详情页进入：自动发送商品咨询消息
  useEffect(() => {
    if (!open || !contextProduct || autoSent) return
    const product = contextProduct
    setContextProduct(null)
    setAutoSent(true)
    ;(async () => {
      const sid = await ensureSession()
      if (!sid) return
      const msg = `我想咨询一下「${product.name}」这个商品`
      addMessage({ id: Date.now(), role: 'user', content: msg, createdAt: new Date().toISOString() })
      setStreaming(true)
      const socket = getOrCreateSocket(sid)
      socket.send(msg)
    })()
  }, [open, contextProduct, autoSent])

  // 关闭时重置 autoSent
  useEffect(() => {
    if (!open) setAutoSent(false)
  }, [open])

  const ensureSession = async () => {
    if (sessionId) return sessionId
    if (creatingSession) return null
    setCreatingSession(true)
    try {
      const res = await chatAPI.createSession()
      setSessionId(res.data.id)
      return res.data.id
    } catch {
      return null
    } finally {
      setCreatingSession(false)
    }
  }

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isStreaming) return

    const sid = await ensureSession()
    if (!sid) return

    setInput('')
    addMessage({ id: Date.now(), role: 'user', content: text, createdAt: new Date().toISOString() })
    setStreaming(true)

    const socket = getOrCreateSocket(sid)
    socket.send(text)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const showStreaming = isStreaming && streamingContent

  return (
    <>
      {!open && (
        <Tooltip title="AI 客服">
          <Badge dot status={isConnected ? 'success' : 'default'} offset={[-4, 4]}>
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={<MessageOutlined style={{ fontSize: 22 }} />}
              onClick={() => setOpen(true)}
              style={{
                position: 'fixed', bottom: 24, right: 24, width: 56, height: 56, zIndex: 999,
                boxShadow: '0 4px 18px rgba(79,70,229,0.35)',
              }}
            />
          </Badge>
        </Tooltip>
      )}

      {open && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, width: 380, height: 520, zIndex: 999,
          borderRadius: 14, overflow: 'hidden', boxShadow: '0 8px 36px rgba(0,0,0,0.14)',
          display: 'flex', flexDirection: 'column', background: '#fff', border: '1px solid #e8e6f0',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '12px 16px', background: 'linear-gradient(135deg, #4f46e5, #6366f1)', color: '#fff',
          }}>
            <Space>
              <RobotOutlined style={{ fontSize: 18 }} />
              <span style={{ fontWeight: 600, fontSize: 16 }}>AI 智能客服</span>
              <Badge status={isConnected ? 'success' : 'error'} />
              <span style={{ fontSize: 12, opacity: 0.85 }}>
                {isConnected ? (isStreaming ? '正在输入...' : '在线') : '连接中...'}
              </span>
            </Space>
            <Button type="text" size="small" icon={<MinusOutlined />}
              onClick={() => setOpen(false)} style={{ color: '#fff' }} />
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', background: '#faf9fe' }}>
            {messages.length === 0 && !showStreaming && (
              <div style={{ textAlign: 'center', padding: 48, color: '#94a3b8' }}>
                <RobotOutlined style={{ fontSize: 40, marginBottom: 12, color: '#c0bdd0' }} />
                <p style={{ fontSize: 14 }}>你好！我是 AI 客服助手</p>
                <p style={{ fontSize: 13 }}>可以问我关于商品、订单、退换货等问题</p>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} style={{
                display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 12,
              }}>
                {msg.role === 'assistant' && (
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#eef2ff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8, flexShrink: 0 }}>
                    <RobotOutlined style={{ color: '#4f46e5', fontSize: 16 }} />
                  </div>
                )}
                <div style={{
                  maxWidth: '75%', padding: '10px 14px', borderRadius: 12,
                  ...(msg.role === 'user'
                    ? { background: '#4f46e5', color: '#fff', borderBottomRightRadius: 4 }
                    : { background: '#fff', color: '#0f172a', borderBottomLeftRadius: 4, border: '1px solid #e8e6f0' }
                  ),
                }}>
                  <Text style={{ fontSize: 14, color: 'inherit', whiteSpace: 'pre-wrap' }}>{msg.content}</Text>
                </div>
                {msg.role === 'user' && (
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#eef2ff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 8, flexShrink: 0 }}>
                    <UserOutlined style={{ color: '#4f46e5', fontSize: 16 }} />
                  </div>
                )}
              </div>
            ))}

            {showStreaming && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#eef2ff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8, flexShrink: 0 }}>
                  <RobotOutlined style={{ color: '#4f46e5', fontSize: 16 }} />
                </div>
                <div style={{ maxWidth: '75%', padding: '10px 14px', borderRadius: 12, background: '#fff',
                  borderBottomLeftRadius: 4, border: '1px solid #e8e6f0' }}>
                  <Text style={{ fontSize: 14, color: '#0f172a', whiteSpace: 'pre-wrap' }}>
                    {streamingContent}
                    <span style={{ display: 'inline-block', width: 2, height: 16, background: '#4f46e5',
                      marginLeft: 2, verticalAlign: 'text-bottom', animation: 'blink 1s step-end infinite' }} />
                  </Text>
                </div>
              </div>
            )}

            {isStreaming && !streamingContent && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '10px 14px',
                  borderRadius: 12, background: '#fff', border: '1px solid #e8e6f0' }}>
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{ padding: '10px 16px', borderTop: '1px solid #e8e6f0', background: '#fff' }}>
            <Space.Compact style={{ width: '100%' }}>
              <Input ref={inputRef} value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入您的问题..." disabled={isStreaming}
                style={{ borderRadius: 10 }} />
              <Button type="primary" icon={<SendOutlined />} onClick={handleSend}
                loading={isStreaming} disabled={!input.trim() || isStreaming}
                style={{ borderRadius: 10 }} />
            </Space.Compact>
            <Text style={{ fontSize: 11, color: '#c0bdd0', display: 'block', marginTop: 4 }}>
              按 Enter 发送，Shift+Enter 换行
            </Text>
          </div>
        </div>
      )}

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        .typing-dot { width:8px;height:8px;border-radius:50%;background:#c0bdd0;animation:typing-bounce 1.4s ease-in-out infinite }
        .typing-dot:nth-child(2){animation-delay:.2s}
        .typing-dot:nth-child(3){animation-delay:.4s}
        @keyframes typing-bounce { 0%,80%,100%{transform:scale(.6);opacity:.3} 40%{transform:scale(1);opacity:1} }
      `}</style>
    </>
  )
}
