import { useEffect } from 'react'
import { Outlet, useNavigate, Link } from 'react-router-dom'
import { Layout as AntLayout, Button, Space, Badge } from 'antd'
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
    <AntLayout style={{ minHeight: '100vh', background: '#f8f9fb' }}>
      {/* ── Header ── */}
      <Header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: '#fff',
        borderBottom: '1px solid #eef0f4',
        padding: '0 32px',
        height: 64,
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}>
        {/* Left: Logo + Nav */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
          <Link
            to="/"
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: '#1e1e24',
              letterSpacing: '-0.01em',
              textDecoration: 'none',
            }}
          >
            电商平台
          </Link>
          <div style={{ display: 'flex', gap: 4 }}>
            {[
              { key: 'products', label: '全部商品', path: '/products' },
              { key: 'orders', label: '我的订单', path: '/orders' },
            ].map((item) => (
              <Button
                key={item.key}
                type="text"
                onClick={() => navigate(item.path)}
                style={{
                  color: '#5c6370',
                  fontWeight: 500,
                  fontSize: 15,
                  height: 38,
                  borderRadius: 8,
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Right: Cart + User */}
        <Space size={4}>
          <Badge count={totalCount} size="small" offset={[-2, 2]}>
            <Button
              type="text"
              icon={<ShoppingCartOutlined style={{ fontSize: 20 }} />}
              onClick={() => navigate('/cart')}
              style={{ height: 40, width: 40, borderRadius: 10 }}
            />
          </Badge>
          {isAuthenticated ? (
            <Button
              type="text"
              icon={<UserOutlined style={{ fontSize: 15 }} />}
              onClick={() => navigate('/profile')}
              style={{ height: 40, borderRadius: 10, fontWeight: 500, color: '#1e1e24' }}
            >
              {user?.username}
            </Button>
          ) : (
            <Space size={8}>
              <Button
                type="text"
                onClick={() => navigate('/login')}
                style={{ fontWeight: 500, height: 38, borderRadius: 8 }}
              >
                登录
              </Button>
              <Button
                type="primary"
                onClick={() => navigate('/register')}
                style={{ fontWeight: 600, height: 38, borderRadius: 8 }}
              >
                注册
              </Button>
            </Space>
          )}
        </Space>
      </Header>

      {/* ── Content ── */}
      <Content style={{ minHeight: 'calc(100vh - 64px - 80px)' }}>
        <div className="page-enter">
          <Outlet />
        </div>
      </Content>

      {/* ── Footer ── */}
      <Footer style={{
        background: '#f0f2f5',
        borderTop: '1px solid #eef0f4',
        padding: '28px 32px',
      }}>
        <div style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}>
          <span style={{ color: '#8c93a0', fontSize: 14 }}>
            电商平台 &copy;{new Date().getFullYear()} - 品质生活，从这里开始
          </span>
          <div style={{ display: 'flex', gap: 24 }}>
            {[
              { key: 'products', label: '全部商品', path: '/products' },
              { key: 'service', label: 'AI客服', path: '/customer-service' },
            ].map((item) => (
              <a
                key={item.key}
                onClick={() => navigate(item.path)}
                style={{ color: '#5c6370', fontSize: 14, cursor: 'pointer', fontWeight: 500 }}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </Footer>
    </AntLayout>
  )
}
