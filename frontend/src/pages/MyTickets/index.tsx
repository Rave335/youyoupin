import { useEffect, useState } from 'react'
import { Table, Tag, Typography, Empty, Spin, Button, Modal, Form, Input, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ticketsAPI } from '@/api/tickets'
import { useAuthStore } from '@/stores/useAuthStore'
import { useNavigate } from 'react-router-dom'

const { Title } = Typography

const statusMap: Record<string, { color: string; label: string }> = {
  pending: { color: 'orange', label: '待处理' },
  processing: { color: 'blue', label: '处理中' },
  replied: { color: 'green', label: '已回复' },
  closed: { color: 'default', label: '已关闭' },
}

export default function MyTickets() {
  const [tickets, setTickets] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({ page: 1, total: 0, pageSize: 10 })
  const [createModal, setCreateModal] = useState(false)
  const [form] = Form.useForm()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    fetchTickets(1)
  }, [isAuthenticated])

  const fetchTickets = async (page: number) => {
    setLoading(true)
    try {
      const res = await ticketsAPI.listMy({ page, page_size: 10 })
      setTickets(res.data.items)
      setPagination({ page: res.data.page, total: res.data.total, pageSize: res.data.page_size })
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    const values = await form.validateFields()
    try {
      await ticketsAPI.create(values)
      message.success('工单已创建')
      setCreateModal(false)
      form.resetFields()
      fetchTickets(1)
    } catch { message.error('创建失败') }
  }

  const handleClose = async (id: number) => {
    try {
      await ticketsAPI.close(id)
      message.success('工单已关闭')
      fetchTickets(pagination.page)
    } catch { message.error('关闭失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    {
      title: '标题', dataIndex: 'title', ellipsis: true,
      render: (v: string) => <a onClick={() => message.info('请查看工单详情')}>{v}</a>,
    },
    { title: '内容', dataIndex: 'content', ellipsis: true, render: (v: string) => v?.slice(0, 80) },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (v: string) => {
        const cfg = statusMap[v] || { color: 'default', label: v }
        return <Tag color={cfg.color}>{cfg.label}</Tag>
      },
    },
    {
      title: '客服回复', dataIndex: 'reply', width: 200, ellipsis: true,
      render: (v: string | null) => v || <span style={{ color: '#999' }}>暂无回复</span>,
    },
    {
      title: '创建时间', dataIndex: 'created_at', width: 170,
      render: (v: string) => new Date(v).toLocaleString('zh-CN'),
    },
    {
      title: '操作', key: 'action', width: 80,
      render: (_: any, record: any) =>
        record.status !== 'closed' ? (
          <a onClick={() => handleClose(record.id)} style={{ color: '#999' }}>关闭</a>
        ) : null,
    },
  ]

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>我的工单</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModal(true)}>新建工单</Button>
      </div>
      {tickets.length === 0 ? (
        <Empty description="暂无工单" style={{ padding: 80 }} />
      ) : (
        <Table
          columns={columns}
          dataSource={tickets}
          rowKey="id"
          pagination={{
            current: pagination.page,
            total: pagination.total,
            pageSize: pagination.pageSize,
            onChange: fetchTickets,
          }}
        />
      )}
      <Modal title="新建工单" open={createModal} onOk={handleCreate}
        onCancel={() => setCreateModal(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="简要描述您的问题" maxLength={200} />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true, message: '请输入内容' }]}>
            <Input.TextArea rows={5} placeholder="详细描述您遇到的问题..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
