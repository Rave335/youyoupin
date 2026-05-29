import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Row, Col, Image, Typography, Button, Tag, Spin, message, Divider, InputNumber } from 'antd'
import { ShoppingCartOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import { cartAPI } from '@/api/cart'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Paragraph } = Typography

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

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
  if (!product) return <div style={{ textAlign: 'center', padding: 80 }}>商品不存在</div>

  return (
    <Row gutter={[48, 24]}>
      <Col xs={24} md={10}>
        <Image
          src={product.cover_image || 'https://picsum.photos/seed/default/600/600'}
          alt={product.name}
          style={{ borderRadius: 8, width: '100%' }}
        />
      </Col>
      <Col xs={24} md={14}>
        <Title level={2}>{product.name}</Title>
        <div style={{ margin: '16px 0' }}>
          {product.discount_price ? (
            <>
              <span style={{ fontSize: 28, color: '#f5222d', fontWeight: 'bold', marginRight: 12 }}>
                ¥{product.discount_price}
              </span>
              <span style={{ fontSize: 18, textDecoration: 'line-through', color: '#999' }}>
                ¥{product.price}
              </span>
              <Tag color="red" style={{ marginLeft: 8 }}>
                {Math.round((1 - product.discount_price / product.price) * 100)}% OFF
              </Tag>
            </>
          ) : (
            <span style={{ fontSize: 28, color: '#f5222d', fontWeight: 'bold' }}>
              ¥{product.price}
            </span>
          )}
        </div>
        <div style={{ margin: '12px 0', color: '#666' }}>
          <span>已售 {product.sales_count}</span>
          <Divider type="vertical" />
          <span>库存 {product.stock > 0 ? product.stock : <Tag color="red">缺货</Tag>}</span>
        </div>
        <Paragraph style={{ fontSize: 15, color: '#555', margin: '16px 0' }}>
          {product.description}
        </Paragraph>
        <Divider />
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span>数量：</span>
          <InputNumber min={1} max={product.stock} value={quantity} onChange={(v) => setQuantity(v || 1)} />
        </div>
        <div style={{ marginTop: 24, display: 'flex', gap: 16 }}>
          <Button
            type="primary"
            size="large"
            icon={<ShoppingCartOutlined />}
            loading={adding}
            onClick={handleAddToCart}
            disabled={product.stock === 0}
          >
            加入购物车
          </Button>
          <Button
            type="primary"
            danger
            size="large"
            icon={<ThunderboltOutlined />}
            disabled={product.stock === 0}
            onClick={() => {
              handleAddToCart().then(() => navigate('/checkout'))
            }}
          >
            立即购买
          </Button>
        </div>
      </Col>
    </Row>
  )
}
