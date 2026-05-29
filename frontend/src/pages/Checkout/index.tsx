import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, Card, Row, Col, Typography, Divider, Spin, Empty, message } from 'antd'
import { useCartStore } from '@/stores/useCartStore'
import { useAuthStore } from '@/stores/useAuthStore'
import { ordersAPI } from '@/api/orders'

const { Title, Text } = Typography

export default function Checkout() {
  const { items, totalCount, totalAmount, loading, fetchCart, clearCart } = useCartStore()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [submitting, setSubmitting] = useState(false)
  const [form] = Form.useForm()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    fetchCart()
  }, [isAuthenticated])

  const handleSubmit = async (values: any) => {
    if (items.length === 0) {
      message.warning('购物车为空')
      return
    }
    setSubmitting(true)
    try {
      await ordersAPI.create({
        address_snapshot: {
          name: values.name,
          phone: values.phone,
          address: values.address,
        },
        remark: values.remark || undefined,
      })
      await clearCart()
      message.success('下单成功')
      navigate('/orders')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '下单失败')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
  if (items.length === 0) return <Empty description="购物车为空，请先添加商品" style={{ padding: 80 }} />

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Title level={3}>确认订单</Title>
      <Row gutter={24}>
        <Col xs={24} md={14}>
          <Card title="收货信息" style={{ marginBottom: 24 }}>
            <Form form={form} layout="vertical" onFinish={handleSubmit}>
              <Form.Item name="name" label="收货人" rules={[{ required: true, message: '请输入收货人姓名' }]}>
                <Input placeholder="姓名" />
              </Form.Item>
              <Form.Item name="phone" label="手机号" rules={[{ required: true, message: '请输入手机号' }]}>
                <Input placeholder="手机号" />
              </Form.Item>
              <Form.Item name="address" label="收货地址" rules={[{ required: true, message: '请输入收货地址' }]}>
                <Input.TextArea placeholder="详细地址" rows={2} />
              </Form.Item>
              <Form.Item name="remark" label="备注">
                <Input.TextArea placeholder="订单备注（选填）" rows={2} />
              </Form.Item>
              <Button type="primary" size="large" htmlType="submit" loading={submitting} block>
                提交订单 ¥{totalAmount.toFixed(2)}
              </Button>
            </Form>
          </Card>
        </Col>
        <Col xs={24} md={10}>
          <Card title="订单明细">
            {items.map((item) => {
              const price = item.discount_price || item.price
              return (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <Text ellipsis style={{ maxWidth: 180 }}>{item.product_name}</Text>
                  <Text>×{item.quantity}</Text>
                  <Text strong>¥{(price * item.quantity).toFixed(2)}</Text>
                </div>
              )
            })}
            <Divider />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Text>共 {totalCount} 件</Text>
              <Text style={{ fontSize: 18 }}>
                合计：<span style={{ color: '#f5222d', fontWeight: 'bold' }}>¥{totalAmount.toFixed(2)}</span>
              </Text>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
