import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Spin, Button, Card, Tag } from 'antd'
import {
  ArrowRightOutlined,
  FireOutlined,
  SafetyOutlined,
  CustomerServiceOutlined,
  CarOutlined,
  UndoOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  GiftOutlined,
  PercentageOutlined,
  RocketOutlined,
} from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import ProductCard from '@/components/ProductCard'

const { Title, Text } = Typography

const SLIDE_INTERVAL = 3500

const trustBadges = [
  { icon: <SafetyOutlined />, title: '正品保障', desc: '品牌直供，严格质检' },
  { icon: <UndoOutlined />, title: '7天退换', desc: '无忧购物，极速退款' },
  { icon: <CustomerServiceOutlined />, title: 'AI 客服', desc: '智能问答，24小时在线' },
  { icon: <CarOutlined />, title: '极速物流', desc: '下单即发，全程追踪' },
]

const promoBanners = [
  { icon: <ThunderboltOutlined />, title: '限时秒杀', desc: '每日10点开抢', color: '#f04e2c', bg: '#fff2ed', path: '/flash-sale' },
  { icon: <PercentageOutlined />, title: '满200减30', desc: '全场通用', color: '#4f46e5', bg: '#eef2ff', path: '/promotions' },
  { icon: <GiftOutlined />, title: '新人礼包', desc: '注册即送优惠券', color: '#059669', bg: '#ecfdf5', path: '/new-user' },
  { icon: <RocketOutlined />, title: '新品首发', desc: '每周上新精选', color: '#7c3aed', bg: '#f5f3ff', path: '/products?sort=newest' },
]

function CountdownTimer() {
  const [left, setLeft] = useState({ h: '00', m: '00', s: '00' })

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const end = new Date(now)
      end.setHours(23, 59, 59, 999)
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
  }, [])

  return `${left.h}:${left.m}:${left.s}`
}

