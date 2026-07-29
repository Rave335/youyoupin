import { useEffect, useState } from 'react'
import { Outlet, useNavigate, Link } from 'react-router-dom'
import { Layout as AntLayout, Button, Space, Badge, Dropdown, Avatar, Typography, Modal, Form, Input, App } from 'antd'
import {
  ShoppingCartOutlined,
  UserOutlined,
  OrderedListOutlined,
  IdcardOutlined,
  CustomerServiceOutlined,
  LogoutOutlined,
  EnvironmentOutlined,
  SwapOutlined,
  FileTextOutlined,
  HeartOutlined,
  EyeOutlined,
  CarOutlined,
  LockOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/useAuthStore'
import { useCartStore } from '@/stores/useCartStore'
import ChatWidget from '@/components/ChatWidget'
import SearchBar from '@/components/SearchBar'
import client from '@/api/client'
import { authAPI } from '@/api/auth'
import type { MenuProps } from 'antd'

const { Header, Content, Footer } = AntLayout
const { Text } = Typography
const BRAND_LOGO_SRC = '/images/logo.png'

export default function Layout() {
  const { isAuthenticated, user, login, logout } = useAuthStore()
  const { totalCount, fetchCart } = useCartStore()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordForm] = Form.useForm()

  // 页面刷新后恢复用户信息
  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (token && !user) {
      client.get('/auth/me').then((res) => {
        login(res.data, token, sessionStorage.getItem('refreshToken') || '')
      }).catch(() => {
        sessionStorage.removeItem('accessToken')
        sessionStorage.removeItem('refreshToken')
      })
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) fetchCart()
  }, [isAuthenticated])

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const handleSwitchAccount = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const openChangePassword = () => {
    passwordForm.resetFields()
    setPasswordModalOpen(true)
  }

  const handleChangePassword = async (values: { current_password: string; new_password: string }) => {
    setSavingPassword(true)
    try {
      await authAPI.changePassword(values)
      message.success('密码已修改')
      passwordForm.resetFields()
      setPasswordModalOpen(false)
    } catch (err: any) {
      message.error(err.response?.data?.detail || '密码修改失败')
    } finally {
      setSavingPassword(false)
    }
  }

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'user-info',
      label: (
        <div style={{ padding: '4px 0', cursor: 'default' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar
              size={40}
              style={{ backgroundColor: '#4f46e5', flexShrink: 0 }}
              src={user?.avatar_url || undefined}
              icon={<UserOutlined />}
            />
            <div>
              <Text strong style={{ fontSize: 15 }}>{user?.username}</Text>
              <br />
              <Text type="secondary" style={{ fontSize: 12 }}>{user?.email}</Text>
            </div>
          </div>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'orders',
      icon: <OrderedListOutlined />,
      label: '我的订单',
      onClick: () => navigate('/orders'),
    },
    {
      key: 'profile',
      icon: <IdcardOutlined />,
      label: '个人信息',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'change-password',
      icon: <LockOutlined />,
      label: '修改密码',
      onClick: openChangePassword,
    },
    {
      key: 'addresses',
      icon: <EnvironmentOutlined />,
      label: '收货地址',
      onClick: () => navigate('/profile?tab=addresses'),
    },
    {
      key: 'favorites',
      icon: <HeartOutlined />,
      label: '我的收藏',
      onClick: () => navigate('/favorites'),
    },
    {
      key: 'history',
      icon: <EyeOutlined />,
      label: '我的足迹',
      onClick: () => navigate('/browsing-history'),
    },
    {
      key: 'logistics',
      icon: <CarOutlined />,
      label: '物流信息',
      onClick: () => navigate('/logistics'),
    },
    {
      key: 'service',
      icon: <CustomerServiceOutlined />,
      label: 'AI 客服',
      onClick: () => navigate('/customer-service'),
    },
    ...(user?.role === 'admin' || user?.role === 'customer_service' ? [{
      key: 'tickets',
      icon: <FileTextOutlined />,
      label: '我的工单',
      onClick: () => navigate('/tickets'),
    }] : []),
    { type: 'divider' },
    ...(user?.role === 'admin' ? [{
      key: 'admin',
      icon: <ShoppingCartOutlined />,
      label: '管理后台',
      onClick: () => navigate('/admin'),
    }] : []),
    { type: 'divider' },
    {
      key: 'switch-account',
      icon: <SwapOutlined />,
      label: '切换账号',
      onClick: handleSwitchAccount,
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: handleLogout,
    },
  ]

  return (
    <AntLayout style={{ minHeight: '100vh', background: '#faf9fe' }}>
      {/* ── Header ── */}
      <Header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #e8e6f0',
        padding: '0 32px',
        height: 64,
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
      }}>
        {/* 左侧：Logo + 导航 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
          <Link
            to="/"
            style={{
              fontSize: 21,
              fontWeight: 750,
              color: '#4f46e5',
              letterSpacing: '-0.02em',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <img
              src={BRAND_LOGO_SRC}
              alt="优有品 Logo"
              style={{
                display: 'block',
                width: 36,
                height: 36,
                objectFit: 'cover',
                borderRadius: 10,
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.18)',
                flexShrink: 0,
              }}
            />
            优有品
          </Link>
          <div style={{ display: 'flex', gap: 2 }}>
            {[
              { key: 'products', label: '全部商品', path: '/products' },
              { key: 'orders', label: '我的订单', path: '/orders' },
            ].map((item) => (
              <Button
                key={item.key}
                type="text"
                onClick={() => navigate(item.path)}
                style={{
                  color: '#475569',
                  fontWeight: 520,
                  fontSize: 15,
                  height: 38,
                  borderRadius: 10,
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>

        {/* 中间：搜索栏 */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center', padding: '0 24px' }}>
          <SearchBar />
        </div>

        {/* 右侧：购物车 + 用户 */}
        <Space size={6}>
          <Badge count={totalCount} size="small" offset={[-2, 2]}>
            <Button
              type="text"
              icon={<ShoppingCartOutlined style={{ fontSize: 20 }} />}
              onClick={() => navigate('/cart')}
              style={{ height: 40, width: 40, borderRadius: 10 }}
            />
          </Badge>
          {isAuthenticated ? (
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
              <div style={{
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 10px',
                borderRadius: 12,
                background: '#f5f4fa',
                transition: 'background 0.2s',
              }}>
                <Avatar
                  size={32}
                  style={{ backgroundColor: '#4f46e5', flexShrink: 0 }}
                  src={user?.avatar_url || undefined}
                  icon={<UserOutlined />}
                />
                <Text strong style={{ fontSize: 14, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.username}
                </Text>
              </div>
            </Dropdown>
          ) : (
            <Space size={6}>
              <Button
                type="text"
                onClick={() => navigate('/login')}
                style={{ fontWeight: 520, height: 38, borderRadius: 10 }}
              >
                登录
              </Button>
              <Button
                type="primary"
                onClick={() => navigate('/register')}
                style={{
                  fontWeight: 620,
                  height: 38,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                  border: 'none',
                }}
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

      {/* AI 客服悬浮小窗 */}
      <ChatWidget />

      <Modal
        title="修改密码"
        open={passwordModalOpen}
        onCancel={() => {
          passwordForm.resetFields()
          setPasswordModalOpen(false)
        }}
        onOk={() => passwordForm.submit()}
        confirmLoading={savingPassword}
        okText="确认修改"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={passwordForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            label="当前密码"
            name="current_password"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password placeholder="请输入当前密码" />
          </Form.Item>
          <Form.Item
            label="新密码"
            name="new_password"
            rules={[{ required: true, min: 6, message: '新密码至少 6 个字符' }]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            label="确认新密码"
            name="confirm_password"
            dependencies={['new_password']}
            rules={[
              { required: true, message: '请确认新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('new_password') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次密码输入不一致'))
                },
              }),
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Footer ── */}
      <Footer style={{
        background: '#f5f4fa',
        borderTop: '1px solid #e8e6f0',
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
          <span style={{ color: '#94a3b8', fontSize: 14 }}>
            优有品 &copy;{new Date().getFullYear()} - 品质生活，从这里开始
          </span>
          <div style={{ display: 'flex', gap: 24 }}>
            {[
              { key: 'products', label: '全部商品', path: '/products' },
              { key: 'service', label: 'AI客服', path: '/customer-service' },
            ].map((item) => (
              <a
                key={item.key}
                onClick={() => navigate(item.path)}
                style={{ color: '#475569', fontSize: 14, cursor: 'pointer', fontWeight: 500 }}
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
