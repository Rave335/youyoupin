import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Row, Col, Image, Typography, Button, Tag, Spin, message, Divider, InputNumber } from 'antd'
import { ShoppingCartOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import { cartAPI } from '@/api/cart'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Paragraph, Text } = Typography

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    productsAPI.getById(Number(id))
      .then((res) => setProduct(res.data))
      .finally(() => setLoading(false))
  }, [id])

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      message.warning('请先登录')
      navigate('/login')
      return
    }
    setAdding(true)
    try {
      await cartAPI.addItem({ product_id: Number(id), quantity })
      message.success('已添加到购物车')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '添加失败')
    } finally {
      setAdding(false)
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 100 }}><Spin size="large" /></div>
  if (!product) return <div style={{ textAlign: 'center', padding: 100 }}>商品不存在</div>

  const finalPrice = product.discount_price || product.price
  const hasDiscount = product.discount_price && product.discount_price < product.price
  const discountPct = hasDiscount
    ? Math.round((1 - product.discount_price / product.price) * 100)
    : 0

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <Row gutter={[56, 32]}>
        {/* Image */}
        <Col xs={24} md={11}>
          <div style={{
            borderRadius: 16,
            overflow: 'hidden',
            background: '#f2f3f7',
            boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
          }}>
            <Image
              src={product.cover_image || 'https://picsum.photos/seed/default/600/600'}
              alt={product.name}
              style={{ width: '100%', display: 'block' }}
              preview={{ mask: '点击查看大图' }}
            />
          </div>
        </Col>

        {/* Info */}
        <Col xs={24} md={13}>
          <div style={{ maxWidth: 480 }}>
            {hasDiscount && (
              <Tag
                color="#e85d3a"
                style={{ borderRadius: 4, fontWeight: 600, marginBottom: 12, fontSize: 13 }}
              >
                限时优惠 -{discountPct}%
              </Tag>
            )}
            <Title level={2} style={{ fontWeight: 700, fontSize: 28, lineHeight: 1.3, marginBottom: 16, color: '#1e1e24' }}>
              {product.name}
            </Title>

            {/* Price block */}
            <div style={{
              background: '#f8f9fb',
              borderRadius: 12,
              padding: '20px 24px',
              marginBottom: 20,
            }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <span style={{ fontSize: 32, color: '#e85d3a', fontWeight: 700, lineHeight: 1 }}>
                  ¥{finalPrice}
                </span>
                {hasDiscount && (
                  <span style={{ fontSize: 18, textDecoration: 'line-through', color: '#b0b7c3' }}>
                    ¥{product.price}
                  </span>
                )}
              </div>
              <div style={{ marginTop: 10, display: 'flex', gap: 24, color: '#8c93a0', fontSize: 14 }}>
                <span>已售 <Text strong style={{ color: '#1e1e24' }}>{product.sales_count.toLocaleString()}</Text></span>
                <span>
                  库存{' '}
                  {product.stock > 0 ? (
                    <Text strong style={{ color: '#2d6a4f' }}>{product.stock}</Text>
                  ) : (
                    <Tag color="default" style={{ margin: 0 }}>缺货</Tag>
                  )}
                </span>
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <Paragraph style={{ fontSize: 15, color: '#5c6370', lineHeight: 1.7, marginBottom: 24 }}>
                {product.description}
              </Paragraph>
            )}

            <Divider style={{ margin: '0 0 24px' }} />

            {/* Quantity + Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
              <Text style={{ color: '#5c6370' }}>数量</Text>
              <InputNumber
                min={1}
                max={product.stock}
                value={quantity}
                onChange={(v) => setQuantity(v || 1)}
                size="large"
                style={{ width: 100 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 14 }}>
              <Button
                type="primary"
                size="large"
                icon={<ShoppingCartOutlined />}
                loading={adding}
                onClick={handleAddToCart}
                disabled={product.stock === 0}
                style={{ height: 48, paddingInline: 28, fontSize: 16, fontWeight: 600 }}
              >
                加入购物车
              </Button>
              <Button
                size="large"
                icon={<ThunderboltOutlined />}
                disabled={product.stock === 0}
                onClick={() => {
                  handleAddToCart().then(() => navigate('/checkout'))
                }}
                style={{
                  height: 48,
                  paddingInline: 28,
                  fontSize: 16,
                  fontWeight: 600,
                  borderColor: '#e85d3a',
                  color: '#e85d3a',
                }}
              >
                立即购买
              </Button>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  )
}
