import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Tag, Typography, Empty, Spin } from 'antd'
import { ordersAPI } from '@/api/orders'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title } = Typography

const statusMap: Record<string, { color: string; label: string }> = {
  pending_payment: { color: 'orange', label: '待付款' },
  pending_shipment: { color: 'blue', label: '待发货' },
  shipped: { color: 'cyan', label: '已发货' },
  completed: { color: 'green', label: '已完成' },
  cancelled: { color: 'default', label: '已取消' },
}

export default function OrderList() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, total: 0, pageSize: 10 })
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    fetchOrders(1)
  }, [isAuthenticated])

  const fetchOrders = async (page: number) => {
    setLoading(true)
    try {
      const res = await ordersAPI.list({ page })
      setOrders(res.data.items)
      setPagination({ page: res.data.page, total: res.data.total, pageSize: res.data.page_size })
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    {
      title: '订单编号',
      dataIndex: 'order_no',
      key: 'order_no',
      render: (no: string, record: any) => (
        <a onClick={() => navigate(`/orders/${record.id}`)}>{no}</a>
      ),
    },
    {
      title: '金额',
      dataIndex: 'actual_amount',
      key: 'amount',
      render: (v: number) => <span style={{ color: '#f5222d', fontWeight: 'bold' }}>¥{v}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (v: string) => {
        const cfg = statusMap[v] || { color: 'default', label: v }
        return <Tag color={cfg.color}>{cfg.label}</Tag>
      },
    },
    {
      title: '商品',
      key: 'items',
      render: (_: any, record: any) =>
        record.items?.slice(0, 3).map((i: any) => i.product_name).join('、'),
    },
    {
      title: '下单时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v: string) => new Date(v).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <>
          <a onClick={() => navigate(`/orders/${record.id}`)}>查看</a>
          {record.status === 'pending_payment' && (
            <>{' '}<a onClick={() => navigate(`/payment/${record.id}`)}>去付款</a></>
          )}
        </>
      ),
    },
  ]

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>

  return (
    <div>
      <Title level={3}>我的订单</Title>
      {orders.length === 0 ? (
        <Empty description="暂无订单" style={{ padding: 80 }} />
      ) : (
        <Table
          columns={columns}
          dataSource={orders}
          rowKey="id"
          pagination={{
            current: pagination.page,
            total: pagination.total,
            pageSize: pagination.pageSize,
            onChange: fetchOrders,
          }}
        />
      )}
    </div>
  )
}
