import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, Typography, message } from 'antd'
import { LockOutlined, MailOutlined, ShopOutlined } from '@ant-design/icons'
import { authAPI } from '@/api/auth'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography
const BRAND_LOGO_SRC = '/images/logo.png'

export default function AdminLogin() {
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const handleSubmit = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      const res = await authAPI.login(values)
      const { access_token, refresh_token } = res.data
      sessionStorage.setItem('accessToken', access_token)
      sessionStorage.setItem('refreshToken', refresh_token)
      const meRes = await authAPI.getMe()
      const user = meRes.data
      if (user.role !== 'admin' && user.role !== 'customer_service') {
        sessionStorage.removeItem('accessToken')
        sessionStorage.removeItem('refreshToken')
        message.error('此账号无管理权限，请使用管理员账号登录')
        return
      }
      login(user, access_token, refresh_token)
      message.success(`欢迎回来，${user.username}`)
      navigate('/admin', { replace: true })
    } catch {
      sessionStorage.removeItem('accessToken')
      sessionStorage.removeItem('refreshToken')
      message.error('账号或密码错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#f5f5f5',
    }}>
      <div style={{ width: 380 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <img
            src={BRAND_LOGO_SRC}
            alt="优有品 Logo"
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              objectFit: 'cover',
              margin: '0 auto 20px',
              display: 'block',
              boxShadow: '0 10px 24px rgba(0,0,0,0.12)',
            }}
          />
          <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#141414' }}>
            管理后台
          </Title>
          <Text style={{ color: '#999', fontSize: 14, marginTop: 4, display: 'block' }}>
            请使用管理员账号登录
          </Text>
        </div>

        {/* 登录卡片 */}
        <div style={{
          background: '#fff',
          borderRadius: 16,
          padding: '36px 32px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.04)',
          border: '1px solid #ebebeb',
        }}>
          <Form onFinish={handleSubmit} size="large" layout="vertical">
            <Form.Item
              name="email"
              label={<span style={{ color: '#333', fontWeight: 500, fontSize: 13 }}>邮箱</span>}
              rules={[{ required: true, message: '请输入管理员邮箱' }]}
            >
              <Input
                prefix={<MailOutlined style={{ color: '#bbb' }} />}
                placeholder="admin@example.com"
                style={{ borderRadius: 10, height: 46 }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ color: '#333', fontWeight: 500, fontSize: 13 }}>密码</span>}
              rules={[{ required: true, message: '请输入密码' }]}
              style={{ marginBottom: 24 }}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#bbb' }} />}
                placeholder="········"
                style={{ borderRadius: 10, height: 46 }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                block
                style={{
                  height: 46,
                  borderRadius: 10,
                  background: '#141414',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: 15,
                }}
              >
                登 录
              </Button>
            </Form.Item>
          </Form>
        </div>

        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <Button
            type="link"
            icon={<ShopOutlined />}
            onClick={() => navigate('/')}
            style={{ color: '#999' }}
          >
            返回商城首页
          </Button>
        </div>
      </div>
    </div>
  )
}
