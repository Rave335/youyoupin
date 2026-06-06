import { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Typography } from 'antd'
import {
  ShoppingOutlined,
  OrderedListOutlined,
  TeamOutlined,
  DollarOutlined,
} from '@ant-design/icons'
import { adminAPI } from '@/api/admin'

const { Title } = Typography

export default function AdminDashboard() {
  const [stats, setStats] = useState({ products: 0, orders: 0, users: 0, revenue: 0 })

  useEffect(() => {
    Promise.all([
      adminAPI.listProducts({ page: 1, page_size: 1 }),
      adminAPI.listOrders({ page: 1, page_size: 1 }),
      adminAPI.listUsers({ page: 1, page_size: 1 }),
    ]).then(([prod, ord, usr]) => {
      setStats({
        products: prod.data.total || 0,
        orders: ord.data.total || 0,
        users: usr.data.total || 0,
        revenue: 0,
      })
    }).catch(() => {})
  }, [])

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>仪表盘</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="商品总数"
              value={stats.products}
              prefix={<ShoppingOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="订单总数"
              value={stats.orders}
              prefix={<OrderedListOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="用户总数"
              value={stats.users}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="营收 (元)"
              value={stats.revenue}
              prefix={<DollarOutlined />}
              precision={2}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}
