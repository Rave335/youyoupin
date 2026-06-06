import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Spin, Button, Card, message, Modal, Badge } from 'antd'
import {
  ThunderboltOutlined,
  ClockCircleOutlined,
  ShoppingCartOutlined,
  TrophyOutlined,
  FrownOutlined,
} from '@ant-design/icons'
import { flashSaleAPI } from '@/api/flash-sale'
import { cartAPI } from '@/api/cart'

const { Title, Text } = Typography

interface ProductState {
  lottery: 'idle' | 'loading' | 'won' | 'lost'
  alreadyEntered: boolean
}

function CountdownTimer({ endHour = 23, endMinute = 59 }: { endHour?: number; endMinute?: number }) {
  const [left, setLeft] = useState({ h: '00', m: '00', s: '00' })

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const end = new Date(now)
      end.setHours(endHour, endMinute, 59, 999)
      const diff = Math.max(0, end.getTime() - now.getTime())
      setLeft({
        h: String(Math.floor(diff / 3600000)).padStart(2, '0'),
        m: String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0'),
        s: String(Math.floor((diff % 60000) / 1000)).padStart(2, '0'),
      })
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [endHour, endMinute])

  return `${left.h}:${left.m}:${left.s}`
}

export default function FlashSale() {
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [states, setStates] = useState<Record<number, ProductState>>({})
  const [countdown, setCountdown] = useState('')
  const navigate = useNavigate()

  const getState = useCallback((pid: number): ProductState =>
    states[pid] || { lottery: 'idle', alreadyEntered: false },
  [states])

  const setState = useCallback((pid: number, s: ProductState) => {
    setStates((prev) => ({ ...prev, [pid]: s }))
  }, [])

  // 加载秒杀商品
  useEffect(() => {
    flashSaleAPI.listProducts({ page_size: 50 })
      .then((res) => setProducts(res.data?.items || []))
      .finally(() => setLoading(false))
  }, [])

  // 倒计时
  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const end = new Date(now)
      end.setHours(23, 59, 59, 999)
      const diff = Math.max(0, end.getTime() - now.getTime())
      const h = String(Math.floor(diff / 3600000)).padStart(2, '0')
      const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0')
      const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0')
      setCountdown(`${h}:${m}:${s}`)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])

  // 进入页面时检查已登录用户的抽签状态
  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (!token || products.length === 0) return

    products.forEach((p) => {
      flashSaleAPI.getLotteryStatus(p.id).then((res) => {
        const { entered, won } = res.data
        if (entered) {
          setState(p.id, { lottery: won ? 'won' : 'lost', alreadyEntered: true })
        }
      }).catch(() => {})
    })
  }, [products, setState])

  // 参与抽签
  const handleLottery = async (productId: number) => {
    const token = sessionStorage.getItem('accessToken')
    if (!token) {
      message.info('请先登录再参与秒杀抽签')
      navigate('/login')
      return
    }

    setState(productId, { lottery: 'loading', alreadyEntered: false })

    try {
      const res = await flashSaleAPI.enterLottery(productId)
      const { won, already_entered } = res.data
      if (won) {
        setState(productId, { lottery: 'won', alreadyEntered: true })
        Modal.success({
          title: '🎉 恭喜中签！',
          content: '您已获得秒杀资格，请尽快下单抢购！',
          okText: '立即抢购',
          onOk: () => handleRushBuy(productId),
        })
      } else if (already_entered) {
        setState(productId, { lottery: 'lost', alreadyEntered: true })
        message.info('您已参与过该商品的抽签，未中签')
      } else {
        setState(productId, { lottery: 'lost', alreadyEntered: true })
        Modal.info({
          title: '很遗憾，未中签',
          content: '本次抽签未中，请关注下一场秒杀活动',
          okText: '知道了',
        })
      }
    } catch (err: any) {
      setState(productId, { lottery: 'idle', alreadyEntered: false })
      message.error(err.response?.data?.detail || '抽签失败，请重试')
    }
  }

  // 一键抢购
  const handleRushBuy = async (productId: number) => {
    try {
      await cartAPI.addItem({ product_id: productId, quantity: 1 })
      message.success('已加入购物车，即将跳转结算...')
      navigate('/checkout')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '加购失败')
    }
  }

  const discountPercent = (p: any) =>
    p.discount_price ? Math.round((1 - p.discount_price / p.price) * 100) : 0

  return (
    <div>
      {/* Hero */}
      <section style={{
        background: 'linear-gradient(160deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
        padding: '56px 28px 64px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -80, left: '50%',
          transform: 'translateX(-50%)',
          width: 400, height: 400,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(240,78,44,0.15) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 800, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 10,
            background: 'rgba(240,78,44,0.2)', borderRadius: 20,
            padding: '6px 20px', marginBottom: 20,
          }}>
            <ThunderboltOutlined style={{ fontSize: 18, color: '#f97316' }} />
            <Text style={{ color: '#f97316', fontWeight: 700, fontSize: 14, letterSpacing: '0.06em' }}>
              每日10点 · 限时秒杀
            </Text>
          </div>

          <Title level={1} style={{
            color: '#fff', fontSize: 'clamp(2.4rem, 5vw, 3.4rem)',
            fontWeight: 750, margin: '0 0 12px', letterSpacing: '-0.02em',
          }}>
            手速与运气的较量
          </Title>
          <Text style={{ color: '#94a3b8', fontSize: 16, display: 'block', marginBottom: 28 }}>
            参与抽签获取秒杀资格，中签后立即抢购
          </Text>

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 14,
            background: 'rgba(255,255,255,0.06)', borderRadius: 16,
            padding: '14px 32px',
          }}>
            <ClockCircleOutlined style={{ fontSize: 22, color: '#f97316' }} />
            <Text style={{ color: '#cbd5e1', fontSize: 15 }}>距本场结束</Text>
            <span style={{
              fontFamily: '"JetBrains Mono", "Fira Code", monospace',
              fontSize: 28, fontWeight: 750, color: '#fff',
              letterSpacing: '0.06em',
            }}>
              {countdown}
            </span>
          </div>
        </div>
      </section>

      {/* Products */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '48px 28px' }}>
        <Title level={2} style={{ fontWeight: 700, marginBottom: 32, fontSize: 26 }}>
          秒杀商品
        </Title>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
        ) : products.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 80, color: '#94a3b8' }}>
            <ThunderboltOutlined style={{ fontSize: 48, marginBottom: 16 }} />
            <div style={{ fontSize: 16 }}>暂无秒杀商品</div>
          </div>
        ) : (
          <Row gutter={[24, 24]}>
            {products.map((p) => {
              const st = getState(p.id)
              return (
                <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                  <Badge.Ribbon
                    text={discountPercent(p) > 0 ? `-${discountPercent(p)}%` : '特惠'}
                    color="#f04e2c"
                  >
                    <Card
                      hoverable
                      className="hover-lift"
                      style={{ borderRadius: 14, overflow: 'hidden' }}
                      cover={
                        <div style={{ position: 'relative', height: 200, overflow: 'hidden', background: '#f1f5f9' }}>
                          <img
                            src={p.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect fill="#e8e6f0" width="400" height="300"/><text fill="#94a3b8" font-size="40" font-family="sans-serif" x="200" y="170" text-anchor="middle">${(p.name||'商品').slice(0,2)}</text></svg>`)}`}
                            alt={p.name}
                            className="img-zoom"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <div style={{
                            position: 'absolute', top: 10, left: 10,
                            background: 'linear-gradient(135deg, #f04e2c, #f97316)',
                            color: '#fff', borderRadius: 6, padding: '2px 10px',
                            fontSize: 12, fontWeight: 600,
                          }}>
                            秒杀
                          </div>
                        </div>
                      }
                      bodyStyle={{ padding: '16px' }}
                    >
                      <Text strong style={{ fontSize: 15, display: 'block', marginBottom: 8 }}
                        ellipsis={{ tooltip: p.name }}>
                        {p.name}
                      </Text>

                      <div style={{ marginBottom: 12, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <Text style={{ fontSize: 22, fontWeight: 750, color: '#f04e2c' }}>
                          ¥{p.discount_price}
                        </Text>
                        {p.discount_price && p.discount_price < p.price && (
                          <Text delete style={{ color: '#94a3b8', fontSize: 13 }}>
                            ¥{p.price}
                          </Text>
                        )}
                      </div>

                      <Text style={{ fontSize: 12, color: '#94a3b8', display: 'block', marginBottom: 14 }}>
                        剩余库存: <span style={{ color: '#f04e2c', fontWeight: 600 }}>{p.stock}</span> 件
                      </Text>

                      {/* 抽签/购买按钮 */}
                      {st.lottery === 'won' ? (
                        <Button
                          type="primary"
                          block
                          size="large"
                          icon={<ShoppingCartOutlined />}
                          onClick={() => handleRushBuy(p.id)}
                          style={{
                            height: 44, fontWeight: 650, borderRadius: 10,
                            background: 'linear-gradient(135deg, #f04e2c, #f97316)',
                            border: 'none',
                          }}
                        >
                          立即抢购
                        </Button>
                      ) : st.lottery === 'lost' ? (
                        <div style={{
                          textAlign: 'center', padding: '8px 0',
                          background: '#f8fafc', borderRadius: 10,
                        }}>
                          <FrownOutlined style={{ color: '#94a3b8', fontSize: 16, marginRight: 6 }} />
                          <Text style={{ color: '#94a3b8', fontSize: 13 }}>未中签</Text>
                        </div>
                      ) : (
                        <Button
                          type="primary"
                          ghost
                          block
                          size="large"
                          icon={st.lottery === 'loading' ? undefined : <TrophyOutlined />}
                          loading={st.lottery === 'loading'}
                          onClick={() => handleLottery(p.id)}
                          style={{
                            height: 44, fontWeight: 650, borderRadius: 10,
                            borderColor: '#4f46e5', color: '#4f46e5',
                          }}
                        >
                          {st.lottery === 'loading' ? '抽签中...' : '参与抽签'}
                        </Button>
                      )}
                    </Card>
                  </Badge.Ribbon>
                </Col>
              )
            })}
          </Row>
        )}
      </section>

      {/* 规则说明 */}
      <section style={{
        maxWidth: 1200, margin: '0 auto 60px', padding: '0 28px',
      }}>
        <Card style={{ borderRadius: 14, background: '#f8fafc', border: '1px solid #e8e6f0' }}>
          <Title level={5} style={{ fontWeight: 700, marginBottom: 16 }}>
            <TrophyOutlined style={{ marginRight: 8, color: '#f04e2c' }} />
            秒杀抽签规则
          </Title>
          <Row gutter={[24, 8]}>
            {[
              { step: '1', title: '登录参与', desc: '登录后点击"参与抽签"即可报名' },
              { step: '2', title: '随机抽签', desc: '系统随机抽取中签用户，中签率约20%' },
              { step: '3', title: '中签下单', desc: '中签后获得秒杀资格，可立即下单抢购' },
              { step: '4', title: '限时支付', desc: '下单后30分钟内完成支付，逾期自动取消' },
            ].map((rule) => (
              <Col key={rule.step} xs={12} md={6}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%',
                    background: '#4f46e5', color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, fontWeight: 700, flexShrink: 0,
                  }}>
                    {rule.step}
                  </div>
                  <div>
                    <Text strong style={{ fontSize: 14 }}>{rule.title}</Text>
                    <br />
                    <Text style={{ fontSize: 12, color: '#94a3b8' }}>{rule.desc}</Text>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      </section>
    </div>
  )
}
