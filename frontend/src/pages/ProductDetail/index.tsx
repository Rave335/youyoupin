import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Row, Col, Image, Typography, Button, Tag, Spin, message, Divider, InputNumber, Rate, List, Form, Input, Card, Popconfirm, Alert } from 'antd'
import { ShoppingCartOutlined, ThunderboltOutlined, StarOutlined, CheckCircleOutlined, HeartOutlined, HeartFilled, CustomerServiceOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import { favoritesAPI } from '@/api/favorites'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCartStore } from '@/stores/useCartStore'
import { useChatStore } from '@/stores/useChatStore'
import client from '@/api/client'

const { Title, Paragraph, Text } = Typography

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const [reviews, setReviews] = useState<any[]>([])
  const [reviewsTotal, setReviewsTotal] = useState(0)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [reviewForm] = Form.useForm()
  const [submittingReview, setSubmittingReview] = useState(false)
  const [canReview, setCanReview] = useState(false)
  const [alreadyReviewed, setAlreadyReviewed] = useState(false)
  const [favorited, setFavorited] = useState(false)
  const [favToggling, setFavToggling] = useState(false)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    productsAPI.getById(Number(id))
      .then((res) => setProduct(res.data))
      .finally(() => setLoading(false))
    loadReviews()
    if (isAuthenticated) {
      checkCanReview()
      favoritesAPI.check(Number(id)).then((res) => setFavorited(res.data.favorited)).catch(() => {})
      client.post('/browsing-history', { product_id: Number(id) }).catch(() => {})
    }
  }, [id, isAuthenticated])

  const loadReviews = async () => {
    try {
      const res = await client.get(`/reviews/products/${id}/reviews`)
      setReviews(res.data.items || [])
      setReviewsTotal(res.data.total || 0)
      setCurrentUserId(res.data.current_user_id ?? null)
    } catch {}
  }

  const checkCanReview = async () => {
    try {
      const res = await client.get(`/reviews/products/${id}/can-review`)
      setCanReview(res.data.can_review ?? false)
      setAlreadyReviewed(res.data.already_reviewed ?? false)
    } catch { setCanReview(false); setAlreadyReviewed(false) }
  }

  const handleSubmitReview = async (values: { rating: number; content: string }) => {
    setSubmittingReview(true)
    try {
      await client.post(`/reviews/products/${id}/reviews`, values)
      message.success('评价提交成功')
      reviewForm.resetFields()
      loadReviews()
      checkCanReview()
    } catch (err: any) {
      message.error(err.response?.data?.detail || '评价失败')
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleDeleteReview = async (reviewId: number) => {
    try {
      await client.delete(`/reviews/${reviewId}`)
      message.success('评价已删除')
      loadReviews()
      checkCanReview()
    } catch {
      message.error('删除失败')
    }
  }

  const toggleFavorite = async () => {
    if (!isAuthenticated) { message.warning('请先登录'); navigate('/login'); return }
    setFavToggling(true)
    try {
      if (favorited) {
        await favoritesAPI.remove(Number(id))
        setFavorited(false)
        message.success('已取消收藏')
      } else {
        await favoritesAPI.add(Number(id))
        setFavorited(true)
        message.success('已收藏')
      }
    } catch (err: any) {
      if (err.response?.status !== 409) message.error('操作失败')
    } finally { setFavToggling(false) }
  }

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      message.warning('请先登录')
      navigate('/login')
      return
    }
    setAdding(true)
    try {
      await useCartStore.getState().addItem(Number(id), quantity)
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
        {/* 商品图片 */}
        <Col xs={24} md={11}>
          <div style={{
            borderRadius: 16,
            overflow: 'hidden',
            background: '#f2f3f7',
            boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
          }}>
            <Image
              src={product.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect fill="#e8e6f0" width="600" height="600"/><text fill="#94a3b8" font-size="72" font-family="sans-serif" x="300" y="330" text-anchor="middle">${product.name.slice(0,2)}</text></svg>`)}`}
              alt={product.name}
              style={{ width: '100%', display: 'block' }}
              preview={{ mask: '点击查看大图' }}
            />
          </div>
        </Col>

        {/* 商品信息 */}
        <Col xs={24} md={13}>
          <div style={{ maxWidth: 480 }}>
            {hasDiscount && (
              <Tag
                color="#f04e2c"
                style={{ borderRadius: 4, fontWeight: 600, marginBottom: 12, fontSize: 13 }}
              >
                限时优惠 -{discountPct}%
              </Tag>
            )}
            <Title level={2} style={{ fontWeight: 700, fontSize: 28, lineHeight: 1.3, marginBottom: 16, color: '#1e1e24' }}>
              {product.name}
            </Title>

            {/* 价格区块 */}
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

            {/* 商品描述 */}
            {product.description && (
              <Paragraph style={{ fontSize: 15, color: '#5c6370', lineHeight: 1.7, marginBottom: 24 }}>
                {product.description}
              </Paragraph>
            )}

            <Divider style={{ margin: '0 0 24px' }} />

            {/* 数量 + 操作 */}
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
                  borderColor: '#f04e2c',
                  color: '#f04e2c',
                }}
              >
                立即购买
              </Button>
              <Button
                size="large"
                icon={favorited ? <HeartFilled /> : <HeartOutlined />}
                loading={favToggling}
                onClick={toggleFavorite}
                style={{
                  height: 48, width: 48,
                  fontSize: 20,
                  color: favorited ? '#e85d3a' : '#8c93a0',
                }}
              />
              <Button
                size="large"
                icon={<CustomerServiceOutlined />}
                onClick={() => {
                  const store = useChatStore.getState()
                  store.setContextProduct({ id: product.id, name: product.name })
                  store.setOpen(true)
                }}
                style={{
                  height: 48,
                  paddingInline: 20,
                  fontSize: 15,
                  fontWeight: 600,
                  borderRadius: 10,
                  borderColor: '#4f46e5',
                  color: '#4f46e5',
                }}
              >
                咨询客服
              </Button>
            </div>
          </div>
        </Col>
      </Row>

      {/* 评价区域 */}
      <Divider />
      <div style={{ marginTop: 32 }}>
        <Title level={4}>
          <StarOutlined style={{ marginRight: 8, color: '#faad14' }} />
          商品评价
          {product.rating > 0 && (
            <span style={{ fontSize: 16, fontWeight: 400, marginLeft: 12, color: '#5c6370' }}>
              {product.rating} 分
            </span>
          )}
          <Text style={{ fontSize: 14, fontWeight: 400, color: '#8c93a0', marginLeft: 8 }}>
            ({reviewsTotal} 条评价)
          </Text>
        </Title>

        {/* 评价列表 */}
        <List
          dataSource={reviews}
          locale={{ emptyText: '暂无评价，成为第一个评价的人吧' }}
          renderItem={(review: any) => {
            const isOwner = currentUserId !== null && review.user_id === currentUserId
            return (
              <List.Item
                actions={[
                  isOwner && (
                    <Popconfirm
                      key="delete"
                      title="确认删除该评价？"
                      onConfirm={() => handleDeleteReview(review.id)}
                      okText="确认"
                      cancelText="取消"
                    >
                      <Button type="link" danger size="small">删除</Button>
                    </Popconfirm>
                  ),
                ].filter(Boolean)}
              >
                <List.Item.Meta
                  title={
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{review.username || '匿名用户'}</span>
                      <Rate disabled value={review.rating} style={{ fontSize: 14 }} />
                      {isOwner && (
                        <Tag style={{ fontSize: 11, borderRadius: 4 }}>我的评价</Tag>
                      )}
                    </div>
                  }
                  description={
                    <div>
                      {review.content && <Text style={{ color: '#5c6370' }}>{review.content}</Text>}
                      <Text style={{ fontSize: 12, color: '#bfc5ce', display: 'block', marginTop: 4 }}>
                        {new Date(review.created_at).toLocaleDateString()}
                      </Text>
                    </div>
                  }
                />
              </List.Item>
            )
          }}
        />

        {/* 评价表单 */}
        {isAuthenticated ? (
          alreadyReviewed ? (
            <Alert
              type="info"
              showIcon
              icon={<CheckCircleOutlined />}
              message="您已评价过该商品"
              style={{ marginTop: 16, borderRadius: 10 }}
            />
          ) : canReview ? (
            <Card style={{ marginTop: 16, borderRadius: 12 }}>
              <Form form={reviewForm} layout="vertical" onFinish={handleSubmitReview}>
                <Form.Item
                  name="rating"
                  label="评分"
                  rules={[{ required: true, message: '请选择评分' }]}
                >
                  <Rate />
                </Form.Item>
                <Form.Item name="content" label="评价内容">
                  <Input.TextArea rows={3} placeholder="分享您的使用体验（选填）" maxLength={1000} />
                </Form.Item>
                <Form.Item>
                  <Button type="primary" htmlType="submit" loading={submittingReview}>
                    提交评价
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          ) : (
            <Alert
              type="warning"
              showIcon
              message="完成订单后即可评价"
              description="您需要完成一笔包含该商品的订单后才能发表评价。"
              style={{ marginTop: 16, borderRadius: 10 }}
            />
          )
        ) : (
          <Alert
            type="info"
            showIcon
            message="登录后可评价"
            description="请先登录，购买并完成订单后即可评价该商品。"
            style={{ marginTop: 16, borderRadius: 10 }}
          />
        )}
      </div>
    </div>
  )
}
