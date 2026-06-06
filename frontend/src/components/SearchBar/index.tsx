import { useState, useEffect, useCallback } from 'react'
import { AutoComplete, Input, Typography, Space, Spin } from 'antd'
import { useNavigate } from 'react-router-dom'
import { SearchOutlined, FireOutlined } from '@ant-design/icons'
import { productsAPI } from '@/api/products'

const { Text } = Typography

interface HotProduct {
  id: number
  name: string
  price: number
  discount_price: number | null
  cover_image: string
  slug: string
}

export default function SearchBar() {
  const [hotProducts, setHotProducts] = useState<HotProduct[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    loadHotProducts()
  }, [])

  const loadHotProducts = async () => {
    setLoading(true)
    try {
      const res = await productsAPI.getHotSearch(8)
      setHotProducts(res.data || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = useCallback((value: string) => {
    if (value.trim()) {
      setOpen(false)
      navigate(`/products?keyword=${encodeURIComponent(value.trim())}`)
    }
  }, [navigate])

  const handleSelect = useCallback((productId: string) => {
    setOpen(false)
    navigate(`/products/${productId}`)
  }, [navigate])

  const filtered = inputValue
    ? hotProducts.filter((p) => p.name.toLowerCase().includes(inputValue.toLowerCase()))
    : hotProducts

  const options = loading
    ? [{ value: '__loading__', label: <div style={{ textAlign: 'center', padding: '16px 0' }}><Spin size="small" /></div>, disabled: true }]
    : filtered.length === 0 && inputValue
      ? [{ value: '__empty__', label: <div style={{ textAlign: 'center', padding: '12px 0', color: '#94a3b8' }}>未找到相关商品，按回车搜索全部</div>, disabled: true }]
      : [
          {
            value: '__label__',
            label: (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0 8px', color: '#94a3b8', fontSize: 12, borderBottom: '1px solid #e8e6f0', marginBottom: 4 }}>
                <FireOutlined style={{ color: '#ff4d4f' }} /> 热卖排行
              </div>
            ),
            disabled: true,
          },
          ...filtered.map((p) => ({
            value: String(p.id),
            label: (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 0' }}>
                <img
                  src={p.cover_image}
                  alt={p.name}
                  style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                  onError={(e) => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect fill="%23f0f0f0" width="40" height="40"/><text x="50%" y="55%" text-anchor="middle" fill="%23ccc" font-size="12">无图</text></svg>' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Text ellipsis style={{ fontSize: 14, lineHeight: '20px' }}>{p.name}</Text>
                </div>
                <Space size={4}>
                  {p.discount_price ? (
                    <>
                      <Text style={{ fontSize: 14, fontWeight: 600, color: '#ff4d4f' }}>¥{p.discount_price}</Text>
                      <Text delete style={{ fontSize: 12, color: '#8c93a0' }}>¥{p.price}</Text>
                    </>
                  ) : (
                    <Text style={{ fontSize: 14, fontWeight: 600, color: '#4f46e5' }}>¥{p.price}</Text>
                  )}
                </Space>
              </div>
            ),
          })),
          ...(inputValue ? [{
            value: '__search__',
            label: (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 0 4px', color: '#4f46e5', fontSize: 13, borderTop: '1px solid #e8e6f0', marginTop: 4 }}>
                <SearchOutlined /> 搜索 "{inputValue}"
              </div>
            ),
          }] : [{}]),
        ]

  return (
    <AutoComplete
      open={open}
      onDropdownVisibleChange={setOpen}
      options={options}
      onSelect={handleSelect}
      onSearch={setInputValue}
      value={inputValue}
      style={{ width: 360 }}
      listHeight={420}
      dropdownMatchSelectWidth={400}
      notFoundContent={null}
      popupClassName="search-dropdown"
    >
      <Input.Search
        placeholder="搜索商品..."
        allowClear
        size="large"
        prefix={<SearchOutlined style={{ color: '#8c93a0' }} />}
        enterButton
        onSearch={handleSearch}
        onFocus={() => setOpen(true)}
        style={{ borderRadius: 10 }}
      />
    </AutoComplete>
  )
}
