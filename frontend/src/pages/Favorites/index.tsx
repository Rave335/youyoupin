import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Typography, Spin, Button, Card, message, Empty } from 'antd'
import { HeartFilled, ShoppingCartOutlined, DeleteOutlined } from '@ant-design/icons'
import { favoritesAPI } from '@/api/favorites'
import { useCartStore } from '@/stores/useCartStore'

const { Title, Text } = Typography

export default function Favorites() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const fetchFavorites = useCallback(async () => {
    setLoading(true)
    try {
      const res = await favoritesAPI.list({ page_size: 50 })
      setItems(res.data.items || [])
    } catch { message.error('加载收藏失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchFavorites() }, [fetchFavorites])

  const handleRemove = async (productId: number) => {
    try {
      await favoritesAPI.remove(productId)
      message.success('已取消收藏')
      setItems((prev) => prev.filter((i) => i.product_id !== productId))
    } catch { message.error('操作失败') }
  }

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
        <HeartFilled style={{ color: '#e85d3a', marginRight: 10 }} />我的收藏
      </Title>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
      ) : items.length === 0 ? (
        <Empty description="还没有收藏商品" style={{ padding: 80 }}>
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
                <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 8, cursor: 'pointer' }}
                  ellipsis={{ tooltip: item.name }}
                  onClick={() => navigate(`/products/${item.product_id}`)}>
                  {item.name}
                </Text>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 12 }}>
                  <Text style={{ fontSize: 20, fontWeight: 750, color: '#e85d3a' }}>
                    ¥{item.discount_price || item.price}
                  </Text>
                  {item.discount_price && item.discount_price < item.price && (
                    <Text delete style={{ color: '#94a3b8', fontSize: 12 }}>¥{item.price}</Text>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button size="small" icon={<ShoppingCartOutlined />} type="primary"
                    onClick={() => handleAddToCart(item.product_id)}
                    disabled={item.status !== 'published' || item.stock === 0}>
                    加购
                  </Button>
                  <Button size="small" icon={<DeleteOutlined />} danger
                    onClick={() => handleRemove(item.product_id)} />
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  )
}
