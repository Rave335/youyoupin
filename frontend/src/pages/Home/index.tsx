import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Row, Col, Card, Typography, Spin } from 'antd'
import { FireOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'
import ProductCard from '@/components/ProductCard'

const { Title } = Typography

export default function Home() {
  const [hotProducts, setHotProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    productsAPI.getHot().then((res) => {
      setHotProducts(res.data)
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 12, padding: '48px 32px', marginBottom: 32,
        color: '#fff', textAlign: 'center',
      }}>
        <Title level={1} style={{ color: '#fff', marginBottom: 8 }}>品质生活，从这里开始</Title>
        <p style={{ fontSize: 18, opacity: 0.9 }}>全场正品保障 · 7天无理由退换 · AI客服随时为您服务</p>
      </div>

      <div style={{ marginBottom: 24 }}>
        <Title level={3}><FireOutlined style={{ color: '#f5222d' }} /> 热销爆款</Title>
      </div>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
      ) : (
        <Row gutter={[16, 16]}>
          {hotProducts.map((p: any) => (
            <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
              <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
            </Col>
          ))}
        </Row>
      )}
    </div>
  )
}
