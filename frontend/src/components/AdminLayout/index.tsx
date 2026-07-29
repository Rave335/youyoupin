import { useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Button, Typography, Avatar, Dropdown, Space, Divider } from 'antd'
import {
  DashboardOutlined,
  ShoppingOutlined,
  AppstoreOutlined,
  OrderedListOutlined,
  BookOutlined,
  CustomerServiceOutlined,
  TeamOutlined,
  ToolOutlined,
  ShopOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/useAuthStore'

const { Sider, Content, Header } = Layout
const { Text } = Typography
const BRAND_LOGO_SRC = '/images/logo.png'

const menuItems = [
  { key: '/admin', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/admin/products', icon: <ShoppingOutlined />, label: '商品管理' },
  { key: '/admin/categories', icon: <AppstoreOutlined />, label: '分类管理' },
  { key: '/admin/orders', icon: <OrderedListOutlined />, label: '订单管理' },
  { key: '/admin/knowledge', icon: <BookOutlined />, label: '知识库' },
  { key: '/admin/tickets', icon: <CustomerServiceOutlined />, label: '工单管理' },
  { key: '/admin/users', icon: <TeamOutlined />, label: '用户管理' },
  { key: '/admin/after-sales', icon: <ToolOutlined />, label: '售后管理' },
]

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const selectedKey = menuItems.find(
    (item) => location.pathname === item.key || (
      item.key !== '/admin' && location.pathname.startsWith(item.key)
    )
  )?.key || '/admin'

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* ── 侧边栏 ── */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={232}
        style={{
          background: '#fafafa',
          borderRight: '1px solid #ebebeb',
        }}
      >
        {/* Logo */}
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          padding: '0 20px',
          gap: 10,
        }}>
          <img
            src={BRAND_LOGO_SRC}
            alt="优有品 Logo"
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              objectFit: 'cover',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
            }}
          />
          {!collapsed && (
            <div>
              <div style={{ fontSize: 15, fontWeight: 650, color: '#141414', lineHeight: 1.2 }}>优有品</div>
              <div style={{ fontSize: 11, color: '#999', lineHeight: 1.2 }}>管理后台</div>
            </div>
          )}
        </div>

        <Divider style={{ margin: 0, borderColor: '#ebebeb' }} />

        {/* 菜单 */}
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{
            background: 'transparent',
            borderInlineEnd: 'none',
            marginTop: 12,
            padding: '0 12px',
          }}
          inlineIndent={16}
        />

        {/* 底部 */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          padding: '16px 12px',
          borderTop: '1px solid #ebebeb',
        }}>
          <Button
            type="text"
            block
            icon={<ShopOutlined />}
            onClick={() => navigate('/')}
            style={{
              color: '#666',
              justifyContent: 'flex-start',
              textAlign: 'left',
              borderRadius: 8,
              height: 38,
            }}
          >
            {!collapsed && '返回商城'}
          </Button>
        </div>
      </Sider>

      {/* ── 主区域 ── */}
      <Layout style={{ background: '#f5f5f5' }}>
        {/* 顶部栏 */}
        <Header style={{
          background: '#fff',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #ebebeb',
          height: 64,
        }}>
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: 16, width: 36, height: 36, color: '#666' }}
          />

          <Space size={16}>
            <Button
              type="text"
              icon={<SettingOutlined />}
              style={{ color: '#666', borderRadius: 8 }}
            />
            <Dropdown menu={{
              items: [
                { key: 'shop', icon: <ShopOutlined />, label: '返回商城', onClick: () => navigate('/') },
                { type: 'divider' },
                { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true, onClick: handleLogout },
              ],
            }} placement="bottomRight">
              <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
                <Avatar size={34} style={{ backgroundColor: '#141414', fontSize: 14 }}>
                  {user?.username?.[0]?.toUpperCase()}
                </Avatar>
                <div style={{ lineHeight: 1.2 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#141414' }}>{user?.username}</div>
                  <div style={{ fontSize: 11, color: '#999' }}>管理员</div>
                </div>
              </div>
            </Dropdown>
          </Space>
        </Header>

        {/* 内容区 */}
        <Content style={{ margin: '20px 24px', minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