export default function Home() {
  const [hotProducts, setHotProducts] = useState<any[]>([])
  const [discountProducts, setDiscountProducts] = useState<any[]>([])
  const [newProducts, setNewProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [currentSlide, setCurrentSlide] = useState(0)
  const [countdown, setCountdown] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const navigate = useNavigate()

  const slides = hotProducts.length > 0
    ? hotProducts.slice(0, 5).map((p) => ({
        src: p.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect fill="#6366f1" width="600" height="450"/><text fill="#fff" font-size="40" font-family="sans-serif" font-weight="bold" x="300" y="250" text-anchor="middle">${(p.name||'热卖').slice(0,4)}</text></svg>`)}`,
        alt: p.name,
        productId: p.id,
        price: p.discount_price || p.price,
        name: p.name,
      }))
    : [
        { src: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect fill="#6366f1" width="600" height="450"/><text fill="#fff" font-size="48" font-family="sans-serif" font-weight="bold" x="300" y="250" text-anchor="middle">精选好物</text></svg>')}`, alt: '精选好物', productId: null, price: null, name: '精选好物' },
      ]

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length)
    }, SLIDE_INTERVAL)
  }, [slides.length])

  useEffect(() => {
    Promise.all([
      productsAPI.getHot(),
      productsAPI.list({ page_size: 50 }),
    ]).then(([hotRes, listRes]) => {
      const hots = hotRes.data || []
      const all = listRes.data?.items || []
      setHotProducts(hots)

      // 限时特惠: 有折扣的商品
      const discounted = all.filter((p: any) => p.discount_price && p.discount_price < p.price)
      setDiscountProducts(discounted.slice(0, 6))

      // 新品推荐: 取前6个
      setNewProducts(all.slice(0, 8))
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    resetTimer()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [resetTimer])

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

  const goToSlide = (index: number) => {
    setCurrentSlide(index)
    resetTimer()
  }

  return (
    <div>
      {/* ── Hero ── */}
      <section style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        minHeight: 'calc(100dvh - 64px)',
        padding: '40px 0 80px',
        overflow: 'hidden',
        background: 'linear-gradient(160deg, #faf9fe 0%, #eef2ff 30%, #f0f4ff 60%, #faf5f3 100%)',
      }}>
        {/* 装饰光斑 */}
        <div style={{
          position: 'absolute',
          top: -120, right: -80,
          width: 420, height: 420,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(79,70,229,0.08) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute',
          bottom: -60, left: -100,
          width: 360, height: 360,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(240,78,44,0.06) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        {/* 浮动装饰点 */}
        <div className="float-dot" style={{
          position: 'absolute', top: '18%', left: '8%',
          width: 8, height: 8, borderRadius: '50%',
          background: '#4f46e5', opacity: 0.25, pointerEvents: 'none',
        }} />
        <div className="float-dot" style={{
          position: 'absolute', top: '28%', right: '12%',
          width: 6, height: 6, borderRadius: '50%',
          background: '#f04e2c', opacity: 0.2, pointerEvents: 'none',
        }} />
        <div className="float-dot" style={{
          position: 'absolute', bottom: '22%', left: '22%',
          width: 5, height: 5, borderRadius: '50%',
          background: '#818cf8', opacity: 0.22, pointerEvents: 'none',
        }} />

        <Row gutter={[56, 40]} align="middle" style={{ maxWidth: 1200, margin: '0 auto', width: '100%', padding: '0 28px', position: 'relative', zIndex: 1 }}>
          {/* 左侧文字 */}
          <Col xs={24} md={13}>
            <div style={{ maxWidth: 560 }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: '#eef2ff',
                borderRadius: 20,
                padding: '6px 16px',
                marginBottom: 24,
              }}>
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: '#4f46e5',
                  boxShadow: '0 0 0 3px rgba(79,70,229,0.2)',
                }} />
                <Text style={{ fontSize: 13, color: '#4f46e5', fontWeight: 600, letterSpacing: '0.04em' }}>
                  优有品 · 品质生活新体验
                </Text>
              </div>

              <Title level={1} style={{
                fontSize: 'clamp(2.6rem, 5.5vw, 3.8rem)',
                fontWeight: 750,
                lineHeight: 1.1,
                letterSpacing: '-0.025em',
                margin: '0 0 20px',
                color: '#0f172a',
              }}>
                品质生活，
                <br />
                <span className="gradient-text">触手可及</span>
              </Title>

              <Text style={{
                fontSize: 17,
                color: '#475569',
                lineHeight: 1.75,
                display: 'block',
                maxWidth: 460,
                marginBottom: 36,
              }}>
                精选全球好物，正品保障，7天无理由退换。AI 智能客服随时在线，让每一次购物都充满惊喜。
              </Text>

              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<ArrowRightOutlined />}
                  onClick={() => navigate('/products')}
                  className="btn-pulse"
                  style={{
                    height: 50,
                    paddingInline: 32,
                    fontSize: 16,
                    fontWeight: 620,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                    border: 'none',
                  }}
                >
                  探索商品
                </Button>
                <Button
                  size="large"
                  onClick={() => navigate('/products?sort=sales')}
                  style={{
                    height: 50,
                    paddingInline: 28,
                    fontSize: 16,
                    fontWeight: 600,
                    borderRadius: 12,
                    borderColor: '#c7c3d8',
                    color: '#475569',
                  }}
                >
                  热销爆款
                </Button>
              </div>

              {/* Hero 数据小卡片 */}
              <div style={{ display: 'flex', gap: 32, marginTop: 40 }}>
                {[
                  { num: '10,000+', label: '精选商品' },
                  { num: '500万+', label: '累计用户' },
                  { num: '99.7%', label: '好评率' },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div style={{ fontSize: 24, fontWeight: 750, color: '#0f172a', letterSpacing: '-0.01em' }}>
                      {stat.num}
                    </div>
                    <Text style={{ fontSize: 13, color: '#94a3b8' }}>{stat.label}</Text>
                  </div>
                ))}
              </div>
            </div>
          </Col>

          {/* 右侧轮播 */}
          <Col xs={24} md={11}>
            <div style={{
              position: 'relative',
              aspectRatio: '4/3',
              borderRadius: 20,
              overflow: 'hidden',
              background: '#e8ecf1',
              boxShadow: '0 32px 80px rgba(79,70,229,0.10), 0 8px 24px rgba(0,0,0,0.06)',
              cursor: slides.length > 1 ? 'pointer' : 'default',
            }}>
              {slides.map((slide, i) => (
                <img
                  key={i}
                  src={slide.src}
                  alt={slide.alt}
                  onClick={() => slide.productId && navigate(`/products/${slide.productId}`)}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    opacity: i === currentSlide ? 1 : 0,
                    transition: 'opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              ))}

              {slides[currentSlide]?.name && (
                <div style={{
                  position: 'absolute',
                  bottom: 0, left: 0, right: 0,
                  padding: '16px 22px',
                  background: 'linear-gradient(transparent, rgba(0,0,0,0.6))',
                }}>
                  <div style={{ color: '#fff', fontSize: 15, fontWeight: 650 }}>
                    {slides[currentSlide].name}
                  </div>
                  {slides[currentSlide].price != null && (
                    <div style={{ color: '#fff', fontSize: 20, fontWeight: 750, marginTop: 2 }}>
                      ¥{slides[currentSlide].price}
                    </div>
                  )}
                </div>
              )}

              {slides.length > 1 && (
                <div style={{
                  position: 'absolute',
                  bottom: 70,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: 8,
                }}>
                  {slides.map((_, i) => (
                    <button
                      key={i}
                      onClick={(e) => { e.stopPropagation(); goToSlide(i) }}
                      aria-label={`切换到第 ${i + 1} 张`}
                      style={{
                        width: i === currentSlide ? 24 : 8,
                        height: 8,
                        borderRadius: 4,
                        border: 'none',
                        background: i === currentSlide ? '#fff' : 'rgba(255,255,255,0.45)',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        padding: 0,
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </Col>
        </Row>
      </section>

      {/* ── Promo Banner 促销活动条 ── */}
      <section style={{ maxWidth: 1200, margin: '-20px auto 0', padding: '0 28px', position: 'relative', zIndex: 2 }}>
        <Row gutter={[16, 16]}>
          {promoBanners.map((banner) => (
            <Col key={banner.title} xs={12} md={6}>
              <div
                onClick={() => banner.path && navigate(banner.path)}
                style={{ cursor: banner.path ? 'pointer' : 'default' }}
              >
                <Card
                  hoverable
                  className="hover-lift"
                  style={{
                    borderRadius: 14,
                    border: '1px solid #e8e6f0',
                    background: banner.bg,
                  }}
                  bodyStyle={{ padding: '18px 16px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 42, height: 42, borderRadius: 12,
                      background: banner.color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 20, color: '#fff',
                    }}>
                      {banner.icon}
                    </div>
                    <div>
                      <Text strong style={{ fontSize: 15, color: '#0f172a', display: 'block' }}>
                        {banner.title}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#94a3b8' }}>{banner.desc}</Text>
                    </div>
                  </div>
                </Card>
              </div>
            </Col>
          ))}
        </Row>
      </section>

      {/* ── Flash Sale 限时特惠 ── */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 28px 0' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 32,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              background: 'linear-gradient(135deg, #f04e2c, #f97316)',
              borderRadius: 12,
              padding: '8px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}>
              <ThunderboltOutlined style={{ fontSize: 22, color: '#fff' }} />
              <Title level={4} style={{ margin: 0, color: '#fff', fontWeight: 700, fontSize: 20 }}>
                限时特惠
              </Title>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ClockCircleOutlined style={{ fontSize: 18, color: '#f04e2c' }} />
              <Text style={{ fontSize: 14, color: '#475569' }}>距本场结束</Text>
              <span style={{
                fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                fontSize: 20,
                fontWeight: 750,
                color: '#f04e2c',
                background: '#fff2ed',
                padding: '4px 12px',
                borderRadius: 8,
                letterSpacing: '0.04em',
              }}>
                {countdown}
              </span>
            </div>
          </div>
          <Button type="link" onClick={() => navigate('/products?sort=price_asc')} style={{ fontWeight: 600, fontSize: 15 }}>
            更多特惠 <ArrowRightOutlined />
          </Button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
        ) : discountProducts.length > 0 ? (
          <Row gutter={[24, 24]}>
            {discountProducts.map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={8}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
        ) : (
          <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>暂无特惠商品</div>
        )}
      </section>

      {/* ── Hot Products 热销爆款 ── */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 28px 0' }}>
        <div style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 32,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, #f04e2c, #f97316)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <FireOutlined style={{ fontSize: 18, color: '#fff' }} />
            </div>
            <div>
              <Title level={3} style={{ margin: 0, fontWeight: 700, fontSize: 24 }}>热销爆款</Title>
              <Text style={{ fontSize: 13, color: '#94a3b8' }}>大家都在买的精选好物</Text>
            </div>
          </div>
          <Button type="link" onClick={() => navigate('/products?sort=sales')} style={{ fontWeight: 600, fontSize: 15 }}>
            查看全部 <ArrowRightOutlined />
          </Button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
        ) : (
          <Row gutter={[24, 24]}>
            {hotProducts.slice(0, 8).map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
        )}
      </section>

      {/* ── New Arrivals 新品推送 ── */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 28px 0' }}>
        <div style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 32,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, #7c3aed, #a78bfa)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <RocketOutlined style={{ fontSize: 18, color: '#fff' }} />
            </div>
            <div>
              <Title level={3} style={{ margin: 0, fontWeight: 700, fontSize: 24 }}>新品上架</Title>
              <Text style={{ fontSize: 13, color: '#94a3b8' }}>每周精选新品，抢先体验</Text>
            </div>
          </div>
          <Button type="link" onClick={() => navigate('/products')} style={{ fontWeight: 600, fontSize: 15 }}>
            全部新品 <ArrowRightOutlined />
          </Button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
        ) : (
          <Row gutter={[24, 24]}>
            {newProducts.map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
        )}
      </section>

      {/* ── Trust strip ── */}
      <section style={{
        borderTop: '1px solid #e8e6f0',
        padding: '48px 28px',
        maxWidth: 1200,
        margin: '56px auto 0',
      }}>
        <Row gutter={[32, 28]} justify="center">
          {trustBadges.map((item) => (
            <Col key={item.title} xs={12} md={6}>
              <div style={{
                textAlign: 'center',
                padding: '20px 12px',
                borderRadius: 14,
                transition: 'background 0.25s',
              }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#f5f4fa')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                <div style={{ fontSize: 28, color: '#4f46e5', marginBottom: 10 }}>{item.icon}</div>
                <Text strong style={{ fontSize: 16, color: '#0f172a', display: 'block', marginBottom: 4 }}>
                  {item.title}
                </Text>
                <Text style={{ color: '#94a3b8', fontSize: 13 }}>{item.desc}</Text>
              </div>
            </Col>
          ))}
        </Row>
      </section>
    </div>
  )
}
