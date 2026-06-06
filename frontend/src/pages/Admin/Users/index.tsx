import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Space, Card, Typography, message } from 'antd'
import { PlusOutlined, EditOutlined, ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

export default function AdminUsers() {
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [form] = Form.useForm()

  const fetchUsers = useCallback(async (p = 1) => {
    setLoading(true)
    try {
      const res = await adminAPI.listUsers({ page: p, page_size: 10 })
      setUsers(res.data.items)
      setTotal(res.data.total)
      setPage(p)
    } catch { message.error('加载用户失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const openModal = (record?: any) => {
    setEdit(record || null)
    if (record) form.setFieldsValue(record)
    else form.resetFields()
    setModal(true)
  }

  const handleSave = async () => {
    const values = await form.validateFields()
    try {
      if (edit) {
        await adminAPI.updateUser(edit.id, values)
        message.success('用户已更新')
      } else {
        await adminAPI.createUser(values)
        message.success('用户已创建')
      }
      setModal(false)
      fetchUsers(page)
    } catch { message.error('操作失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '用户名', dataIndex: 'username', width: 120 },
    { title: '邮箱', dataIndex: 'email', width: 200, ellipsis: true },
    { title: '手机号', dataIndex: 'phone', width: 130, render: (v: string | null) => v || '-' },
    {
      title: '角色', dataIndex: 'role', width: 100,
      render: (r: string) => {
        const labels: Record<string, string> = { admin: '管理员', customer_service: '客服', customer: '顾客' }
        return <Tag color={r === 'admin' ? 'red' : r === 'customer_service' ? 'blue' : 'default'}>{labels[r] || r}</Tag>
      },
    },
    { title: '状态', dataIndex: 'is_active', width: 80, render: (v: boolean) => v ? <Tag color="success">正常</Tag> : <Tag color="error">禁用</Tag> },
    { title: '注册时间', dataIndex: 'created_at', width: 170, render: (v: string) => v?.replace('T', ' ').slice(0, 19) },
    {
      title: '操作', width: 100,
      render: (_: any, r: any) => <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)}>编辑</Button>,
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>用户管理</Title>
      <Card extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchUsers(page)}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>添加用户</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={users} loading={loading}
          pagination={{ current: page, total, pageSize: 10, onChange: fetchUsers }}
          scroll={{ x: 900 }} size="middle" />
      </Card>

      <Modal title={edit ? '编辑用户' : '添加用户'} open={modal}
        onOk={handleSave} onCancel={() => setModal(false)} width={500} destroyOnClose>
        <Form form={form} layout="vertical" initialValues={{ role: 'customer' }}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}><Input /></Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, message: '请输入邮箱', type: 'email' }]}><Input /></Form.Item>
          <Form.Item name="phone" label="手机号"><Input placeholder="选填" /></Form.Item>
          <Form.Item name="password" label={edit ? '新密码（留空不修改）' : '密码'}
            rules={edit ? [] : [{ required: true, message: '请输入密码' }]}>
            <Input.Password placeholder={edit ? '留空则不修改密码' : ''} />
          </Form.Item>
          <Form.Item name="role" label="角色">
            <Select options={[
              { value: 'customer', label: '顾客' },
              { value: 'customer_service', label: '客服' },
              { value: 'admin', label: '管理员' },
            ]} />
          </Form.Item>
          {edit && (
            <Form.Item name="is_active" label="状态">
              <Select options={[{ value: true, label: '正常' }, { value: false, label: '禁用' }]} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  )
}
