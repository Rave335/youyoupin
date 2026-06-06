import { useState, useEffect, useCallback } from 'react'
import {
  Tabs, Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Popconfirm,
  Space, Typography, message, Card, Empty, Descriptions,
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ReloadOutlined,
  ShoppingOutlined, AppstoreOutlined, OrderedListOutlined, BookOutlined,
  CustomerServiceOutlined, TeamOutlined,
} from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Text, Title } = Typography

type TabKey = 'products' | 'categories' | 'orders' | 'knowledge' | 'tickets' | 'users' | 'afterSales'

const STATUS_MAP: Record<string, string> = {
  draft: '草稿', published: '已发布', offline: '已下架',
  pending_payment: '待付款', pending_shipment: '待发货', shipped: '已发货',
  completed: '已完成', cancelled: '已取消', refunded: '已退款',
}

const STATUS_COLOR: Record<string, string> = {
  draft: 'default', published: 'success', offline: 'warning',
  pending_payment: 'processing', pending_shipment: 'blue', shipped: 'cyan',
  completed: 'success', cancelled: 'error', refunded: 'error',
}

const ORDER_STATUSES = ['pending_payment', 'pending_shipment', 'shipped', 'completed', 'cancelled', 'refunded']
const PRODUCT_STATUSES = ['draft', 'published', 'offline']
const KNOWLEDGE_CATEGORIES = ['faq', 'product', 'policy', 'order', 'account']

