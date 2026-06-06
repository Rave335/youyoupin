import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Button, Card } from 'antd'
import {
  GiftOutlined,
  UserOutlined,
  SafetyOutlined,
  SmileOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons'

const { Title, Text } = Typography

const benefits = [
  { icon: <GiftOutlined />, title: '首单95折', desc: '首次下单额外享受95折，最高可减50元', color: '#f04e2c' },
  { icon: <SafetyOutlined />, title: '7天无理由', desc: '无忧退换货，不满意随时退', color: '#4f46e5' },
  { icon: <SmileOutlined />, title: '专属客服', desc: '新人专享AI客服优先通道', color: '#059669' },
  { icon: <GiftOutlined />, title: '积分翻倍', desc: '首次购物积分翻倍，兑换好礼', color: '#f97316' },
]

export default function NewUser() {
  const navigate = useNavigate()

  return (
    <div>
      {/* Hero */}
      <section style={{
        background: 'linear-gradient(135deg, #059669 0%, #10b981 50%, #34d399 100%)',
        padding: '64px 28px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -80, left: '50%', transform: 'translateX(-50%)',
          width: 350, height: 350, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 650, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 20, background: 'rgba(255,255,255,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 34, margin: '0 auto 24px', color: '#fff',
          }}>
            <GiftOutlined />
          </div>
          <Title level={1} style={{ color: '#fff', fontWeight: 750, fontSize: 'clamp(2rem, 4vw, 2.6rem)', marginBottom: 12 }}>
            新人专属礼包
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 17, display: 'block', marginBottom: 32 }}>
            注册即可领取新人福利，首单享额外折扣
          </Text>
          <Button
            type="primary"
            size="large"
            icon={<ArrowRightOutlined />}
            onClick={() => navigate('/register')}
            style={{
              height: 52, fontWeight: 700, fontSize: 17, borderRadius: 12,
              paddingInline: 40, background: '#fff', color: '#059669',
              border: 'none',
            }}
          >
            立即注册领取
          </Button>
        </div>
      </section>

      {/* Benefits */}
      <section style={{ maxWidth: 1000, margin: '-30px auto 0', padding: '0 28px', position: 'relative', zIndex: 2 }}>
        <Row gutter={[20, 20]}>
          {benefits.map((b) => (
            <Col key={b.title} xs={12} md={6}>
              <Card hoverable className="hover-lift" style={{ borderRadius: 14, border: '1px solid #e8e6f0', textAlign: 'center' }}
                bodyStyle={{ padding: '28px 16px' }}>
                <div style={{
                  width: 50, height: 50, borderRadius: 14, background: b.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24, color: '#fff', margin: '0 auto 14px',
                }}>
                  {b.icon}
                </div>
                <Text strong style={{ fontSize: 16, display: 'block', marginBottom: 6 }}>{b.title}</Text>
                <Text style={{ color: '#94a3b8', fontSize: 13 }}>{b.desc}</Text>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      {/* How it works */}
      <section style={{ maxWidth: 800, margin: '60px auto', padding: '0 28px' }}>
        <Title level={3} style={{ fontWeight: 700, marginBottom: 32, textAlign: 'center' }}>如何领取？</Title>
        <Row gutter={[24, 24]}>
          {[
            { step: '01', title: '注册账号', desc: '使用手机号或邮箱快速注册' },
            { step: '02', title: '浏览商品', desc: '挑选心仪的商品加入购物车' },
            { step: '03', title: '下单结算', desc: '结算时自动应用新人专属折扣' },
          ].map((s) => (
            <Col key={s.step} xs={24} md={8}>
              <div style={{ textAlign: 'center', padding: '24px 16px' }}>
                <div style={{
                  fontSize: 36, fontWeight: 800, color: '#e8e6f0',
                  marginBottom: 12, letterSpacing: '-0.02em',
                }}>
                  {s.step}
                </div>
                <Text strong style={{ fontSize: 16, display: 'block', marginBottom: 6 }}>{s.title}</Text>
                <Text style={{ color: '#94a3b8', fontSize: 14 }}>{s.desc}</Text>
              </div>
            </Col>
          ))}
        </Row>
      </section>
    </div>
  )
}
