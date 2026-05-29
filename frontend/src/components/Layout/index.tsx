import { useEffect } from 'react'
import { Outlet, useNavigate, Link } from 'react-router-dom'
import { Layout as AntLayout, Menu, Button, Space, Badge } from 'antd'
import { ShoppingCartOutlined, UserOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCartStore } from '@/stores/useCartStore'

const { Header, Content, Footer } = AntLayout

export default function Layout() {
  const { isAuthenticated, user, logout } = useAuthStore()
  const { totalCount, fetchCart } = useCartStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) fetchCart()
  }, [isAuthenticated])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#001529' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <Link to="/" style={{ color: '#fff', fontSize: 20, fontWeight: 'bold', textDecoration: 'none' }}>
            电商平台
          </Link>
          <Menu
            theme="dark"
            mode="horizontal"
            selectable={false}
            items={[
              { key: 'products', label: '全部商品', onClick: () => navigate('/products') },
            ]}
            style={{ background: 'transparent', borderBottom: 'none' }}
          />
        </div>
        <Space size="middle">
          <Badge count={totalCount}>
            <ShoppingCartOutlined
              style={{ color: '#fff', fontSize: 20, cursor: 'pointer' }}
              onClick={() => navigate('/cart')}
            />
          </Badge>
          {isAuthenticated ? (
            <Menu
              theme="dark"
              mode="horizontal"
              selectable={false}
              items={[
                {
                  key: 'user',
                  icon: <UserOutlined />,
                  label: user?.username,
                  children: [
                    { key: 'orders', label: '我的订单', onClick: () => navigate('/orders') },
                    { key: 'profile', label: '个人中心', onClick: () => navigate('/profile') },
                    { key: 'service', label: 'AI客服', onClick: () => navigate('/customer-service') },
                    { type: 'divider' },
                    { key: 'logout', label: '退出登录', onClick: handleLogout },
                  ],
                },
              ]}
              style={{ background: 'transparent', borderBottom: 'none' }}
            />
          ) : (
            <Space>
              <Button type="link" style={{ color: '#fff' }} onClick={() => navigate('/login')}>
                登录
              </Button>
              <Button type="primary" ghost onClick={() => navigate('/register')}>
                注册
              </Button>
            </Space>
          )}
        </Space>
      </Header>
      <Content style={{ padding: '24px 50px' }}>
        <Outlet />
      </Content>
      <Footer style={{ textAlign: 'center' }}>
        电商平台 &copy;{new Date().getFullYear()}
      </Footer>
    </AntLayout>
  )
}
