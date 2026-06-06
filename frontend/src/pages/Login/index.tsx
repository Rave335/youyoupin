import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Form, Input, Button, Card, Typography, App, Tabs } from 'antd'
import { UserOutlined, LockOutlined, PhoneOutlined, MessageOutlined, MailOutlined } from '@ant-design/icons'
import { authAPI } from '@/api/auth'
import { useAuthStore } from '@/stores/useAuthStore'

const { Title, Text } = Typography

export default function Login() {
  const [loading, setLoading] = useState(false)
  const [sendingSms, setSendingSms] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [activeTab, setActiveTab] = useState('email')
  const [phoneMode, setPhoneMode] = useState<'password' | 'sms'>('password')
  const navigate = useNavigate()
  const storeLogin = useAuthStore((s) => s.login)
  const { message } = App.useApp()
  const [form] = Form.useForm()

  const handleSendSms = async () => {
    try {
      await form.validateFields(['phone'])
    } catch { return }
    const phone = form.getFieldValue('phone')
    setSendingSms(true)
    try {
      await authAPI.sendSms(phone)
      message.success('验证码已发送')
      setCountdown(60)
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) { clearInterval(timer); return 0 }
          return prev - 1
        })
      }, 1000)
    } catch (err: any) {
      message.error(err.response?.data?.detail || '发送失败')
    } finally {
      setSendingSms(false)
    }
  }

  const doLogin = async (fn: () => Promise<any>) => {
    setLoading(true)
    try {
      const res = await fn()
      const { access_token, refresh_token } = res.data
      sessionStorage.setItem('accessToken', access_token)
      sessionStorage.setItem('refreshToken', refresh_token)
      const meRes = await authAPI.getMe()
      storeLogin(meRes.data, access_token, refresh_token)
      message.success('登录成功')
      navigate('/')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '登录失败')
    } finally {
      setLoading(false)
    }
  }

  const onFinish = (values: any) => {
    if (activeTab === 'email') {
      doLogin(() => authAPI.login({ email: values.email, password: values.password }))
    } else if (phoneMode === 'password') {
      doLogin(() => authAPI.loginByPhonePassword({ phone: values.phone, password: values.password }))
    } else {
      doLogin(() => authAPI.loginByPhone({ phone: values.phone, sms_code: values.sms_code }))
    }
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <Card style={{ width: 420 }}>
        <Title level={3} style={{ textAlign: 'center' }}>登录</Title>

        <Tabs activeKey={activeTab} onChange={(key) => { setActiveTab(key); form.resetFields() }} centered
          items={[
            { key: 'email', label: '邮箱登录' },
            { key: 'phone', label: '手机号登录' },
          ]}
        />

        <Form form={form} onFinish={onFinish} size="large">
          {activeTab === 'email' ? (
            <>
              <Form.Item name="email" rules={[{ required: true, message: '请输入邮箱', type: 'email' }]}>
                <Input prefix={<MailOutlined />} placeholder="邮箱" />
              </Form.Item>
              <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
                <Input.Password prefix={<LockOutlined />} placeholder="密码" />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item name="phone" rules={[
                { required: true, message: '请输入手机号' },
                { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确' },
              ]}>
                <Input prefix={<PhoneOutlined />} placeholder="手机号" maxLength={11} />
              </Form.Item>

              {phoneMode === 'password' ? (
                <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
                  <Input.Password prefix={<LockOutlined />} placeholder="密码" />
                </Form.Item>
              ) : (
                <Form.Item name="sms_code" rules={[{ required: true, message: '请输入验证码' }]}>
                  <Input
                    prefix={<MessageOutlined />}
                    placeholder="短信验证码"
                    maxLength={6}
                    suffix={
                      <Button type="link" size="small" loading={sendingSms}
                        disabled={countdown > 0} onClick={handleSendSms}
                        style={{ padding: 0 }}>
                        {countdown > 0 ? `${countdown}s` : '获取验证码'}
                      </Button>
                    }
                  />
                </Form.Item>
              )}

              <div style={{ textAlign: 'right', marginBottom: 16 }}>
                <Button type="link" size="small" onClick={() => {
                  setPhoneMode(phoneMode === 'password' ? 'sms' : 'password')
                  form.resetFields(['password', 'sms_code'])
                }}>
                  {phoneMode === 'password' ? '切换验证码登录' : '切换密码登录'}
                </Button>
              </div>
            </>
          )}

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              登录
            </Button>
          </Form.Item>
          <div style={{ textAlign: 'center' }}>
            还没有账号？<Link to="/register">立即注册</Link>
          </div>
        </Form>
      </Card>
    </div>
  )
}
