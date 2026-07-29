import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Radio, Button, Spin, Result, Space, message, Descriptions, QRCode } from 'antd'
import { AlipayOutlined, WechatOutlined } from '@ant-design/icons'
import { ordersAPI } from '@/api/orders'
import { paymentsAPI } from '@/api/payments'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

const ENABLE_MOCK_PAYMENT = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname)
const DEFAULT_PAYMENT_EXPIRE_SECONDS = 30 * 60

type Stage = 'select' | 'processing' | 'success' | 'failed' | 'timeout' | 'invalid'

type PaymentPayload = {
  type: 'alipay' | 'wechat' | 'mock'
  payment_no: string
  pay_url?: string | null
  qr_code?: string | null
  expires_at?: string | null
}

const statusMessages: Record<string, { title: string; status: 'info' | 'warning' }> = {
  pending_shipment: { title: '该订单已支付，无需重复付款', status: 'info' },
  shipped: { title: '该订单已支付，无需重复付款', status: 'info' },
  completed: { title: '该订单已完成', status: 'info' },
  cancelled: { title: '该订单已取消', status: 'warning' },
}

function getExpireUnix(expiresAt?: string | null) {
  if (!expiresAt) {
    return Math.floor(Date.now() / 1000) + DEFAULT_PAYMENT_EXPIRE_SECONDS
  }

  const expiresMs = Date.parse(expiresAt)
  if (Number.isNaN(expiresMs)) {
    return Math.floor(Date.now() / 1000) + DEFAULT_PAYMENT_EXPIRE_SECONDS
  }

  return Math.floor(expiresMs / 1000)
}

