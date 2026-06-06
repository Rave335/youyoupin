import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Spin, Result, Button } from 'antd'
import { ShopOutlined } from '@ant-design/icons'
import { useAuthStore } from '@/stores/useAuthStore'
import { authAPI } from '@/api/auth'
import AdminLogin from '@/pages/Admin/Login'

export default function AdminGuard() {
  const { user, isAuthenticated, login, logout } = useAuthStore()
  const [checking, setChecking] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    const token = sessionStorage.getItem('accessToken')
    if (!token) {
      setChecking(false)
      return
    }
    // 有 token 但 user 未加载（页面刷新），从服务端恢复
    if (!user) {
      authAPI.getMe()
        .then((res) => {
          const u = res.data
          if (u.role !== 'admin' && u.role !== 'customer_service') {
            logout()
            setChecking(false)
            return
          }
          const refreshToken = sessionStorage.getItem('refreshToken') || ''
          login(u, token, refreshToken)
        })
        .catch(() => {
          logout()
        })
        .finally(() => setChecking(false))
    } else if (user.role !== 'admin' && user.role !== 'customer_service') {
      setChecking(false)
    } else {
      setChecking(false)
    }
  }, [])

  if (checking) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f172a',
      }}>
        <Spin size="large" />
      </div>
    )
  }

  // 未登录 → 显示管理后台登录页
  if (!isAuthenticated || !user) {
    return <AdminLogin />
  }

  // 已登录但无权限
  if (user.role !== 'admin' && user.role !== 'customer_service') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f5f5f5',
      }}>
        <Result
          status="403"
          title="无访问权限"
          subTitle="您的账号没有后台管理权限，请使用管理员账号登录"
          extra={[
            <Button key="shop" icon={<ShopOutlined />} onClick={() => navigate('/')}>
              返回商城
            </Button>,
            <Button key="relogin" type="primary" onClick={() => { logout(); navigate('/admin') }}>
              切换账号
            </Button>,
          ]}
        />
      </div>
    )
  }

  // 管理员 → 渲染子路由
  return <Outlet />
}
