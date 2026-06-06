import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, Select, Tag, Popconfirm, Space, Card, Typography, message } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography
const KNOWLEDGE_CATEGORIES = ['faq', 'product', 'policy', 'order', 'account']

export default function AdminKnowledge() {
  const [knowledges, setKnowledges] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [form] = Form.useForm()

  const fetchKnowledge = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminAPI.listKnowledge()
      setKnowledges(res.data)
    } catch { message.error('加载知识库失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchKnowledge() }, [fetchKnowledge])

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
        await adminAPI.updateKnowledge(edit.id, values)
        message.success('已更新')
      } else {
        await adminAPI.createKnowledge(values)
        message.success('已创建')
      }
      setModal(false)
      fetchKnowledge()
    } catch { message.error('操作失败') }
  }

  const handleDelete = async (id: number) => {
    try {
      await adminAPI.deleteKnowledge(id)
      message.success('已删除')
      fetchKnowledge()
    } catch { message.error('删除失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '标题', dataIndex: 'title', ellipsis: true, width: 200 },
    { title: '分类', dataIndex: 'category', width: 90, render: (c: string) => <Tag>{c}</Tag> },
    { title: '内容', dataIndex: 'content', ellipsis: true, render: (v: string) => v?.slice(0, 80) + (v?.length > 80 ? '...' : '') },
    { title: '状态', dataIndex: 'is_active', width: 70, render: (v: boolean) => v ? <Tag color="success">启用</Tag> : <Tag>禁用</Tag> },
    {
      title: '操作', width: 150,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)}>编辑</Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleDelete(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>知识库</Title>
      <Card extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchKnowledge}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>添加文档</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={knowledges} loading={loading}
          pagination={{ defaultPageSize: 15 }} scroll={{ x: 800 }} size="middle" />
      </Card>

      <Modal title={edit ? '编辑文档' : '添加文档'} open={modal}
        onOk={handleSave} onCancel={() => setModal(false)} width={640} destroyOnClose>
        <Form form={form} layout="vertical" initialValues={{ category: 'faq', is_active: true }}>
          <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="category" label="分类">
            <Select options={KNOWLEDGE_CATEGORIES.map(c => ({ value: c, label: c }))} />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true }]}><Input.TextArea rows={8} /></Form.Item>
          <Form.Item name="is_active" label="状态" initialValue={true}>
            <Select options={[{ value: true, label: '启用' }, { value: false, label: '禁用' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
