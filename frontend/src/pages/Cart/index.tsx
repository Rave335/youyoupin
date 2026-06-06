import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table, Button, InputNumber, Image, Typography, Space, Empty, Spin, Popconfirm } from 'antd'
import { DeleteOutlined, ShoppingOutlined } from '@ant-design/icons'
import { useCartStore } from '@/stores/useCartStore'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

export default function Cart() {
  const { items, totalCount, totalAmount, loading, fetchCart, updateQuantity, removeItem, clearCart } = useCartStore()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    fetchCart()
  }, [isAuthenticated])

  const columns = [
    {
      title: '商品',
      dataIndex: 'product_name',
      key: 'product',
      width: 360,
      render: (_: string, record: any) => (
        <Space align="start" onClick={() => navigate(`/products/${record.product_id}`)} style={{ cursor: 'pointer' }}>
          <Image
            src={record.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect fill="#e8e6f0" width="80" height="80"/><text fill="#94a3b8" font-size="20" font-family="sans-serif" x="40" y="48" text-anchor="middle">${(record.product_name||'商品').slice(0,2)}</text></svg>`)}`}
            width={80}
            height={80}
            style={{ borderRadius: 6, objectFit: 'cover' }}
            preview={false}
          />
          <Text strong>{record.product_name}</Text>
        </Space>
      ),
    },
    {
      title: '单价',
      dataIndex: 'price',
      key: 'price',
      width: 140,
      render: (_: number, record: any) => {
        const displayPrice = record.discount_price || record.price
        return <span style={{ color: '#f5222d', fontWeight: 'bold' }}>¥{displayPrice}</span>
      },
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 140,
      render: (qty: number, record: any) => (
        <InputNumber
          min={1}
          max={record.stock}
          value={qty}
          onChange={(v) => updateQuantity(record.id, v || 1)}
        />
      ),
    },
    {
      title: '小计',
      key: 'subtotal',
      width: 140,
      render: (_: any, record: any) => {
        const price = record.discount_price || record.price
        return <span style={{ color: '#f5222d', fontWeight: 'bold' }}>¥{(price * record.quantity).toFixed(2)}</span>
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: any) => (
        <Popconfirm title="确定移除该商品？" onConfirm={() => removeItem(record.id)}>
          <Button type="text" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ]

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>

  return (
    <div>
      <Title level={3}>购物车</Title>
      {items.length === 0 ? (
        <Empty description="购物车是空的" style={{ padding: 80 }}>
          <Button type="primary" icon={<ShoppingOutlined />} onClick={() => navigate('/products')}>
            去逛逛
          </Button>
        </Empty>
      ) : (
        <>
          <Table
            columns={columns}
            dataSource={items}
            rowKey="id"
            pagination={false}
            style={{ background: '#fff', borderRadius: 8 }}
          />
          <div style={{
            display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
            marginTop: 24, padding: '16px 24px', background: '#fff', borderRadius: 8,
            gap: 24,
          }}>
            <Text>共 <strong>{totalCount}</strong> 件商品</Text>
            <Text style={{ fontSize: 18 }}>
              合计：<span style={{ color: '#f5222d', fontWeight: 'bold', fontSize: 24 }}>¥{totalAmount.toFixed(2)}</span>
            </Text>
            <Space>
              <Button onClick={() => clearCart()}>清空购物车</Button>
              <Button type="primary" size="large" onClick={() => navigate('/checkout')}>
                去结算
              </Button>
            </Space>
          </div>
        </>
      )}
    </div>
  )
}
