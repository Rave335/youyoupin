import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Row, Col, Select, Input, Pagination, Spin, Empty, Space, Typography } from 'antd'
import { productsAPI } from '@/api/products'
import ProductCard from '@/components/ProductCard'

const { Title } = Typography

const sortOptions = [
  { value: 'default', label: '默认排序' },
  { value: 'price_asc', label: '价格从低到高' },
  { value: 'price_desc', label: '价格从高到低' },
  { value: 'sales', label: '销量优先' },
]

export default function ProductList() {
  const [products, setProducts] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const page = Number(searchParams.get('page')) || 1
  const sort = searchParams.get('sort') || 'default'
  const keyword = searchParams.get('keyword') || ''
  const categoryId = searchParams.get('category_id') || ''

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const params: any = { page, page_size: 12 }
      if (sort !== 'default') params.sort = sort
      if (keyword) params.keyword = keyword
      if (categoryId) params.category_id = Number(categoryId)
      const res = await productsAPI.list(params)
      setProducts(res.data.items || [])
      setTotal(res.data.total || 0)
    } finally {
      setLoading(false)
    }
  }, [page, sort, keyword, categoryId])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const updateParams = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams)
    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    if (key !== 'page') params.set('page', '1')
    setSearchParams(params)
  }

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <Title level={3} style={{ fontWeight: 700, marginBottom: 24 }}>全部商品</Title>

      {/* Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 28,
        padding: '16px 20px',
        background: '#fff',
        borderRadius: 12,
        border: '1px solid #eef0f4',
      }}>
        <Input.Search
          placeholder="搜索商品..."
          allowClear
          defaultValue={keyword}
          onSearch={(val) => updateParams('keyword', val)}
          style={{ width: 280 }}
          size="large"
        />
        <Select
          value={sort}
          onChange={(val) => updateParams('sort', val)}
          options={sortOptions}
          style={{ width: 170 }}
          size="large"
        />
      </div>

      {/* Results */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 100 }}><Spin size="large" /></div>
      ) : products.length === 0 ? (
        <Empty description="暂无商品" style={{ padding: 80 }} />
      ) : (
        <>
          <Row gutter={[20, 20]}>
            {products.map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
          <div style={{ textAlign: 'center', marginTop: 36 }}>
            <Pagination
              current={page}
              total={total}
              pageSize={12}
              onChange={(p) => updateParams('page', String(p))}
              showTotal={(t) => `共 ${t} 件商品`}
              size="default"
            />
          </div>
        </>
      )}
    </div>
  )
}
