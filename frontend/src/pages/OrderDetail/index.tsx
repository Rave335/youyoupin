import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, Typography, Tag, Button, Descriptions, Image, Space, Spin, Popconfirm, message, Modal, Select, Input } from 'antd'
import { ordersAPI } from '@/api/orders'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

const statusMap: Record<string, { color: string; label: string }> = {
  pending_payment: { color: 'orange', label: '待付款' },
  pending_shipment: { color: 'blue', label: '待发货' },
  shipped: { color: 'cyan', label: '已发货' },
  completed: { color: 'green', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
  refunded: { color: 'red', label: '已退款' },
}

const afterSaleStatusMap: Record<string, { color: string; label: string }> = {
  pending_review: { color: 'orange', label: '审核中' },
  approved: { color: 'green', label: '已退款' },
  rejected: { color: 'red', label: '已拒绝' },
  cancelled: { color: 'default', label: '已取消' },
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [afterSale, setAfterSale] = useState<any>(null)
  const [afterSaleLoading, setAfterSaleLoading] = useState(false)
  const [asModalOpen, setAsModalOpen] = useState(false)
  const [asType, setAsType] = useState<string>('refund_only')
  const [asReason, setAsReason] = useState('')
  const [asDesc, setAsDesc] = useState('')
  const [asSubmitting, setAsSubmitting] = useState(false)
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
    fetchAfterSale()
  }, [id, isAuthenticated])

  const fetchAfterSale = async () => {
    setAfterSaleLoading(true)
    try {
      const res = await ordersAPI.listAfterSales()
      // 找到该订单的售后记录（最新一条）
      const items = (res.data.items || []).filter((a: any) => a.order_id === Number(id))
      setAfterSale(items[0] || null)
    } catch {} finally {
      setAfterSaleLoading(false)
    }
  }

  const handleCreateAfterSale = async () => {
    if (!asReason.trim()) { message.warning('请填写售后原因'); return }
    setAsSubmitting(true)
    try {
      const res = await ordersAPI.createAfterSale({
        order_id: Number(id!),
        type: asType,
        reason: asReason.trim(),
        description: asDesc.trim() || undefined,
      })
      setAfterSale(res.data)
      setAsModalOpen(false)
      message.success('售后申请已提交，请等待审核')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '申请失败')
    } finally { setAsSubmitting(false) }
  }

  const handleCancelAfterSale = async () => {
    if (!afterSale) return
    setActing(true)
    try {
      const res = await ordersAPI.cancelAfterSale(afterSale.id)
      setAfterSale(res.data)
      message.success('售后申请已取消')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '取消失败')
    } finally { setActing(false) }
  }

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
              src={item.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect fill="#e8e6f0" width="64" height="64"/><text fill="#94a3b8" font-size="16" font-family="sans-serif" x="32" y="38" text-anchor="middle">${(item.product_name||'商品').slice(0,2)}</text></svg>`)}`}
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

      {(order.tracking_number || order.carrier) && (
        <Card title="物流信息" style={{ marginBottom: 24 }}>
          <Descriptions column={2}>
            <Descriptions.Item label="快递公司">{order.carrier || '-'}</Descriptions.Item>
            <Descriptions.Item label="物流单号">
              <Text copyable>{order.tracking_number}</Text>
            </Descriptions.Item>
            {order.shipped_at && <Descriptions.Item label="发货时间">{new Date(order.shipped_at).toLocaleString('zh-CN')}</Descriptions.Item>}
          </Descriptions>
        </Card>
      )}

      {/* 售后状态卡片 */}
      {afterSale && (
        <Card title="售后信息" style={{ marginBottom: 24 }}>
          <Descriptions column={2}>
            <Descriptions.Item label="售后类型">{afterSale.type === 'refund_only' ? '仅退款' : '退货退款'}</Descriptions.Item>
            <Descriptions.Item label="售后状态">
              <Tag color={afterSaleStatusMap[afterSale.status]?.color}>{afterSaleStatusMap[afterSale.status]?.label || afterSale.status}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="退款金额">¥{afterSale.refund_amount}</Descriptions.Item>
            <Descriptions.Item label="申请原因">{afterSale.reason}</Descriptions.Item>
            {afterSale.description && <Descriptions.Item label="详细说明" span={2}>{afterSale.description}</Descriptions.Item>}
          </Descriptions>
          {afterSale.status === 'pending_review' && (
            <Popconfirm title="确定取消售后申请？" onConfirm={handleCancelAfterSale}>
              <Button danger loading={acting} size="small" style={{ marginTop: 12 }}>取消售后申请</Button>
            </Popconfirm>
          )}
        </Card>
      )}

      <div style={{ textAlign: 'center' }}>
        <Space size="large">
          {order.status === 'pending_payment' && (
            <>
              <Popconfirm title="确定取消该订单？" onConfirm={handleCancel}>
                <Button danger loading={acting}>取消订单</Button>
              </Popconfirm>
              <Button type="primary" onClick={() => navigate(`/payment/${order.id}`)}>去付款</Button>
            </>
          )}
          {order.status === 'shipped' && (
            <Button type="primary" loading={acting} onClick={handleConfirm}>确认收货</Button>
          )}
          {(order.status === 'shipped' || order.status === 'completed') && !afterSale && (
            <Button type="default" onClick={() => setAsModalOpen(true)}
              style={{ borderColor: '#f04e2c', color: '#f04e2c' }}>
              申请售后
            </Button>
          )}
          <Button onClick={() => navigate('/orders')}>返回订单列表</Button>
        </Space>
      </div>

      {/* 售后申请弹窗 */}
      <Modal
        title="申请售后"
        open={asModalOpen}
        onCancel={() => setAsModalOpen(false)}
        onOk={handleCreateAfterSale}
        confirmLoading={asSubmitting}
        okText="提交申请"
        cancelText="取消"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 12 }}>
          <div>
            <span style={{ marginRight: 12, fontWeight: 500 }}>售后类型</span>
            <Select value={asType} onChange={setAsType} style={{ width: 200 }}>
              <Select.Option value="refund_only">仅退款</Select.Option>
              <Select.Option value="return_refund">退货退款</Select.Option>
            </Select>
          </div>
          <div>
            <span style={{ marginRight: 12, fontWeight: 500, verticalAlign: 'top' }}>原因</span>
            <Select value={asReason} onChange={setAsReason} style={{ width: 300 }}
              placeholder="选择售后原因" allowClear>
              <Select.Option value="不想要了">不想要了</Select.Option>
              <Select.Option value="质量问题">质量问题</Select.Option>
              <Select.Option value="发错货了">发错货了</Select.Option>
              <Select.Option value="商品与描述不符">商品与描述不符</Select.Option>
              <Select.Option value="商品破损">商品破损</Select.Option>
              <Select.Option value="未按时发货">未按时发货</Select.Option>
              <Select.Option value="其他">其他</Select.Option>
            </Select>
          </div>
          <div>
            <span style={{ marginRight: 12, fontWeight: 500, verticalAlign: 'top' }}>详细说明</span>
            <Input.TextArea value={asDesc} onChange={(e) => setAsDesc(e.target.value)}
              placeholder="请补充详细说明（选填）" rows={3} maxLength={500} style={{ width: 300 }} />
          </div>
        </div>
      </Modal>
    </div>
  )
}
