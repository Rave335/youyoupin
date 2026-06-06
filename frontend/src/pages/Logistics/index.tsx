import { useEffect, useState, useCallback } from 'react'
import { Typography, Table, Spin, Tag, Empty, message } from 'antd'
import { EnvironmentOutlined } from '@ant-design/icons'
import client from '@/api/client'

const { Title, Text } = Typography

const statusMap: Record<string, string> = {
  pending_payment: '待付款', pending_shipment: '待发货',
  shipped: '已发货', completed: '已完成', cancelled: '已取消',
}

export default function Logistics() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await client.get('/orders', { params: { page_size: 50 } })
      setOrders((res.data.items || []).filter((o: any) =>
        ['pending_shipment', 'shipped', 'completed'].includes(o.status)))
    } catch { message.error('加载物流信息失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const columns = [
    { title: '订单号', dataIndex: 'order_no', width: 220, ellipsis: true },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (s: string) => <Tag color={s === 'shipped' ? 'blue' : s === 'completed' ? 'success' : 'processing'}>{statusMap[s]}</Tag>,
    },
    {
      title: '快递公司', dataIndex: 'carrier', width: 100,
      render: (v: string | null) => v || '-',
    },
    {
      title: '物流单号', dataIndex: 'tracking_number', width: 200,
      render: (v: string | null) => v ? <Text copyable>{v}</Text> : '-',
    },
    {
      title: '发货时间', dataIndex: 'shipped_at', width: 170,
      render: (v: string | null) => v ? new Date(v).toLocaleString() : '-',
    },
    { title: '实付金额', dataIndex: 'actual_amount', width: 100, render: (v: number) => `¥${v}` },
  ]

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px' }}>
      <Title level={2} style={{ fontWeight: 700, marginBottom: 32 }}>
        <EnvironmentOutlined style={{ color: '#4f46e5', marginRight: 10 }} />物流信息
      </Title>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
      ) : orders.length === 0 ? (
        <Empty description="暂无物流信息" style={{ padding: 80 }} />
      ) : (
        <Table rowKey="id" columns={columns} dataSource={orders} loading={loading}
          pagination={false} scroll={{ x: 900 }} size="middle"
          style={{ background: '#fff', borderRadius: 12 }} />
      )}
    </div>
  )
}
