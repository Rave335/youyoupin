import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Select, Tag, Space, Card, Typography, message } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

const STATUS_MAP: Record<string, string> = {
  pending_payment: '待付款', pending_shipment: '待发货', shipped: '已发货',
  completed: '已完成', cancelled: '已取消', refunded: '已退款',
}
const STATUS_COLOR: Record<string, string> = {
  pending_payment: 'processing', pending_shipment: 'blue', shipped: 'cyan',
  completed: 'success', cancelled: 'error', refunded: 'error',
}
const ORDER_STATUSES = ['pending_payment', 'pending_shipment', 'shipped', 'completed', 'cancelled', 'refunded']

export default function AdminOrders() {
  const [orders, setOrders] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string | undefined>()

  const fetchOrders = useCallback(async (p = 1, status?: string) => {
    setLoading(true)
    try {
      const res = await adminAPI.listOrders({ page: p, page_size: 10, status })
      setOrders(res.data.items)
      setTotal(res.data.total)
      setPage(p)
    } catch { message.error('加载订单失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const handleStatus = async (id: number, status: string) => {
    try {
      await adminAPI.updateOrderStatus(id, status)
      message.success('状态已更新')
      fetchOrders(page, statusFilter)
    } catch { message.error('更新失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '订单号', dataIndex: 'order_no', width: 220, ellipsis: true },
    { title: '用户ID', dataIndex: 'user_id', width: 70 },
    { title: '实付', dataIndex: 'actual_amount', width: 80, render: (v: number) => `¥${v}` },
    { title: '状态', dataIndex: 'status', width: 100, render: (s: string) => <Tag color={STATUS_COLOR[s]}>{STATUS_MAP[s]}</Tag> },
    { title: '创建时间', dataIndex: 'created_at', width: 170, render: (v: string) => v?.replace('T', ' ').slice(0, 19) },
    {
      title: '操作', width: 160,
      render: (_: any, r: any) => (
        <Select size="small" value={r.status} style={{ width: 130 }}
          onChange={(s) => handleStatus(r.id, s)}>
          {ORDER_STATUSES.map(s => <Select.Option key={s} value={s}>{STATUS_MAP[s]}</Select.Option>)}
        </Select>
      ),
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>订单管理</Title>
      <Card extra={
        <Space>
          <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
            value={statusFilter} onChange={(v) => { setStatusFilter(v); fetchOrders(1, v) }}>
            {ORDER_STATUSES.map(s => <Select.Option key={s} value={s}>{STATUS_MAP[s]}</Select.Option>)}
          </Select>
          <Button icon={<ReloadOutlined />} onClick={() => fetchOrders(page, statusFilter)}>刷新</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={orders} loading={loading}
          pagination={{ current: page, total, pageSize: 10, onChange: (p) => fetchOrders(p, statusFilter) }}
          scroll={{ x: 900 }} size="middle" />
      </Card>
    </div>
  )
}
