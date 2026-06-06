import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Form, Input, Button, Card, Typography, App, Tabs } from 'antd'
import { UserOutlined, MailOutlined, LockOutlined, PhoneOutlined, MessageOutlined } from '@ant-design/icons'
import { authAPI } from '@/api/auth'

const { Title } = Typography

export default function Register() {
  const [loading, setLoading] = useState(false)
  const [sendingSms, setSendingSms] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [activeTab, setActiveTab] = useState('phone')
  const navigate = useNavigate()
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

  const handlePhoneRegister = async (values: { username: string; phone: string; sms_code: string; password: string }) => {
    setLoading(true)
    try {
      await authAPI.register({
        ...values,
        email: `${values.phone}@phone.user`,
      })
      message.success('注册成功，请登录')
      navigate('/login')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '注册失败')
    } finally {
      setLoading(false)
    }
  }

  const handleEmailRegister = async (values: { username: string; email: string; password: string }) => {
    setLoading(true)
    try {
      await authAPI.registerByEmail(values)
      message.success('注册成功，请登录')
      navigate('/login')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '注册失败')
    } finally {
      setLoading(false)
    }
  }

  const onFinish = (values: any) => {
    if (activeTab === 'phone') {
      handlePhoneRegister(values)
    } else {
      handleEmailRegister(values)
    }
  }

  // 切换Tab时重置表单
  const handleTabChange = (key: string) => {
    setActiveTab(key)
    form.resetFields()
  }

  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}>
      <Card style={{ width: 420 }}>
        <Title level={3} style={{ textAlign: 'center' }}>注册</Title>

        <Tabs activeKey={activeTab} onChange={handleTabChange} centered
          items={[
            { key: 'phone', label: '手机号注册' },
            { key: 'email', label: '邮箱注册' },
          ]}
        />

        <Form form={form} onFinish={onFinish} size="large">
          <Form.Item name="username" rules={[{ required: true, message: '请输入用户名', min: 3 }]}>
            <Input prefix={<UserOutlined />} placeholder="用户名" />
          </Form.Item>

          {activeTab === 'phone' ? (
            <>
              <Form.Item name="phone" rules={[
                { required: true, message: '请输入手机号' },
                { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确' },
              ]}>
                <Input prefix={<PhoneOutlined />} placeholder="手机号" maxLength={11} />
              </Form.Item>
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
            </>
          ) : (
            <Form.Item name="email" rules={[
              { required: true, message: '请输入邮箱', type: 'email' },
            ]}>
              <Input prefix={<MailOutlined />} placeholder="邮箱" />
            </Form.Item>
          )}

          <Form.Item name="password" rules={[{ required: true, message: '请输入密码', min: 6 }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="密码" />
          </Form.Item>
          <Form.Item
            name="confirm"
            dependencies={['password']}
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="确认密码" />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              注册
            </Button>
          </Form.Item>
          <div style={{ textAlign: 'center' }}>
            已有账号？<Link to="/login">立即登录</Link>
          </div>
        </Form>
      </Card>
    </div>
  )
}
