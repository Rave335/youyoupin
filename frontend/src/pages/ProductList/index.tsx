import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Row, Col, Select, Input, Pagination, Spin, Empty, Space } from 'antd'
import { productsAPI } from '@/api/products'
import ProductCard from '@/components/ProductCard'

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
      setProducts(res.data.items)
      setTotal(res.data.total)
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
    <div>
      <Space style={{ marginBottom: 24 }} wrap>
        <Input.Search
          placeholder="搜索商品..."
          allowClear
          defaultValue={keyword}
          onSearch={(val) => updateParams('keyword', val)}
          style={{ width: 260 }}
        />
        <Select
          value={sort}
          onChange={(val) => updateParams('sort', val)}
          options={sortOptions}
          style={{ width: 160 }}
        />
      </Space>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>
      ) : products.length === 0 ? (
        <Empty description="暂无商品" />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {products.map((p: any) => (
              <Col key={p.id} xs={24} sm={12} md={8} lg={6}>
                <ProductCard product={p} onClick={() => navigate(`/products/${p.id}`)} />
              </Col>
            ))}
          </Row>
          <div style={{ textAlign: 'center', marginTop: 32 }}>
            <Pagination
              current={page}
              total={total}
              pageSize={12}
              onChange={(p) => updateParams('page', String(p))}
              showTotal={(t) => `共 ${t} 件商品`}
            />
          </div>
        </>
      )}
    </div>
  )
}
