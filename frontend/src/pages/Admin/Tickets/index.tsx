import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, Select, Tag, Space, Card, Descriptions, Typography, message } from 'antd'
import { EditOutlined, ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

export default function AdminTickets() {
  const [tickets, setTickets] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string | undefined>()
  const [replyModal, setReplyModal] = useState(false)
  const [replyTicket, setReplyTicket] = useState<any>(null)
  const [replyForm] = Form.useForm()

  const fetchTickets = useCallback(async (p = 1, status?: string) => {
    setLoading(true)
    try {
      const res = await adminAPI.listTickets({ page: p, page_size: 10, status })
      setTickets(res.data.items)
      setTotal(res.data.total)
      setPage(p)
    } catch { message.error('加载工单失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchTickets() }, [fetchTickets])

  const openReplyModal = (ticket: any) => {
    setReplyTicket(ticket)
    replyForm.resetFields()
    setReplyModal(true)
  }

  const handleReply = async () => {
    const values = await replyForm.validateFields()
    try {
      await adminAPI.replyTicket(replyTicket.id, values)
      message.success('已回复')
      setReplyModal(false)
      fetchTickets(page, statusFilter)
    } catch { message.error('回复失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '用户ID', dataIndex: 'user_id', width: 70 },
    { title: '标题', dataIndex: 'title', ellipsis: true, width: 200 },
    { title: '内容', dataIndex: 'content', ellipsis: true, width: 250, render: (v: string) => v?.slice(0, 100) },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (s: string) => {
        const map: Record<string, string> = { pending: 'processing', processing: 'blue', replied: 'success', closed: 'default' }
        const labels: Record<string, string> = { pending: '待处理', processing: '处理中', replied: '已回复', closed: '已关闭' }
        return <Tag color={map[s]}>{labels[s]}</Tag>
      },
    },
    { title: '回复', dataIndex: 'reply', width: 200, ellipsis: true, render: (v: string | null) => v || '-' },
    { title: '创建时间', dataIndex: 'created_at', width: 170, render: (v: string) => v?.replace('T', ' ').slice(0, 19) },
    {
      title: '操作', width: 80,
      render: (_: any, r: any) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => openReplyModal(r)}
          disabled={r.status === 'closed'}>回复</Button>
      ),
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>工单管理</Title>
      <Card extra={
        <Space>
          <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
            value={statusFilter} onChange={(v) => { setStatusFilter(v); fetchTickets(1, v) }}>
            <Select.Option value="pending">待处理</Select.Option>
            <Select.Option value="processing">处理中</Select.Option>
            <Select.Option value="replied">已回复</Select.Option>
            <Select.Option value="closed">已关闭</Select.Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={() => fetchTickets(page, statusFilter)}>刷新</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={tickets} loading={loading}
          pagination={{ current: page, total, pageSize: 10, onChange: (p) => fetchTickets(p, statusFilter) }}
          scroll={{ x: 1000 }} size="middle" />
      </Card>

      <Modal title={`回复工单 #${replyTicket?.id || ''}`} open={replyModal}
        onOk={handleReply} onCancel={() => setReplyModal(false)} width={600} destroyOnClose>
        {replyTicket && (
          <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="标题">{replyTicket.title}</Descriptions.Item>
            <Descriptions.Item label="用户ID">{replyTicket.user_id}</Descriptions.Item>
            <Descriptions.Item label="内容">{replyTicket.content}</Descriptions.Item>
          </Descriptions>
        )}
        <Form form={replyForm} layout="vertical">
          <Form.Item name="status" label="状态" initialValue="replied">
            <Select options={[
              { value: 'replied', label: '已回复' },
              { value: 'processing', label: '处理中' },
              { value: 'closed', label: '已关闭' },
            ]} />
          </Form.Item>
          <Form.Item name="reply" label="回复内容" rules={[{ required: true, message: '请输入回复内容' }]}>
            <Input.TextArea rows={6} placeholder="输入回复内容..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
