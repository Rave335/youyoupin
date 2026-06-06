import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, Typography, message, App } from 'antd'
import { LockOutlined, MailOutlined, ShopOutlined } from '@ant-design/icons'
import { authAPI } from '@/api/auth'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

export default function AdminLogin() {
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const handleSubmit = async (values: { email: string; password: string }) => {
    setLoading(true)
    try {
      const res = await authAPI.login(values)
      const { access_token, refresh_token } = res.data
      // 保存 token 后获取用户信息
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
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
    }}>
      <div style={{
        width: 400,
        padding: '48px 40px',
        background: 'rgba(255,255,255,0.03)',
        borderRadius: 16,
        border: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(20px)',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
            margin: '0 auto 16px',
          }} />
          <Title level={3} style={{ color: '#fff', margin: 0, letterSpacing: 2 }}>
            后台管理
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 14 }}>
            请使用管理员账号登录
          </Text>
        </div>

        <Form onFinish={handleSubmit} size="large">
          <Form.Item name="email" rules={[{ required: true, message: '请输入管理员邮箱' }]}>
            <Input
              prefix={<MailOutlined style={{ color: 'rgba(255,255,255,0.35)' }} />}
              placeholder="管理员邮箱"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10,
                color: '#fff',
                height: 48,
              }}
            />
          </Form.Item>

          <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password
              prefix={<LockOutlined style={{ color: 'rgba(255,255,255,0.35)' }} />}
              placeholder="密码"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 10,
                height: 48,
              }}
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={{
                height: 48,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                border: 'none',
                fontWeight: 600,
                fontSize: 16,
              }}
            >
              登 录
            </Button>
          </Form.Item>
        </Form>

        <div style={{ textAlign: 'center' }}>
          <Button
            type="link"
            icon={<ShopOutlined />}
            onClick={() => navigate('/')}
            style={{ color: 'rgba(255,255,255,0.45)' }}
          >
            返回商城首页
          </Button>
        </div>
      </div>
    </div>
  )
}
