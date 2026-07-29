import { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Popconfirm, Space, Card, Typography, message } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

const STATUS_MAP: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下架' }
const STATUS_COLOR: Record<string, string> = { draft: 'default', published: 'success', offline: 'warning' }
const PRODUCT_STATUSES = ['draft', 'published', 'offline']

export default function AdminProducts() {
  const [products, setProducts] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState(false)
  const [edit, setEdit] = useState<any>(null)
  const [form] = Form.useForm()

  const fetchProducts = useCallback(async (p = 1) => {
    setLoading(true)
    try {
      const res = await adminAPI.listProducts({ page: p, page_size: 10 })
      setProducts(res.data.items)
      setTotal(res.data.total)
      setPage(p)
    } catch { message.error('加载商品失败') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchProducts() }, [fetchProducts])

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
        await adminAPI.updateProduct(edit.id, values)
        message.success('商品已更新')
      } else {
        await adminAPI.createProduct(values)
        message.success('商品已创建')
      }
      setModal(false)
      fetchProducts(page)
    } catch (error: any) {
      const detail = error?.response?.data?.detail
      const errorText = Array.isArray(detail)
        ? detail.map((item: any) => item?.msg || item).join('；')
        : typeof detail === 'string'
          ? detail
          : '操作失败，请检查商品信息后重试'
      message.error(errorText)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await adminAPI.deleteProduct(id)
      message.success('已删除')
      fetchProducts(page)
    } catch { message.error('删除失败') }
  }

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '价格', dataIndex: 'price', width: 90, render: (v: number) => `¥${v}` },
    { title: '库存', dataIndex: 'stock', width: 70 },
    { title: '销量', dataIndex: 'sales_count', width: 70 },
    { title: '状态', dataIndex: 'status', width: 80, render: (s: string) => <Tag color={STATUS_COLOR[s]}>{STATUS_MAP[s]}</Tag> },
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
      <Title level={4} style={{ marginBottom: 24 }}>商品管理</Title>
      <Card extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchProducts(page)}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>添加商品</Button>
        </Space>
      }>
        <Table rowKey="id" columns={columns} dataSource={products} loading={loading}
          pagination={{ current: page, total, pageSize: 10, onChange: fetchProducts }}
          scroll={{ x: 800 }} size="middle" />
      </Card>

      <Modal title={edit ? '编辑商品' : '添加商品'} open={modal}
        onOk={handleSave} onCancel={() => setModal(false)} width={640} destroyOnClose>
        <Form form={form} layout="vertical" initialValues={{ status: 'draft', stock: 0 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="slug" label="Slug" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="category_id" label="分类ID" rules={[{ required: true }]}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
          <Space size={16}>
            <Form.Item name="price" label="价格" rules={[{ required: true }]}><InputNumber min={0} step={0.01} /></Form.Item>
            <Form.Item name="discount_price" label="折扣价"><InputNumber min={0} step={0.01} /></Form.Item>
            <Form.Item name="stock" label="库存"><InputNumber min={0} /></Form.Item>
          </Space>
          <Form.Item name="status" label="状态"><Select options={PRODUCT_STATUSES.map(s => ({ value: s, label: STATUS_MAP[s] }))} /></Form.Item>
          <Form.Item name="description" label="描述"><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="cover_image" label="封面图URL"><Input /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