export default function Admin() {
  const [activeTab, setActiveTab] = useState<TabKey>('products')

  // ── Products state ──
  const [products, setProducts] = useState<any[]>([])
  const [prodTotal, setProdTotal] = useState(0)
  const [prodPage, setProdPage] = useState(1)
  const [prodLoading, setProdLoading] = useState(false)
  const [prodModal, setProdModal] = useState(false)
  const [prodEdit, setProdEdit] = useState<any>(null)
  const [prodForm] = Form.useForm()

  // ── Categories state ──
  const [categories, setCategories] = useState<any[]>([])
  const [catLoading, setCatLoading] = useState(false)
  const [catModal, setCatModal] = useState(false)
  const [catEdit, setCatEdit] = useState<any>(null)
  const [catForm] = Form.useForm()

  // ── Orders state ──
  const [orders, setOrders] = useState<any[]>([])
  const [ordTotal, setOrdTotal] = useState(0)
  const [ordPage, setOrdPage] = useState(1)
  const [ordLoading, setOrdLoading] = useState(false)
  const [ordStatusFilter, setOrdStatusFilter] = useState<string | undefined>()

  // ── Knowledge state ──
  const [knowledges, setKnowledges] = useState<any[]>([])
  const [knLoading, setKnLoading] = useState(false)
  const [knModal, setKnModal] = useState(false)
  const [knEdit, setKnEdit] = useState<any>(null)
  const [knForm] = Form.useForm()

  // ── After-Sales state ──
  const [afterSales, setAfterSales] = useState<any[]>([])
  const [asTotal, setAsTotal] = useState(0)
  const [asPage, setAsPage] = useState(1)
  const [asLoading, setAsLoading] = useState(false)
  const [asStatusFilter, setAsStatusFilter] = useState<string | undefined>()

  // ── Fetch functions ──
  const fetchProducts = useCallback(async (page = 1) => {
    setProdLoading(true)
    try {
      const res = await adminAPI.listProducts({ page, page_size: 10 })
      setProducts(res.data.items)
      setProdTotal(res.data.total)
      setProdPage(page)
    } catch { message.error('加载商品失败') }
    finally { setProdLoading(false) }
  }, [])

  const fetchCategories = useCallback(async () => {
    setCatLoading(true)
    try {
      const res = await adminAPI.listCategories()
      setCategories(res.data)
    } catch { message.error('加载分类失败') }
    finally { setCatLoading(false) }
  }, [])

  const fetchOrders = useCallback(async (page = 1, status?: string) => {
    setOrdLoading(true)
    try {
      const res = await adminAPI.listOrders({ page, page_size: 10, status })
      setOrders(res.data.items)
      setOrdTotal(res.data.total)
      setOrdPage(page)
    } catch { message.error('加载订单失败') }
    finally { setOrdLoading(false) }
  }, [])

  const fetchKnowledge = useCallback(async () => {
    setKnLoading(true)
    try {
      const res = await adminAPI.listKnowledge()
      setKnowledges(res.data)
    } catch { message.error('加载知识库失败') }
    finally { setKnLoading(false) }
  }, [])

  useEffect(() => { fetchProducts() }, [fetchProducts])
  useEffect(() => { fetchCategories() }, [fetchCategories])
  useEffect(() => { fetchOrders() }, [fetchOrders])
  useEffect(() => { fetchKnowledge() }, [fetchKnowledge])

  const fetchAfterSales = useCallback(async (page = 1, status?: string) => {
    setAsLoading(true)
    try {
      const res = await adminAPI.listAfterSales({ page, page_size: 10, status })
      setAfterSales(res.data.items)
      setAsTotal(res.data.total)
      setAsPage(page)
    } catch { message.error('加载售后列表失败') }
    finally { setAsLoading(false) }
  }, [])
  useEffect(() => { fetchAfterSales() }, [fetchAfterSales])

  // ── Product CRUD ──
  const openProductModal = (record?: any) => {
    setProdEdit(record || null)
    if (record) prodForm.setFieldsValue(record)
    else prodForm.resetFields()
    setProdModal(true)
  }

  const handleProductSave = async () => {
    const values = await prodForm.validateFields()
    try {
      if (prodEdit) {
        await adminAPI.updateProduct(prodEdit.id, values)
        message.success('商品已更新')
      } else {
        await adminAPI.createProduct(values)
        message.success('商品已创建')
      }
      setProdModal(false)
      fetchProducts(prodPage)
    } catch { message.error('操作失败') }
  }

  const handleProductDelete = async (id: number) => {
    try {
      await adminAPI.deleteProduct(id)
      message.success('已删除')
      fetchProducts(prodPage)
    } catch { message.error('删除失败') }
  }

  // ── Category CRUD ──
  const openCategoryModal = (record?: any) => {
    setCatEdit(record || null)
    if (record) catForm.setFieldsValue(record)
    else catForm.resetFields()
    setCatModal(true)
  }

  const handleCategorySave = async () => {
    const values = await catForm.validateFields()
    try {
      if (catEdit) {
        await adminAPI.updateCategory(catEdit.id, values)
        message.success('分类已更新')
      } else {
        await adminAPI.createCategory(values)
        message.success('分类已创建')
      }
      setCatModal(false)
      fetchCategories()
    } catch { message.error('操作失败') }
  }

  const handleCategoryDelete = async (id: number) => {
    try {
      await adminAPI.deleteCategory(id)
      message.success('已删除')
      fetchCategories()
    } catch { message.error('删除失败') }
  }

  // ── Order status update ──
  const handleOrderStatus = async (id: number, status: string) => {
    try {
      await adminAPI.updateOrderStatus(id, status)
      message.success('状态已更新')
      fetchOrders(ordPage, ordStatusFilter)
    } catch { message.error('更新失败') }
  }

  // ── Knowledge CRUD ──
  const openKnowledgeModal = (record?: any) => {
    setKnEdit(record || null)
    if (record) knForm.setFieldsValue(record)
    else knForm.resetFields()
    setKnModal(true)
  }

  const handleKnowledgeSave = async () => {
    const values = await knForm.validateFields()
    try {
      if (knEdit) {
        await adminAPI.updateKnowledge(knEdit.id, values)
        message.success('已更新')
      } else {
        await adminAPI.createKnowledge(values)
        message.success('已创建')
      }
      setKnModal(false)
      fetchKnowledge()
    } catch { message.error('操作失败') }
  }

  // ── Tickets state ──
  const [tickets, setTickets] = useState<any[]>([])
  const [tktTotal, setTktTotal] = useState(0)
  const [tktPage, setTktPage] = useState(1)
  const [tktLoading, setTktLoading] = useState(false)
  const [tktStatusFilter, setTktStatusFilter] = useState<string | undefined>()
  const [replyModal, setReplyModal] = useState(false)
  const [replyTicket, setReplyTicket] = useState<any>(null)
  const [replyForm] = Form.useForm()

  const fetchTickets = useCallback(async (page = 1, status?: string) => {
    setTktLoading(true)
    try {
      const res = await adminAPI.listTickets({ page, page_size: 10, status })
      setTickets(res.data.items)
      setTktTotal(res.data.total)
      setTktPage(page)
    } catch { message.error('加载工单失败') }
    finally { setTktLoading(false) }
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
      fetchTickets(tktPage, tktStatusFilter)
    } catch { message.error('回复失败') }
  }

  // ── Users state ──
  const [users, setUsers] = useState<any[]>([])
  const [usrTotal, setUsrTotal] = useState(0)
  const [usrPage, setUsrPage] = useState(1)
  const [usrLoading, setUsrLoading] = useState(false)
  const [usrModal, setUsrModal] = useState(false)
  const [usrEdit, setUsrEdit] = useState<any>(null)
  const [usrForm] = Form.useForm()

  const fetchUsers = useCallback(async (page = 1) => {
    setUsrLoading(true)
    try {
      const res = await adminAPI.listUsers({ page, page_size: 10 })
      setUsers(res.data.items)
      setUsrTotal(res.data.total)
      setUsrPage(page)
    } catch { message.error('加载用户失败') }
    finally { setUsrLoading(false) }
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const openUserModal = (record?: any) => {
    setUsrEdit(record || null)
    if (record) usrForm.setFieldsValue(record)
    else usrForm.resetFields()
    setUsrModal(true)
  }

  const handleUserSave = async () => {
    const values = await usrForm.validateFields()
    try {
      if (usrEdit) {
        await adminAPI.updateUser(usrEdit.id, values)
        message.success('用户已更新')
      } else {
        await adminAPI.createUser(values)
        message.success('用户已创建')
      }
      setUsrModal(false)
      fetchUsers(usrPage)
    } catch { message.error('操作失败') }
  }

  const handleKnowledgeDelete = async (id: number) => {
    try {
      await adminAPI.deleteKnowledge(id)
      message.success('已删除')
      fetchKnowledge()
    } catch { message.error('删除失败') }
  }

  // ── Product columns ──
  const prodColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '价格', dataIndex: 'price', width: 90, render: (v: number) => `¥${v}` },
    { title: '库存', dataIndex: 'stock', width: 70 },
    { title: '销量', dataIndex: 'sales_count', width: 70 },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: (s: string) => <Tag color={STATUS_COLOR[s]}>{STATUS_MAP[s]}</Tag>,
    },
    {
      title: '操作', width: 150,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openProductModal(r)}>编辑</Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleProductDelete(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  // ── Order columns ──
  const ordColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '订单号', dataIndex: 'order_no', width: 220, ellipsis: true },
    { title: '用户ID', dataIndex: 'user_id', width: 70 },
    { title: '实付', dataIndex: 'actual_amount', width: 80, render: (v: number) => `¥${v}` },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: (s: string) => <Tag color={STATUS_COLOR[s]}>{STATUS_MAP[s]}</Tag>,
    },
    { title: '创建时间', dataIndex: 'created_at', width: 170, render: (v: string) => v?.replace('T', ' ').slice(0, 19) },
    {
      title: '操作', width: 160,
      render: (_: any, r: any) => (
        <Select size="small" value={r.status} style={{ width: 130 }}
          onChange={(s) => handleOrderStatus(r.id, s)}>
          {ORDER_STATUSES.map(s => (
            <Select.Option key={s} value={s}>{STATUS_MAP[s]}</Select.Option>
          ))}
        </Select>
      ),
    },
  ]

  // ── Knowledge columns ──
  const knColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '标题', dataIndex: 'title', ellipsis: true, width: 200 },
    {
      title: '分类', dataIndex: 'category', width: 90,
      render: (c: string) => <Tag>{c}</Tag>,
    },
    { title: '内容', dataIndex: 'content', ellipsis: true, render: (v: string) => v?.slice(0, 80) + (v?.length > 80 ? '...' : '') },
    {
      title: '状态', dataIndex: 'is_active', width: 70,
      render: (v: boolean) => v ? <Tag color="success">启用</Tag> : <Tag>禁用</Tag>,
    },
    {
      title: '操作', width: 150,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openKnowledgeModal(r)}>编辑</Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleKnowledgeDelete(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  // Flatten categories for table
  const flattenCats = (cats: any[], depth = 0): any[] => {
    const result: any[] = []
    for (const c of cats) {
      result.push({ ...c, _depth: depth })
      if (c.children?.length) result.push(...flattenCats(c.children, depth + 1))
    }
    return result
  }

  const flatCats = flattenCats(categories)
  const catColumns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    {
      title: '名称', dataIndex: 'name',
      render: (v: string, r: any) => (
        <span style={{ paddingLeft: r._depth * 24 }}>{r._depth > 0 ? '├ ' : ''}{v}</span>
      ),
    },
    { title: '排序', dataIndex: 'sort_order', width: 70 },
    {
      title: '状态', dataIndex: 'is_active', width: 80,
      render: (v: boolean) => v ? <Tag color="success">启用</Tag> : <Tag>禁用</Tag>,
    },
    {
      title: '操作', width: 150,
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openCategoryModal(r)}>编辑</Button>
          <Popconfirm title="确认删除？" onConfirm={() => handleCategoryDelete(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  // ── Ticket columns ──
  const tktColumns = [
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

  // ── User columns ──
  const usrColumns = [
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
    {
      title: '状态', dataIndex: 'is_active', width: 80,
      render: (v: boolean) => v ? <Tag color="success">正常</Tag> : <Tag color="error">禁用</Tag>,
    },
    { title: '注册时间', dataIndex: 'created_at', width: 170, render: (v: string) => v?.replace('T', ' ').slice(0, 19) },
    {
      title: '操作', width: 100,
      render: (_: any, r: any) => (
        <Button size="small" icon={<EditOutlined />} onClick={() => openUserModal(r)}>编辑</Button>
      ),
    },
  ]

  // ── Render ──
  const tabItems = [
    {
      key: 'products' as TabKey,
      label: <span><ShoppingOutlined /> 商品管理</span>,
      children: (
        <Card extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => fetchProducts(prodPage)}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openProductModal()}>添加商品</Button>
          </Space>
        }>
          <Table rowKey="id" columns={prodColumns} dataSource={products} loading={prodLoading}
            pagination={{ current: prodPage, total: prodTotal, pageSize: 10, onChange: fetchProducts }}
            scroll={{ x: 800 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'categories' as TabKey,
      label: <span><AppstoreOutlined /> 分类管理</span>,
      children: (
        <Card extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={fetchCategories}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openCategoryModal()}>添加分类</Button>
          </Space>
        }>
          <Table rowKey="id" columns={catColumns} dataSource={flatCats} loading={catLoading}
            pagination={false} scroll={{ x: 600 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'orders' as TabKey,
      label: <span><OrderedListOutlined /> 订单管理</span>,
      children: (
        <Card extra={
          <Space>
            <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
              value={ordStatusFilter} onChange={(v) => { setOrdStatusFilter(v); fetchOrders(1, v) }}>
              {ORDER_STATUSES.map(s => (
                <Select.Option key={s} value={s}>{STATUS_MAP[s]}</Select.Option>
              ))}
            </Select>
            <Button icon={<ReloadOutlined />} onClick={() => fetchOrders(ordPage, ordStatusFilter)}>刷新</Button>
          </Space>
        }>
          <Table rowKey="id" columns={ordColumns} dataSource={orders} loading={ordLoading}
            pagination={{ current: ordPage, total: ordTotal, pageSize: 10, onChange: (p) => fetchOrders(p, ordStatusFilter) }}
            scroll={{ x: 900 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'knowledge' as TabKey,
      label: <span><BookOutlined /> 知识库</span>,
      children: (
        <Card extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={fetchKnowledge}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openKnowledgeModal()}>添加文档</Button>
          </Space>
        }>
          <Table rowKey="id" columns={knColumns} dataSource={knowledges} loading={knLoading}
            pagination={{ defaultPageSize: 15 }} scroll={{ x: 800 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'tickets' as TabKey,
      label: <span><CustomerServiceOutlined /> 工单管理</span>,
      children: (
        <Card extra={
          <Space>
            <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
              value={tktStatusFilter} onChange={(v) => { setTktStatusFilter(v); fetchTickets(1, v) }}>
              <Select.Option value="pending">待处理</Select.Option>
              <Select.Option value="processing">处理中</Select.Option>
              <Select.Option value="replied">已回复</Select.Option>
              <Select.Option value="closed">已关闭</Select.Option>
            </Select>
            <Button icon={<ReloadOutlined />} onClick={() => fetchTickets(tktPage, tktStatusFilter)}>刷新</Button>
          </Space>
        }>
          <Table rowKey="id" columns={tktColumns} dataSource={tickets} loading={tktLoading}
            pagination={{ current: tktPage, total: tktTotal, pageSize: 10, onChange: (p) => fetchTickets(p, tktStatusFilter) }}
            scroll={{ x: 1000 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'users' as TabKey,
      label: <span><TeamOutlined /> 用户管理</span>,
      children: (
        <Card extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => fetchUsers(usrPage)}>刷新</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openUserModal()}>添加用户</Button>
          </Space>
        }>
          <Table rowKey="id" columns={usrColumns} dataSource={users} loading={usrLoading}
            pagination={{ current: usrPage, total: usrTotal, pageSize: 10, onChange: fetchUsers }}
            scroll={{ x: 900 }} size="middle" />
        </Card>
      ),
    },
    {
      key: 'afterSales' as TabKey,
      label: <span><OrderedListOutlined /> 售后管理</span>,
      children: (
        <Card extra={
          <Space>
            <Select allowClear placeholder="筛选状态" style={{ width: 120 }}
              value={asStatusFilter} onChange={(v) => { setAsStatusFilter(v); fetchAfterSales(1, v) }}>
              <Select.Option value="pending_review">审核中</Select.Option>
              <Select.Option value="approved">已通过</Select.Option>
              <Select.Option value="rejected">已拒绝</Select.Option>
              <Select.Option value="cancelled">已取消</Select.Option>
            </Select>
            <Button icon={<ReloadOutlined />} onClick={() => fetchAfterSales(asPage, asStatusFilter)}>刷新</Button>
          </Space>
        }>
          <Table rowKey="id" dataSource={afterSales} loading={asLoading}
            pagination={{ current: asPage, total: asTotal, pageSize: 10, onChange: (p) => fetchAfterSales(p, asStatusFilter) }}
            scroll={{ x: 900 }} size="middle"
            columns={[
              { title: 'ID', dataIndex: 'id', width: 60 },
              { title: '订单号', dataIndex: 'order_no', width: 160, ellipsis: true },
              { title: '用户ID', dataIndex: 'user_id', width: 70 },
              { title: '类型', dataIndex: 'type', width: 80, render: (v: string) => v === 'refund_only' ? '仅退款' : '退货退款' },
              { title: '退款金额', dataIndex: 'refund_amount', width: 90, render: (v: number) => `¥${v}` },
              { title: '状态', dataIndex: 'status', width: 80, render: (v: string) => {
                const m: Record<string, { color: string; label: string }> = {
                  pending_review: { color: 'orange', label: '审核中' },
                  approved: { color: 'green', label: '已通过' },
                  rejected: { color: 'red', label: '已拒绝' },
                  cancelled: { color: 'default', label: '已取消' },
                }
                return <Tag color={m[v]?.color}>{m[v]?.label || v}</Tag>
              }},
              { title: '原因', dataIndex: 'reason', width: 120, ellipsis: true },
              { title: '申请时间', dataIndex: 'created_at', width: 140, render: (v: string) => new Date(v).toLocaleString('zh-CN') },
              { title: '操作', key: 'action', width: 140, render: (_: any, record: any) =>
                record.status === 'pending_review' ? (
                  <Space>
                    <Popconfirm title="通过售后？将退款并恢复库存" onConfirm={async () => {
                      await adminAPI.approveAfterSale(record.id)
                      message.success('已通过并退款')
                      fetchAfterSales(asPage, asStatusFilter)
                    }}>
                      <Button type="link" size="small">通过</Button>
                    </Popconfirm>
                    <Popconfirm title="确认拒绝？" onConfirm={async () => {
                      await adminAPI.rejectAfterSale(record.id)
                      message.success('已拒绝')
                      fetchAfterSales(asPage, asStatusFilter)
                    }}>
                      <Button type="link" danger size="small">拒绝</Button>
                    </Popconfirm>
                  </Space>
                ) : null
              },
            ]}
          />
        </Card>
      ),
    },
  ]

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 16px' }}>
      <Title level={3} style={{ marginBottom: 24 }}>管理后台</Title>
      <Tabs activeKey={activeTab} onChange={(k) => setActiveTab(k as TabKey)} items={tabItems} />

      {/* ── Product Modal ── */}
      <Modal title={prodEdit ? '编辑商品' : '添加商品'} open={prodModal}
        onOk={handleProductSave} onCancel={() => setProdModal(false)} width={640} destroyOnClose>
        <Form form={prodForm} layout="vertical" initialValues={{ status: 'draft', stock: 0 }}>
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

      {/* ── Category Modal ── */}
      <Modal title={catEdit ? '编辑分类' : '添加分类'} open={catModal}
        onOk={handleCategorySave} onCancel={() => setCatModal(false)} destroyOnClose>
        <Form form={catForm} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="parent_id" label="父分类ID（空为顶级）"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="sort_order" label="排序"><InputNumber min={0} /></Form.Item>
          <Form.Item name="is_active" label="状态" initialValue={true}>
            <Select options={[{ value: true, label: '启用' }, { value: false, label: '禁用' }]} />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Knowledge Modal ── */}
      <Modal title={knEdit ? '编辑文档' : '添加文档'} open={knModal}
        onOk={handleKnowledgeSave} onCancel={() => setKnModal(false)} width={640} destroyOnClose>
        <Form form={knForm} layout="vertical" initialValues={{ category: 'faq', is_active: true }}>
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

      {/* ── Ticket Reply Modal ── */}
      <Modal title={`回复工单 #${replyTicket?.id || ''}`} open={replyModal}
        onOk={handleReply} onCancel={() => setReplyModal(false)} width={600} destroyOnClose>
        {replyTicket && (
          <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="标题">{replyTicket.title}</Descriptions.Item>
            <Descriptions.Item label="用户ID">{replyTicket.user_id}</Descriptions.Item>
            <Descriptions.Item label="内容">{replyTicket.content}</Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={({ pending: 'processing', processing: 'blue', replied: 'success', closed: 'default' } as Record<string, string>)[replyTicket.status]}>
                {({ pending: '待处理', processing: '处理中', replied: '已回复', closed: '已关闭' } as Record<string, string>)[replyTicket.status]}
              </Tag>
            </Descriptions.Item>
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

      {/* ── User Modal ── */}
      <Modal title={usrEdit ? '编辑用户' : '添加用户'} open={usrModal}
        onOk={handleUserSave} onCancel={() => setUsrModal(false)} width={500} destroyOnClose>
        <Form form={usrForm} layout="vertical" initialValues={{ role: 'customer' }}>
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="邮箱" rules={[{ required: true, message: '请输入邮箱', type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="手机号">
            <Input placeholder="选填" />
          </Form.Item>
          <Form.Item name="password" label={usrEdit ? '新密码（留空不修改）' : '密码'}
            rules={usrEdit ? [] : [{ required: true, message: '请输入密码' }]}>
            <Input.Password placeholder={usrEdit ? '留空则不修改密码' : ''} />
          </Form.Item>
          <Form.Item name="role" label="角色">
            <Select options={[
              { value: 'customer', label: '顾客' },
              { value: 'customer_service', label: '客服' },
              { value: 'admin', label: '管理员' },
            ]} />
          </Form.Item>
          {usrEdit && (
            <Form.Item name="is_active" label="状态">
              <Select options={[
                { value: true, label: '正常' },
                { value: false, label: '禁用' },
              ]} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  )
}