export default function Payment() {
  const { orderId } = useParams<{ orderId: string }>()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [stage, setStage] = useState<Stage>('select')
  const [method, setMethod] = useState<string>('alipay')
  const [submitting, setSubmitting] = useState(false)
  const [qrCode, setQrCode] = useState<string>('')
  const [paymentNo, setPaymentNo] = useState<string>('')
  const [timeLeft, setTimeLeft] = useState<number>(0)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    if (!orderId) return
    ordersAPI.getById(Number(orderId))
      .then((res) => {
        const o = res.data
        setOrder(o)
        if (o.status !== 'pending_payment') {
          setStage('invalid')
        }
      })
      .catch(() => message.error('订单不存在'))
      .finally(() => setLoading(false))

    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isAuthenticated, navigate, orderId])

  const clearTimers = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
  }, [])

  const startWechatPolling = useCallback((pn: string, expires: number) => {
    clearTimers()

    const expiresMs = expires * 1000
    setTimeLeft(Math.max(0, Math.floor((expiresMs - Date.now()) / 1000)))

    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
      setTimeLeft(left)
      if (left <= 0) {
        clearTimers()
        setStage('timeout')
      }
    }, 1000)

    pollRef.current = setInterval(async () => {
      try {
        const res = await paymentsAPI.getStatus(pn)
        if (res.data.status === 'paid') {
          clearTimers()
          setStage('success')
        } else if (res.data.status === 'expired') {
          clearTimers()
          setStage('timeout')
        } else if (res.data.status === 'failed') {
          clearTimers()
          setStage('failed')
        }
      } catch {
        // 轮询失败静默重试
      }
    }, 2000)
  }, [clearTimers])

  const handlePay = async () => {
    setSubmitting(true)
    try {
      const res = await paymentsAPI.create({
        order_id: Number(orderId),
        method,
      })
      const data = res.data as PaymentPayload

      if (data.type === 'alipay') {
        if (!data.pay_url) {
          message.error('未获取到支付宝支付链接')
          return
        }
        window.location.href = data.pay_url
        return
      }

      if (data.type === 'wechat') {
        if (!data.qr_code) {
          message.error('未获取到微信支付二维码')
          return
        }
        const expires = getExpireUnix(data.expires_at)
        setQrCode(data.qr_code)
        setPaymentNo(data.payment_no)
        setStage('processing')
        startWechatPolling(data.payment_no, expires)
        return
      }

      if (data.type === 'mock') {
        const mockRes = await paymentsAPI.mockCallback(data.payment_no)
        if (mockRes.data.status === 'paid') {
          setOrder((current: any) => current ? { ...current, status: 'pending_shipment' } : current)
          setStage('success')
          message.success('模拟支付成功')
          return
        }
        setStage('failed')
        return
      }

      message.error('创建支付失败')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '创建支付失败')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
  if (!order) return <div style={{ textAlign: 'center', padding: 80 }}>订单不存在</div>

  if (stage === 'invalid') {
    const cfg = statusMessages[order.status]
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status={cfg?.status || 'info'}
          title={cfg?.title || '订单状态异常'}
          extra={
            <Button type="primary" onClick={() => navigate(`/orders/${orderId}`)}>
              查看订单
            </Button>
          }
        />
      </div>
    )
  }

  if (stage === 'success') {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status="success"
          title="支付成功"
          subTitle={`订单 ${order.order_no} 已支付 ¥${order.actual_amount}`}
          extra={[
            <Button type="primary" key="detail" onClick={() => navigate(`/orders/${orderId}`)}>
              查看订单
            </Button>,
            <Button key="list" onClick={() => navigate('/orders')}>返回订单列表</Button>,
          ]}
        />
      </div>
    )
  }

  if (stage === 'failed') {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status="error"
          title="支付失败"
          subTitle="支付未完成，请重试"
          extra={[
            <Button type="primary" key="retry" onClick={() => { setStage('select'); setSubmitting(false) }}>
              重新支付
            </Button>,
            <Button key="list" onClick={() => navigate('/orders')}>返回订单列表</Button>,
          ]}
        />
      </div>
    )
  }

  if (stage === 'timeout') {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status="warning"
          title="支付已过期"
          subTitle="订单超过 30 分钟未支付，请重新发起支付"
          extra={[
            <Button type="primary" key="retry" onClick={() => { setStage('select'); setSubmitting(false) }}>
              重新支付
            </Button>,
            <Button key="list" onClick={() => navigate('/orders')}>返回订单列表</Button>,
          ]}
        />
      </div>
    )
  }

  if (stage === 'processing') {
    return (
      <div style={{ maxWidth: 500, margin: '40px auto', textAlign: 'center' }}>
        <Title level={3}>微信扫码支付</Title>
        <Card>
          <QRCode value={qrCode} size={220} style={{ margin: '0 auto' }} />
          <div style={{ marginTop: 16 }}>
            <Text type="secondary">请使用微信扫一扫完成支付</Text>
          </div>
          <div style={{ marginTop: 8 }}>
            <Text strong style={{ fontSize: 24, color: '#f04e2c' }}>
              ¥{order.actual_amount}
            </Text>
          </div>
          {paymentNo && (
            <div style={{ marginTop: 8 }}>
              <Text type="secondary">支付单号：{paymentNo}</Text>
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <Text type="secondary">
              剩余支付时间：{formatTime(timeLeft)}
            </Text>
          </div>
          <div style={{ marginTop: 16 }}>
            <Button onClick={() => { clearTimers(); setStage('select'); setSubmitting(false) }}>
              取消支付
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <Title level={3}>订单支付</Title>

      <Card title="订单摘要" style={{ marginBottom: 24 }}>
        <Descriptions column={1} size="small">
          <Descriptions.Item label="订单编号">{order.order_no}</Descriptions.Item>
          <Descriptions.Item label="商品数量">{order.items?.length || 0} 件</Descriptions.Item>
          <Descriptions.Item label="收货人">{order.address_snapshot?.name}</Descriptions.Item>
        </Descriptions>
        <div style={{ textAlign: 'right', marginTop: 16, padding: '12px 0', borderTop: '1px solid #f0f0f0' }}>
          <Text style={{ fontSize: 18 }}>
            应付金额：<span style={{ color: '#f04e2c', fontWeight: 'bold', fontSize: 24 }}>¥{order.actual_amount}</span>
          </Text>
        </div>
      </Card>

      <Card title="选择支付方式" style={{ marginBottom: 24 }}>
        <Radio.Group
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          style={{ width: '100%' }}
        >
          <Space direction="vertical" style={{ width: '100%' }}>
            <Radio value="alipay" style={{ padding: '12px 16px', border: '1px solid #f0f0f0', borderRadius: 8, width: '100%' }}>
              <Space>
                <AlipayOutlined style={{ fontSize: 24, color: '#4f46e5' }} />
                <div>
                  <div><Text strong>支付宝</Text></div>
                  <div><Text type="secondary" style={{ fontSize: 12 }}>跳转至支付宝页面完成支付</Text></div>
                </div>
              </Space>
            </Radio>
            <Radio value="wechat" style={{ padding: '12px 16px', border: '1px solid #f0f0f0', borderRadius: 8, width: '100%' }}>
              <Space>
                <WechatOutlined style={{ fontSize: 24, color: '#52c41a' }} />
                <div>
                  <div><Text strong>微信支付</Text></div>
                  <div><Text type="secondary" style={{ fontSize: 12 }}>扫码支付，安全便捷</Text></div>
                </div>
              </Space>
            </Radio>
            {ENABLE_MOCK_PAYMENT && (
              <Radio value="mock" style={{ padding: '12px 16px', border: '1px solid #f0f0f0', borderRadius: 8, width: '100%' }}>
                <div>
                  <div><Text strong>模拟支付</Text></div>
                  <div><Text type="secondary" style={{ fontSize: 12 }}>仅本地开发演示用，点击后直接完成支付</Text></div>
                </div>
              </Radio>
            )}
          </Space>
        </Radio.Group>

        <Button
          type="primary"
          size="large"
          block
          loading={submitting}
          disabled={submitting}
          onClick={handlePay}
          style={{ marginTop: 24, height: 48 }}
        >
          确认支付 ¥{order.actual_amount}
        </Button>
      </Card>
    </div>
  )
}

