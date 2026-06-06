import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Popconfirm, Space, Card, Typography, message } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

export default function AdminCategories() {
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [form] = Form.useForm()

  const fetchCategories = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminAPI.listCategories()
      setCategories(res.data)
    } catch { message.error('加载分类失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchCategories() }, [fetchCategories])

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
        await adminAPI.updateCategory(edit.id, values)
        message.success('分类已更新')
      } else {
        await adminAPI.createCategory(values)
        message.success('分类已创建')
      }
      setModal(false)
      fetchCategories()
    } catch { message.error('操作失败') }
  }

  const handleDelete = async (id: number) => {
    try {
      await adminAPI.deleteCategory(id)
      message.success('已删除')
      fetchCategories()
    } catch { message.error('删除失败') }
  }

  const flattenCats = (cats: any[], depth = 0): any[] => {
    const result: any[] = []
    for (const c of cats) {
      result.push({ ...c, _depth: depth })
      if (c.children?.length) result.push(...flattenCats(c.children, depth + 1))
    }
    return result
  }

  const flatCats = flattenCats(categories)
  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', render: (v: string, r: any) => <span style={{ paddingLeft: r._depth * 24 }}>{r._depth > 0 ? '├ ' : ''}{v}</span> },
    { title: '排序', dataIndex: 'sort_order', width: 70 },
    { title: '状态', dataIndex: 'is_active', width: 80, render: (v: boolean) => v ? <Tag color="success">启用</Tag> : <Tag>禁用</Tag> },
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
      <Title level={4} style={{ marginBottom: 24 }}>分类管理</Title>
      <Card extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchCategories}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>添加分类</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={flatCats} loading={loading}
          pagination={false} scroll={{ x: 600 }} size="middle" />
      </Card>

      <Modal title={edit ? '编辑分类' : '添加分类'} open={modal}
        onOk={handleSave} onCancel={() => setModal(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="parent_id" label="父分类ID（空为顶级）"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="sort_order" label="排序"><InputNumber min={0} /></Form.Item>
          <Form.Item name="is_active" label="状态" initialValue={true}>
            <Select options={[{ value: true, label: '启用' }, { value: false, label: '禁用' }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
