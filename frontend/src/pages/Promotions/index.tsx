import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Button, Card } from 'antd'
import {
  PercentageOutlined,
  ShoppingCartOutlined,
  GiftOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons'

const { Title, Text } = Typography

const promotions = [
  {
    icon: <PercentageOutlined />,
    title: '满200减30',
    desc: '全场商品通用，下单自动减免',
    color: '#4f46e5',
    bg: '#eef2ff',
    rule: '单笔订单满200元，结算时自动立减30元。不限品类，不限次数，每次下单均可享受。',
    action: '去购物',
    path: '/products',
  },
  {
    icon: <GiftOutlined />,
    title: '新人礼包',
    desc: '注册即送，首单专享优惠',
    color: '#059669',
    bg: '#ecfdf5',
    rule: '新用户注册后自动获得新人优惠。首次下单额外享受95折优惠，最高可减50元。',
    action: '立即注册',
    path: '/register',
  },
]

export default function Promotions() {
  const navigate = useNavigate()

  return (
    <div>
      {/* Hero */}
      <section style={{
        background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)',
        padding: '64px 28px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -60, right: -60,
          width: 300, height: 300, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)',
          pointerEvents: 'none',
        }} />
        <div style={{ maxWidth: 700, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <Title level={1} style={{ color: '#fff', fontWeight: 750, fontSize: 'clamp(2rem, 4vw, 2.8rem)', marginBottom: 12 }}>
            超值优惠活动
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 17 }}>
            全场满200减30，新用户注册即享首单优惠
          </Text>
        </div>
      </section>

      {/* Promo Cards */}
      <section style={{ maxWidth: 1000, margin: '-40px auto 0', padding: '0 28px', position: 'relative', zIndex: 2 }}>
        <Row gutter={[24, 24]}>
          {promotions.map((promo) => (
            <Col key={promo.title} xs={24} md={12}>
              <Card
                className="hover-lift"
                style={{ borderRadius: 16, border: '1px solid #e8e6f0', overflow: 'hidden' }}
                bodyStyle={{ padding: 0 }}
              >
                <div style={{ padding: '32px 28px 24px', background: promo.bg }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: 14,
                    background: promo.color, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    fontSize: 26, color: '#fff', marginBottom: 20,
                  }}>
                    {promo.icon}
                  </div>
                  <Title level={3} style={{ fontWeight: 700, marginBottom: 8 }}>{promo.title}</Title>
                  <Text style={{ fontSize: 15, color: '#475569' }}>{promo.desc}</Text>
                </div>
                <div style={{ padding: '20px 28px 28px' }}>
                  <Text style={{ color: '#64748b', fontSize: 14, lineHeight: 1.8, display: 'block', marginBottom: 24 }}>
                    {promo.rule}
                  </Text>
                  <Button
                    type="primary"
                    size="large"
                    icon={<ArrowRightOutlined />}
                    onClick={() => navigate(promo.path)}
                    style={{
                      height: 46, fontWeight: 650, borderRadius: 10, paddingInline: 28,
                      background: promo.color, border: 'none',
                    }}
                  >
                    {promo.action}
                  </Button>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      {/* FAQ */}
      <section style={{ maxWidth: 800, margin: '60px auto', padding: '0 28px' }}>
        <Title level={3} style={{ fontWeight: 700, marginBottom: 28, textAlign: 'center' }}>常见问题</Title>
        {[
          { q: '满200减30可以和其他优惠叠加吗？', a: '满减优惠可与商品折扣叠加，但不能与其他满减券同时使用。' },
          { q: '不满200元能享受优惠吗？', a: '未满200元按商品实际金额结算，不享受满减优惠。建议凑单后再下单。' },
          { q: '新人礼包有使用期限吗？', a: '新人优惠自注册之日起30天内有效，请在此期间内完成首次下单。' },
          { q: '退换货后优惠会退回吗？', a: '整单退货则优惠资格退回；部分退货不退回优惠，按实际支付金额退款。' },
        ].map((faq, i) => (
          <Card key={i} style={{ marginBottom: 12, borderRadius: 10, border: '1px solid #e8e6f0' }}
            bodyStyle={{ padding: '18px 24px' }}>
            <Text strong style={{ fontSize: 15, display: 'block', marginBottom: 6 }}>{faq.q}</Text>
            <Text style={{ color: '#64748b', fontSize: 14 }}>{faq.a}</Text>
          </Card>
        ))}
      </section>
    </div>
  )
}
