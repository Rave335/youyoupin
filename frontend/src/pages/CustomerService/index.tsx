import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge, Button, Card, Empty, Input, List, Space, Tag, Typography } from 'antd'
import {
  BulbOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RobotOutlined,
  SendOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { useChatStore } from '@/stores/useChatStore'
import { chatAPI, ChatSocket } from '@/api/chat'

const { Paragraph, Text, Title } = Typography

let globalSocket: ChatSocket | null = null
const customerServiceAvatar = '/images/customer-service-avatar.png'

function ServiceAvatar({ size }: { size: number }) {
  return (
    <img
      src={customerServiceAvatar}
      alt="AI客服头像"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        objectFit: 'cover',
        display: 'block',
      }}
    />
  )
}

function getOrCreateSocket(sessionId: number) {
  const store = useChatStore.getState()
  if (!globalSocket || globalSocket.sessionId !== sessionId) {
    globalSocket = new ChatSocket(sessionId, {
      onToken: (token) => store.appendToken(token),
      onIntent: (intent) => store.setStreamingIntent(intent),
      onDone: () => store.commitStreaming(),
      onError: (message) => {
        store.appendToken(message)
        store.commitStreaming()
      },
      onConnected: () => store.setConnected(true),
      onDisconnected: () => store.setConnected(false),
    })
  }
  globalSocket.connect()
  return globalSocket
}

function renderIntentLabel(intent?: string | null) {
  switch (intent) {
    case 'product_inquiry':
      return '商品咨询'
    case 'order_query':
      return '订单查询'
    case 'general_faq':
      return '常见问题'
    case 'human_handoff':
      return '转人工'
    case 'chitchat':
      return '闲聊'
    default:
      return null
  }
}

