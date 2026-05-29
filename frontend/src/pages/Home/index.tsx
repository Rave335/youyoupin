import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Spin, Button } from 'antd'
import { ArrowRightOutlined, FireOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import ProductCard from '@/components/ProductCard'

const { Title, Text } = Typography

export default function Home() {
  const [hotProducts, setHotProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    productsAPI.getHot().then((res) => {
      setHotProducts(res.data || [])
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      {/* ── Hero ── */}
      <section style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        minHeight: 'calc(100dvh - 64px - 48px)',
        padding: '0 0 64px',
      }}>
        <Row gutter={[48, 32]} align="middle" style={{ maxWidth: 1200, margin: '0 auto', width: '100%', padding: '0 24px' }}>
          <Col xs={24} md={13}>
            <div style={{ maxWidth: 540 }}>
              <Text
                style={{
                  fontSize: 13,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  color: '#2c3e7b',
                  fontWeight: 600,
                }}
              >
                Daily essentials, delivered
              </Text>
              <Title
                level={1}
                style={{
                  fontSize: 'clamp(2.2rem, 5vw, 3.4rem)',
                  fontWeight: 700,
                  lineHeight: 1.12,
                  letterSpacing: '-0.02em',
                  margin: '16px 0 20px',
                  color: '#1a1a24',
                }}
              >
                品质生活，
                <br />
                触手可及
              </Title>
              <Text
                style={{
                  fontSize: 17,
                  color: '#5c6370',
                  lineHeight: 1.7,
                  display: 'block',
                  maxWidth: 440,
                  marginBottom: 32,
                }}
              >
                精选好物，正品保障，7天无理由退换。AI 智能客服随时为您解答疑问。
              </Text>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                <Button
                  type="primary"
                  size="large"
                  icon={<ArrowRightOutlined />}
                  onClick={() => navigate('/products')}
                  style={{ height: 48, paddingInline: 28, fontSize: 16, fontWeight: 600 }}
                >
                  探索商品
                </Button>
                <Button
                  size="large"
                  onClick={() => navigate('/products?sort=sales')}
                  style={{ height: 48, paddingInline: 28, fontSize: 16 }}
                >
                  热销爆款
                </Button>
              </div>
            </div>
          </Col>
          <Col xs={24} md={11}>
            <div style={{
              aspectRatio: '4/3',
              borderRadius: 16,
              overflow: 'hidden',
              background: '#e8ecf1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 24px 64px rgba(0,0,0,0.08)',
            }}>
              <img
                src="https://picsum.photos/seed/ecommerce-hero/600/450"
                alt="精选商品"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          </Col>
        </Row>
      </section>

      {/* ── Hot Products ── */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px 64px' }}>
        <div style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 28,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FireOutlined style={{ fontSize: 22, color: '#e85d3a' }} />
            <Title level={3} style={{ margin: 0, fontWeight: 700 }}>
              热销爆款
            </Title>
          </div>
          <Button type="link" onClick={() => navigate('/products?sort=sales')} style={{ fontWeight: 500 }}>
            查看全部 <ArrowRightOutlined />
          </Button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
        ) : (
          <Row gutter={[20, 20]}>
            {hotProducts.map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
        )}
      </section>

      {/* ── Trust strip ── */}
      <section style={{
        borderTop: '1px solid #e8ecf1',
        padding: '40px 24px',
        maxWidth: 1200,
        margin: '0 auto',
      }}>
        <Row gutter={[32, 24]} justify="center">
          {[
            { title: '正品保障', desc: '品牌直供，严格质检' },
            { title: '7天退换', desc: '无忧购物，极速退款' },
            { title: 'AI 客服', desc: '智能问答，24小时在线' },
            { title: '极速物流', desc: '下单即发，全程追踪' },
          ].map((item) => (
            <Col key={item.title} xs={12} md={6}>
              <div style={{ textAlign: 'center' }}>
                <Text strong style={{ fontSize: 16, color: '#1e1e24' }}>{item.title}</Text>
                <br />
                <Text style={{ color: '#8c93a0', fontSize: 14 }}>{item.desc}</Text>
              </div>
            </Col>
          ))}
        </Row>
      </section>
    </div>
  )
}
