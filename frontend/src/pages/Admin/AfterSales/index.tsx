import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Select, Tag, Popconfirm, Space, Card, Typography, message } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

export default function AdminAfterSales() {
  const [afterSales, setAfterSales] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string | undefined>()

  const fetchAfterSales = useCallback(async (p = 1, status?: string) => {
    setLoading(true)
    try {
      const res = await adminAPI.listAfterSales({ page: p, page_size: 10, status })
      setAfterSales(res.data.items)
      setTotal(res.data.total)
      setPage(p)
    } catch { message.error('加载售后列表失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchAfterSales() }, [fetchAfterSales])

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '订单号', dataIndex: 'order_no', width: 160, ellipsis: true },
    { title: '用户ID', dataIndex: 'user_id', width: 70 },
    { title: '类型', dataIndex: 'type', width: 80, render: (v: string) => v === 'refund_only' ? '仅退款' : '退货退款' },
    { title: '退款金额', dataIndex: 'refund_amount', width: 90, render: (v: number) => `¥${v}` },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: (v: string) => {
        const m: Record<string, { color: string; label: string }> = {
          pending_review: { color: 'orange', label: '审核中' },
          approved: { color: 'green', label: '已通过' },
          rejected: { color: 'red', label: '已拒绝' },
          cancelled: { color: 'default', label: '已取消' },
        }
        return <Tag color={m[v]?.color}>{m[v]?.label || v}</Tag>
      },
    },
    { title: '原因', dataIndex: 'reason', width: 120, ellipsis: true },
    { title: '申请时间', dataIndex: 'created_at', width: 140, render: (v: string) => new Date(v).toLocaleString('zh-CN') },
    {
      title: '操作', key: 'action', width: 140,
      render: (_: any, record: any) =>
        record.status === 'pending_review' ? (
          <Space>
            <Popconfirm title="通过售后？将退款并恢复库存" onConfirm={async () => {
              await adminAPI.approveAfterSale(record.id)
              message.success('已通过并退款')
              fetchAfterSales(page, statusFilter)
            }}>
              <Button type="link" size="small">通过</Button>
            </Popconfirm>
            <Popconfirm title="确认拒绝？" onConfirm={async () => {
              await adminAPI.rejectAfterSale(record.id)
              message.success('已拒绝')
              fetchAfterSales(page, statusFilter)
            }}>
              <Button type="link" danger size="small">拒绝</Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>售后管理</Title>
      <Card extra={
        <Space>
          <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
            value={statusFilter} onChange={(v) => { setStatusFilter(v); fetchAfterSales(1, v) }}>
            <Select.Option value="pending_review">审核中</Select.Option>
            <Select.Option value="approved">已通过</Select.Option>
            <Select.Option value="rejected">已拒绝</Select.Option>
            <Select.Option value="cancelled">已取消</Select.Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={() => fetchAfterSales(page, statusFilter)}>刷新</Button>
        </Space>
      }>
        <Table rowKey="id" dataSource={afterSales} loading={loading}
          pagination={{ current: page, total, pageSize: 10, onChange: (p) => fetchAfterSales(p, statusFilter) }}
          scroll={{ x: 900 }} size="middle" columns={columns} />
      </Card>
    </div>
  )
}
