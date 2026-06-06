import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Result, Button, Spin } from 'antd'
import { paymentsAPI } from '@/api/payments'

export default function PaymentReturn() {
  const [status, setStatus] = useState<'loading' | 'paid' | 'pending' | 'failed'>('loading')
  const navigate = useNavigate()

  useEffect(() => {
    const queryString = window.location.search.replace('?', '')
    if (!queryString) {
      setStatus('failed')
      return
    }

    paymentsAPI.verifyAlipayReturn(queryString)
      .then((res) => {
        if (res.data.status === 'paid') {
          setStatus('paid')
        } else {
          setStatus('pending')
        }
      })
      .catch(() => setStatus('failed'))
  }, [])

  if (status === 'loading') {
    return (
      <div style={{ maxWidth: 600, margin: '80px auto', textAlign: 'center' }}>
        <Spin size="large" />
        <div style={{ marginTop: 24 }}>正在验证支付结果...</div>
      </div>
    )
  }

  if (status === 'paid') {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status="success"
          title="支付成功"
          subTitle="您的订单已支付成功"
          extra={[
            <Button type="primary" key="orders" onClick={() => navigate('/orders')}>
              查看我的订单
            </Button>,
            <Button key="home" onClick={() => navigate('/')}>
              返回首页
            </Button>,
          ]}
        />
      </div>
    )
  }

  if (status === 'pending') {
    return (
      <div style={{ maxWidth: 600, margin: '60px auto' }}>
        <Result
          status="info"
          title="支付处理中"
          subTitle="支付正在处理，请稍后查看订单状态"
          extra={
            <Button type="primary" onClick={() => navigate('/orders')}>
              查看订单
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 600, margin: '60px auto' }}>
      <Result
        status="error"
        title="验证失败"
        subTitle="无法验证支付结果，请联系客服"
        extra={[
          <Button type="primary" key="orders" onClick={() => navigate('/orders')}>
            查看订单
          </Button>,
          <Button key="home" onClick={() => navigate('/')}>
            返回首页
          </Button>,
        ]}
      />
    </div>
  )
}
