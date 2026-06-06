import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Spin, Button, Card, message, Empty } from 'antd'
import { EyeOutlined, ShoppingCartOutlined } from '@ant-design/icons'
import client from '@/api/client'
import { useCartStore } from '@/stores/useCartStore'

const { Title, Text } = Typography

export default function BrowsingHistory() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const fetchHistory = useCallback(async () => {
    setLoading(true)
    try {
      const res = await client.get('/browsing-history', { params: { page_size: 20 } })
      setItems(res.data.items || [])
    } catch { message.error('加载足迹失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchHistory() }, [fetchHistory])

  const handleAddToCart = async (productId: number) => {
    try {
      await useCartStore.getState().addItem(productId, 1)
      message.success('已添加到购物车')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '添加失败')
    }
  }

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
      <Title level={2} style={{ fontWeight: 700, marginBottom: 32 }}>
        <EyeOutlined style={{ color: '#4f46e5', marginRight: 10 }} />我的足迹
        <Text style={{ fontSize: 14, fontWeight: 400, color: '#94a3b8', marginLeft: 12 }}>最近浏览的 20 个商品</Text>
      </Title>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
      ) : items.length === 0 ? (
        <Empty description="还没有浏览记录" style={{ padding: 80 }}>
          <Button type="primary" onClick={() => navigate('/products')}>去逛逛</Button>
        </Empty>
      ) : (
        <Row gutter={[20, 20]}>
          {items.map((item) => (
            <Col key={item.id} xs={24} sm={12} md={8} lg={6}>
              <Card
                hoverable
                style={{ borderRadius: 14, overflow: 'hidden' }}
                cover={
                  <div onClick={() => navigate(`/products/${item.product_id}`)} style={{ cursor: 'pointer', height: 200, overflow: 'hidden', background: '#f1f5f9' }}>
                    <img src={item.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect fill="#e8e6f0" width="400" height="300"/><text fill="#94a3b8" font-size="40" font-family="sans-serif" x="200" y="170" text-anchor="middle">${(item.name||'商品').slice(0,2)}</text></svg>`)}`} alt={item.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                }
                styles={{ body: { padding: '14px' } }}
              >
                <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 4, cursor: 'pointer' }}
                  ellipsis={{ tooltip: item.name }}
                  onClick={() => navigate(`/products/${item.product_id}`)}>
                  {item.name}
                </Text>
                <Text style={{ fontSize: 12, color: '#94a3b8', display: 'block', marginBottom: 10 }}>
                  {new Date(item.viewed_at).toLocaleString()}
                </Text>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 12 }}>
                  <Text style={{ fontSize: 18, fontWeight: 750, color: '#e85d3a' }}>
                    ¥{item.discount_price || item.price}
                  </Text>
                  {item.discount_price && item.discount_price < item.price && (
                    <Text delete style={{ color: '#94a3b8', fontSize: 12 }}>¥{item.price}</Text>
                  )}
                </div>
                <Button size="small" icon={<ShoppingCartOutlined />} type="primary" block
                  onClick={() => handleAddToCart(item.product_id)}
                  disabled={item.status !== 'published' || item.stock === 0}>
                  加入购物车
                </Button>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  )
}