export default function CustomerService() {
  const [input, setInput] = useState('')
  const [faqList, setFaqList] = useState<{ question: string; answer: string }[]>([])
  const [loadingFaq, setLoadingFaq] = useState(true)
  const [connecting, setConnecting] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<any>(null)

  const {
    sessionId,
    messages,
    isStreaming,
    isConnected,
    streamingContent,
    streamingIntent,
    setSessionId,
    setMessages,
    addMessage,
    setStreaming,
    clearStreaming,
  } = useChatStore()

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, streamingContent, scrollToBottom])

  useEffect(() => {
    chatAPI
      .getFAQ()
      .then((response) => setFaqList(response.data || []))
      .catch(() => setFaqList([]))
      .finally(() => setLoadingFaq(false))
  }, [])

  useEffect(() => {
    if (sessionId || connecting) return

    setConnecting(true)
    chatAPI
      .createSession()
      .then((response) => {
        setSessionId(response.data.id)
        getOrCreateSocket(response.data.id)
      })
      .catch(() => {})
      .finally(() => setConnecting(false))
  }, [sessionId, connecting, setSessionId])

  const ensureSession = async () => {
    if (sessionId) return sessionId
    const response = await chatAPI.createSession()
    setSessionId(response.data.id)
    getOrCreateSocket(response.data.id)
    return response.data.id as number
  }

  const handleSend = async (text?: string) => {
    const content = (text || input).trim()
    if (!content || isStreaming) return

    try {
      const sid = await ensureSession()
      if (!sid) return

      setInput('')
      addMessage({ id: Date.now(), role: 'user', content, createdAt: new Date().toISOString() })
      setStreaming(true)
      getOrCreateSocket(sid).send(content)
    } catch {
      // ignore
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void handleSend()
    }
  }

  const handleNewSession = async () => {
    if (isStreaming) return

    clearStreaming()
    setMessages([])

    try {
      const response = await chatAPI.createSession()
      setSessionId(response.data.id)
      getOrCreateSocket(response.data.id)
    } catch {
      // ignore
    }
  }

  const showStreaming = isStreaming && Boolean(streamingContent)

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px', height: 'calc(100vh - 64px - 80px)' }}>
      <div style={{ display: 'flex', gap: 24, height: '100%' }}>
        <Card
          title={
            <Space>
              <BulbOutlined style={{ color: '#f59e0b' }} />
              <span>常见问题</span>
            </Space>
          }
          style={{
            width: 280,
            flexShrink: 0,
            borderRadius: 14,
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid #e8e6f0',
          }}
          bodyStyle={{ flex: 1, overflow: 'auto', padding: '12px 16px' }}
        >
          {loadingFaq ? (
            <div style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>加载中...</div>
          ) : faqList.length === 0 ? (
            <Empty description="暂无常见问题" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <List
              size="small"
              dataSource={faqList}
              renderItem={(item) => (
                <List.Item
                  onClick={() => void handleSend(item.question)}
                  style={{ cursor: 'pointer', padding: '10px 12px', borderRadius: 10, transition: 'background 0.2s' }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.background = '#eef2ff'
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.background = 'transparent'
                  }}
                >
                  <Space>
                    <QuestionCircleOutlined style={{ color: '#4f46e5', fontSize: 14 }} />
                    <Text style={{ fontSize: 13, color: '#475569' }}>{item.question}</Text>
                  </Space>
                </List.Item>
              )}
            />
          )}
        </Card>

        <Card
          title={
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Space>
                <ServiceAvatar size={26} />
                <span style={{ fontWeight: 600, fontSize: 16 }}>AI 智能客服</span>
                <Badge status={isConnected ? 'success' : 'error'} />
                <Tag color={isStreaming ? 'processing' : isConnected ? 'success' : 'default'} style={{ marginLeft: 8 }}>
                  {isStreaming ? '正在输入...' : isConnected ? '在线' : '离线'}
                </Tag>
              </Space>
              <Button icon={<PlusOutlined />} onClick={handleNewSession} disabled={isStreaming} style={{ borderRadius: 10 }}>
                新会话
              </Button>
            </div>
          }
          style={{ flex: 1, borderRadius: 14, display: 'flex', flexDirection: 'column', border: '1px solid #e8e6f0' }}
          bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}
        >
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', background: '#faf9fe' }}>
            {messages.length === 0 && !showStreaming && (
              <div style={{ textAlign: 'center', padding: 64 }}>
                <div style={{ width: 72, margin: '0 auto 16px' }}>
                  <ServiceAvatar size={72} />
                </div>
                <Title level={4} style={{ color: '#0f172a', marginBottom: 8 }}>
                  你好，我是 AI 智能客服
                </Title>
                <Paragraph style={{ color: '#94a3b8', fontSize: 14 }}>
                  可以咨询商品选购、订单查询、配送时效、退换货政策等问题
                </Paragraph>
                <Space direction="vertical" size={6} style={{ marginTop: 16 }}>
                  {faqList.slice(0, 4).map((faq, index) => (
                    <Button
                      key={index}
                      type="default"
                      size="small"
                      onClick={() => void handleSend(faq.question)}
                      style={{ borderRadius: 8, color: '#475569' }}
                    >
                      {faq.question}
                    </Button>
                  ))}
                </Space>
              </div>
            )}

            {messages.map((message) => {
              const intentLabel = message.role === 'assistant' ? renderIntentLabel(message.intent) : null
              return (
                <div
                  key={message.id}
                  style={{
                    display: 'flex',
                    justifyContent: message.role === 'user' ? 'flex-end' : 'flex-start',
                    marginBottom: 16,
                  }}
                >
                  {message.role === 'assistant' && (
                    <div style={{ marginRight: 10, flexShrink: 0 }}>
                      <ServiceAvatar size={36} />
                    </div>
                  )}
                  <div style={{ maxWidth: '70%' }}>
                    {intentLabel && <Tag style={{ marginBottom: 4, fontSize: 11 }}>{intentLabel}</Tag>}
                    <div
                      style={{
                        padding: '12px 16px',
                        borderRadius: 12,
                        lineHeight: 1.7,
                        ...(message.role === 'user'
                          ? { background: '#4f46e5', color: '#fff', borderBottomRightRadius: 4 }
                          : { background: '#fff', color: '#0f172a', borderBottomLeftRadius: 4, border: '1px solid #e8e6f0' }),
                      }}
                    >
                      <Text style={{ fontSize: 14, color: message.role === 'user' ? '#fff' : '#0f172a', whiteSpace: 'pre-wrap' }}>
                        {message.content}
                      </Text>
                    </div>
                  </div>
                  {message.role === 'user' && (
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: '#eef2ff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginLeft: 10,
                        flexShrink: 0,
                      }}
                    >
                      <UserOutlined style={{ color: '#4f46e5', fontSize: 18 }} />
                    </div>
                  )}
                </div>
              )
            })}

            {showStreaming && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 16 }}>
                <div style={{ marginRight: 10, flexShrink: 0 }}>
                  <ServiceAvatar size={36} />
                </div>
                <div style={{ maxWidth: '70%' }}>
                  {renderIntentLabel(streamingIntent) && (
                    <Tag style={{ marginBottom: 4, fontSize: 11 }}>{renderIntentLabel(streamingIntent)}</Tag>
                  )}
                  <div
                    style={{
                      padding: '12px 16px',
                      borderRadius: 12,
                      background: '#fff',
                      borderBottomLeftRadius: 4,
                      border: '1px solid #e8e6f0',
                      lineHeight: 1.7,
                    }}
                  >
                    <Text style={{ fontSize: 14, color: '#0f172a', whiteSpace: 'pre-wrap' }}>
                      {streamingContent}
                      <span
                        style={{
                          display: 'inline-block',
                          width: 2,
                          height: 16,
                          background: '#4f46e5',
                          marginLeft: 2,
                          verticalAlign: 'text-bottom',
                          animation: 'blink 1s step-end infinite',
                        }}
                      />
                    </Text>
                  </div>
                </div>
              </div>
            )}

            {isStreaming && !streamingContent && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 16 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: '#eef2ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 10,
                    flexShrink: 0,
                  }}
                >
                  <RobotOutlined style={{ color: '#4f46e5', fontSize: 18 }} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '12px 16px',
                    borderRadius: 12,
                    background: '#fff',
                    border: '1px solid #e8e6f0',
                  }}
                >
                  <span className="typing-dot-lg" />
                  <span className="typing-dot-lg" />
                  <span className="typing-dot-lg" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div style={{ padding: '14px 20px', borderTop: '1px solid #e8e6f0', background: '#fff' }}>
            <Space.Compact style={{ width: '100%' }}>
              <Input.TextArea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入您的问题，按 Enter 发送..."
                disabled={isStreaming}
                autoSize={{ minRows: 1, maxRows: 4 }}
                style={{ borderRadius: 10 }}
              />
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={() => void handleSend()}
                loading={isStreaming}
                disabled={!input.trim() || isStreaming}
                style={{ borderRadius: 10, height: 'auto' }}
              />
            </Space.Compact>
            <Text style={{ fontSize: 11, color: '#c0bdd0', display: 'block', marginTop: 6 }}>
              按 Enter 发送，Shift+Enter 换行，AI 内容仅供参考
            </Text>
          </div>
        </Card>
      </div>

      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
        .typing-dot-lg { width:9px;height:9px;border-radius:50%;background:#c0bdd0;animation:typing-bounce 1.4s ease-in-out infinite }
        .typing-dot-lg:nth-child(2){animation-delay:.2s}
        .typing-dot-lg:nth-child(3){animation-delay:.4s}
        @keyframes typing-bounce { 0%,80%,100%{transform:scale(.6);opacity:.3} 40%{transform:scale(1);opacity:1} }
      `}</style>
    </div>
  )
}
