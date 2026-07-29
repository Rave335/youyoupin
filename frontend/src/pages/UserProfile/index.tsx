import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Card,
  Avatar,
  Tabs,
  Form,
  Input,
  Button,
  Typography,
  Space,
  List,
  Tag,
  Popconfirm,
  Empty,
  message,
  Modal,
  Switch,
} from 'antd'
import { useNavigate } from 'react-router-dom'
import {
  UserOutlined,
  EnvironmentOutlined,
  LockOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  MailOutlined,
  PhoneOutlined,
  LogoutOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '@/stores/useAuthStore'
import { authAPI } from '@/api/auth'
import { addressesAPI, Address } from '@/api/addresses'

const { Title, Text } = Typography

export default function UserProfile() {
  const { user, login, logout } = useAuthStore()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') === 'addresses' ? 'addresses' : 'profile'
  )
  const [profileForm] = Form.useForm()
  const [passwordForm] = Form.useForm()
  const [addressForm] = Form.useForm()
  const [addresses, setAddresses] = useState<Address[]>([])
  const [loadingAddresses, setLoadingAddresses] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [addressModalOpen, setAddressModalOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState<Address | null>(null)
  const [savingAddress, setSavingAddress] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    profileForm.setFieldsValue({
      username: user?.username || '',
      email: user?.email || '',
      phone: user?.phone || '',
    })
    setAvatarPreview(user?.avatar_url || null)
    setAvatarFile(null)
    loadAddresses()
  }, [user])

  useEffect(() => {
    if (activeTab === 'addresses') loadAddresses()
  }, [activeTab])

  const loadAddresses = async () => {
    setLoadingAddresses(true)
    try {
      const res = await addressesAPI.list()
      setAddresses(res.data || [])
    } catch {
      // ignore
    } finally {
      setLoadingAddresses(false)
    }
  }

  const handleSaveProfile = async (values: { username: string; phone: string }) => {
    setSavingProfile(true)
    try {
      const res = await authAPI.updateMe(values)
      if (user) {
        login({ ...user, username: res.data.username, phone: res.data.phone }, sessionStorage.getItem('accessToken')!, sessionStorage.getItem('refreshToken')!)
      }
      message.success('个人信息已更新')
    } catch {
      message.error('更新失败')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (values: { current_password: string; new_password: string }) => {
    setSavingPassword(true)
    try {
      await authAPI.changePassword(values)
      message.success('密码已修改')
      passwordForm.resetFields()
    } catch (err: any) {
      message.error(err.response?.data?.detail || '密码修改失败')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleAvatarSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      message.error('头像仅支持 JPEG、PNG 或 WebP 图片')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      message.error('头像图片不能超过 2MB')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setAvatarPreview(reader.result as string)
    reader.readAsDataURL(file)
    setAvatarFile(file)
  }

  const handleSaveAvatar = async () => {
    if (!avatarFile) {
      message.info('请先选择头像图片')
      return
    }

    setSavingAvatar(true)
    try {
      const res = await authAPI.uploadAvatar(avatarFile)
      if (user) {
        login({ ...user, ...res.data }, sessionStorage.getItem('accessToken')!, sessionStorage.getItem('refreshToken')!)
      }
      setAvatarFile(null)
      setAvatarPreview(res.data.avatar_url || null)
      message.success('头像已保存')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '头像上传失败')
    } finally {
      setSavingAvatar(false)
    }
  }

  const handleDeleteAvatar = async () => {
    if (avatarFile) {
      setAvatarFile(null)
      setAvatarPreview(user?.avatar_url || null)
      return
    }
    if (!user?.avatar_url) {
      message.info('当前没有头像可删除')
      return
    }

    setSavingAvatar(true)
    try {
      const res = await authAPI.deleteAvatar()
      login({ ...user, ...res.data }, sessionStorage.getItem('accessToken')!, sessionStorage.getItem('refreshToken')!)
      setAvatarPreview(null)
      message.success('头像已删除')
    } catch (err: any) {
      message.error(err.response?.data?.detail || '头像删除失败')
    } finally {
      setSavingAvatar(false)
    }
  }

  const openAddAddress = () => {
    setEditingAddress(null)
    addressForm.resetFields()
    addressForm.setFieldsValue({ is_default: false })
    setAddressModalOpen(true)
  }

  const openEditAddress = (addr: Address) => {
    setEditingAddress(addr)
    addressForm.setFieldsValue(addr)
    setAddressModalOpen(true)
  }

  const handleSaveAddress = async () => {
    try {
      const values = await addressForm.validateFields()
      setSavingAddress(true)
      if (editingAddress) {
        await addressesAPI.update(editingAddress.id, values)
        message.success('地址已更新')
      } else {
        await addressesAPI.create(values)
        message.success('地址已添加')
      }
      setAddressModalOpen(false)
      loadAddresses()
    } catch {
      // validation error or API error
    } finally {
      setSavingAddress(false)
    }
  }

  const handleSwitchAccount = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleDeleteAddress = async (id: number) => {
    try {
      await addressesAPI.delete(id)
      message.success('地址已删除')
      loadAddresses()
    } catch {
      message.error('删除失败')
    }
  }

  // Authenticated wrapper
  if (!user) {
    return (
      <div style={{ maxWidth: 400, margin: '80px auto', textAlign: 'center' }}>
        <Empty description="请先登录" />
      </div>
    )
  }

  const profileContent = (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0, color: '#172033' }}>资料与头像</Title>
        <Text style={{ color: '#7b8496', fontSize: 15 }}>
          维护公开展示信息，并保持头像与昵称风格一致。
        </Text>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: 24,
      }}>
        <div style={{
          border: '1px solid #eceef4',
          borderRadius: 20,
          padding: 28,
          background: '#fbfcfe',
        }}>
          <Avatar
            size={96}
            src={avatarPreview || undefined}
            icon={<UserOutlined />}
            style={{
              background: 'linear-gradient(135deg, #4f46e5, #818cf8)',
              fontSize: 34,
              boxShadow: '0 10px 24px rgba(79, 70, 229, 0.22)',
            }}
          />
          <Title level={4} style={{ margin: '20px 0 6px', color: '#172033' }}>资料头像</Title>
          <Text style={{ color: '#7b8496', display: 'block', maxWidth: 360, lineHeight: 1.7 }}>
            支持 JPEG、PNG、WebP 格式，图片大小不超过 2MB。选择后请点击保存头像。
          </Text>

          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={handleAvatarSelect}
          />
          <Space size={12} wrap style={{ marginTop: 20 }}>
            <Button onClick={() => avatarInputRef.current?.click()}>上传图片</Button>
            <Button
              type="primary"
              loading={savingAvatar}
              disabled={!avatarFile}
              onClick={handleSaveAvatar}
            >
              保存头像
            </Button>
            <Button disabled={savingAvatar || (!avatarPreview && !avatarFile)} onClick={handleDeleteAvatar}>
              删除
            </Button>
          </Space>
        </div>

        <div style={{
          border: '1px solid #eceef4',
          borderRadius: 20,
          padding: 28,
          background: '#fbfcfe',
        }}>
          <Title level={4} style={{ margin: '2px 0 20px', color: '#172033' }}>编辑个人资料</Title>
          <Form form={profileForm} layout="vertical" onFinish={handleSaveProfile}>
            <Form.Item label="用户名" name="username" rules={[
              { required: true, message: '请输入用户名' },
              { min: 3, max: 50, message: '用户名需为 3-50 个字符' },
            ]}>
              <Input size="large" prefix={<UserOutlined />} placeholder="输入用户名" />
            </Form.Item>
            <Form.Item label="邮箱" name="email">
              <Input size="large" disabled prefix={<MailOutlined />} />
            </Form.Item>
            <Form.Item label="手机号（可选）" name="phone">
              <Input size="large" prefix={<PhoneOutlined />} placeholder="请输入手机号" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 28 }}>
              <Button type="primary" htmlType="submit" loading={savingProfile} size="large">
                更新资料
              </Button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  )

  const tabItems = [
    {
      key: 'profile',
      label: (
        <span><UserOutlined /> 个人信息</span>
      ),
      children: (
        <div style={{ maxWidth: 480 }}>
          <Form form={profileForm} layout="vertical" onFinish={handleSaveProfile}>
            <Form.Item label="邮箱" name="email">
              <Input disabled prefix={<MailOutlined />} />
            </Form.Item>
            <Form.Item
              label="用户名"
              name="username"
              rules={[{ required: true, min: 3, max: 50, message: '用户名需 3-50 个字符' }]}
            >
              <Input prefix={<UserOutlined />} />
            </Form.Item>
            <Form.Item label="手机号" name="phone">
              <Input prefix={<PhoneOutlined />} placeholder="请输入手机号" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={savingProfile}>
                保存修改
              </Button>
            </Form.Item>
          </Form>
        </div>
      ),
    },
    {
      key: 'addresses',
      label: (
        <span><EnvironmentOutlined /> 地址管理</span>
      ),
      children: (
        <div style={{ maxWidth: 640 }}>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: '#5c6370' }}>共 {addresses.length} 个收货地址</Text>
            <Button type="primary" icon={<PlusOutlined />} onClick={openAddAddress}>
              添加地址
            </Button>
          </div>
          <List
            loading={loadingAddresses}
            dataSource={addresses}
            locale={{ emptyText: <Empty description="暂无收货地址" /> }}
            renderItem={(addr) => (
              <List.Item
                actions={[
                  <Button type="link" icon={<EditOutlined />} onClick={() => openEditAddress(addr)}>
                    编辑
                  </Button>,
                  <Popconfirm
                    title="确认删除该地址？"
                    onConfirm={() => handleDeleteAddress(addr.id)}
                    okText="确认"
                    cancelText="取消"
                  >
                    <Button type="link" danger icon={<DeleteOutlined />}>
                      删除
                    </Button>
                  </Popconfirm>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <span style={{ fontWeight: 600 }}>{addr.receiver_name}</span>
                      <span style={{ color: '#5c6370' }}>{addr.phone}</span>
                      {addr.is_default && <Tag color="blue">默认</Tag>}
                    </Space>
                  }
                  description={
                    <Text style={{ color: '#8c93a0' }}>
                      {addr.province} {addr.city} {addr.district} {addr.detail}
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        </div>
      ),
    },
    {
      key: 'password',
      label: (
        <span><LockOutlined /> 修改密码</span>
      ),
      children: (
        <div style={{ maxWidth: 400 }}>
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
              rules={[
                { required: true, min: 6, message: '新密码至少 6 个字符' },
              ]}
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
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={savingPassword}>
                修改密码
              </Button>
            </Form.Item>
          </Form>
        </div>
      ),
    },
  ]

  return (
    <div style={{ maxWidth: 900, margin: '24px auto', padding: '0 16px' }}>
      {/* Profile header */}
      <Card
        style={{ borderRadius: 12, marginBottom: 24, border: 'none' }}
        bodyStyle={{ padding: '24px 32px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Avatar
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #4f46e5, #818cf8)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              src={user.avatar_url || undefined}
              icon={<UserOutlined style={{ fontSize: 28, color: '#fff' }} />}
            />
            <div>
              <Title level={4} style={{ margin: 0 }}>{user.username}</Title>
              <Space size={16} style={{ marginTop: 4 }}>
                <Text style={{ color: '#5c6370' }}>
                  <MailOutlined style={{ marginRight: 4 }} />
                  {user.email}
                </Text>
                {user.phone && (
                  <Text style={{ color: '#5c6370' }}>
                    <PhoneOutlined style={{ marginRight: 4 }} />
                    {user.phone}
                  </Text>
                )}
                <Tag color={user.role === 'admin' ? 'red' : user.role === 'customer_service' ? 'blue' : 'default'}>{user.role === 'admin' ? '管理员' : user.role === 'customer_service' ? '客服' : '顾客'}</Tag>
              </Space>
            </div>
          </div>
          <Popconfirm
            title="确认退出当前账号？"
            onConfirm={handleSwitchAccount}
            okText="确认"
            cancelText="取消"
          >
            <Button icon={<SwapOutlined />} style={{ borderRadius: 8 }}>
              切换账号
            </Button>
          </Popconfirm>
        </div>
      </Card>

      {/* Tabs */}
      <Card style={{ borderRadius: 12, border: 'none' }} bodyStyle={{ padding: '24px 32px' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems
            .filter((item) => item.key !== 'password')
            .map((item) => item.key === 'profile' ? { ...item, children: profileContent } : item)}
        />
      </Card>

      {/* Address Modal */}
      <Modal
        title={editingAddress ? '编辑地址' : '添加地址'}
        open={addressModalOpen}
        onOk={handleSaveAddress}
        onCancel={() => setAddressModalOpen(false)}
        confirmLoading={savingAddress}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={addressForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            label="收货人"
            name="receiver_name"
            rules={[{ required: true, message: '请输入收货人姓名' }]}
          >
            <Input placeholder="请输入收货人姓名" />
          </Form.Item>
          <Form.Item
            label="手机号"
            name="phone"
            rules={[{ required: true, message: '请输入手机号' }]}
          >
            <Input placeholder="请输入手机号" />
          </Form.Item>
          <Space style={{ width: '100%' }} size={12}>
            <Form.Item
              label="省份"
              name="province"
              rules={[{ required: true, message: '请输入省份' }]}
            >
              <Input placeholder="省份" />
            </Form.Item>
            <Form.Item
              label="城市"
              name="city"
              rules={[{ required: true, message: '请输入城市' }]}
            >
              <Input placeholder="城市" />
            </Form.Item>
            <Form.Item
              label="区/县"
              name="district"
              rules={[{ required: true, message: '请输入区/县' }]}
            >
              <Input placeholder="区/县" />
            </Form.Item>
          </Space>
          <Form.Item
            label="详细地址"
            name="detail"
            rules={[{ required: true, message: '请输入详细地址' }]}
          >
            <Input.TextArea placeholder="街道、门牌号等" rows={2} />
          </Form.Item>
          <Form.Item label="设为默认地址" name="is_default" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
