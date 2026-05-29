import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Tag, Button, Descriptions, Image, Space, Spin, Popconfirm, message } from 'antd'
import { ordersAPI } from '@/api/orders'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

const statusMap: Record<string, { color: string; label: string }> = {
  pending_payment: { color: 'orange', label: '待付款' },
  pending_shipment: { color: 'blue', label: '待发货' },
  shipped: { color: 'cyan', label: '已发货' },
  completed: { color: 'green', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    if (!id) return
    ordersAPI.getById(Number(id))
      .then((res) => setOrder(res.data))
      .finally(() => setLoading(false))
  }, [id, isAuthenticated])

  const handleCancel = async () => {
    setActing(true)
    try {
      const res = await ordersAPI.cancel(Number(id))
      setOrder(res.data)
      message.success('订单已取消')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '取消失败')
    } finally {
      setActing(false)
    }
  }

  const handleConfirm = async () => {
    setActing(true)
    try {
      const res = await ordersAPI.confirm(Number(id))
      setOrder(res.data)
      message.success('已确认收货')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '确认失败')
    } finally {
      setActing(false)
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
  if (!order) return <div style={{ textAlign: 'center', padding: 80 }}>订单不存在</div>

  const statusCfg = statusMap[order.status] || { color: 'default', label: order.status }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Title level={3}>订单详情</Title>
      <Card style={{ marginBottom: 24 }}>
        <Descriptions title="订单信息" column={2}>
          <Descriptions.Item label="订单编号">{order.order_no}</Descriptions.Item>
          <Descriptions.Item label="订单状态"><Tag color={statusCfg.color}>{statusCfg.label}</Tag></Descriptions.Item>
          <Descriptions.Item label="下单时间">{new Date(order.created_at).toLocaleString('zh-CN')}</Descriptions.Item>
          {order.paid_at && <Descriptions.Item label="付款时间">{new Date(order.paid_at).toLocaleString('zh-CN')}</Descriptions.Item>}
          {order.remark && <Descriptions.Item label="备注" span={2}>{order.remark}</Descriptions.Item>}
        </Descriptions>
      </Card>

      <Card title="商品明细" style={{ marginBottom: 24 }}>
        {order.items?.map((item: any) => (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #f0f0f0', gap: 12 }}>
            <Image
              src={item.cover_image || 'https://picsum.photos/seed/default/64/64'}
              width={56} height={56}
              style={{ borderRadius: 4, objectFit: 'cover' }}
              preview={false}
            />
            <Text strong style={{ flex: 1 }}>{item.product_name}</Text>
            <Text>¥{item.unit_price} × {item.quantity}</Text>
            <Text strong style={{ color: '#f5222d' }}>¥{item.subtotal}</Text>
          </div>
        ))}
        <div style={{ textAlign: 'right', marginTop: 16 }}>
          <Text style={{ fontSize: 18 }}>
            合计：<span style={{ color: '#f5222d', fontWeight: 'bold', fontSize: 22 }}>¥{order.actual_amount}</span>
          </Text>
        </div>
      </Card>

      <Card title="收货信息" style={{ marginBottom: 24 }}>
        <Descriptions column={1}>
          <Descriptions.Item label="收货人">{order.address_snapshot?.name}</Descriptions.Item>
          <Descriptions.Item label="手机号">{order.address_snapshot?.phone}</Descriptions.Item>
          <Descriptions.Item label="地址">{order.address_snapshot?.address}</Descriptions.Item>
        </Descriptions>
      </Card>

      <div style={{ textAlign: 'center' }}>
        <Space size="large">
          {order.status === 'pending_payment' && (
            <>
              <Popconfirm title="确定取消该订单？" onConfirm={handleCancel}>
                <Button danger loading={acting}>取消订单</Button>
              </Popconfirm>
              <Button type="primary" onClick={() => navigate('/checkout')}>去付款</Button>
            </>
          )}
          {order.status === 'shipped' && (
            <Button type="primary" loading={acting} onClick={handleConfirm}>确认收货</Button>
          )}
          <Button onClick={() => navigate('/orders')}>返回订单列表</Button>
        </Space>
      </div>
    </div>
  )
}
