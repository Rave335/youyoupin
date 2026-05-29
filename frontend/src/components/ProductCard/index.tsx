import { Card, Tag } from 'antd'

interface ProductCardProps {
  product: {
    id: number
    name: string
    cover_image: string | null
    price: number
    discount_price: number | null
    sales_count: number
  }
  onClick?: () => void
}

export default function ProductCard({ product, onClick }: ProductCardProps) {
  const hasDiscount = product.discount_price && product.discount_price < product.price
  const discountPct = hasDiscount
    ? Math.round((1 - product.discount_price! / product.price) * 100)
    : 0

  return (
    <Card
      hoverable
      onClick={onClick}
      style={{ borderRadius: 12, overflow: 'hidden', height: '100%', border: '1px solid #eef0f4' }}
      cover={
        <div style={{ position: 'relative', overflow: 'hidden', height: 220 }}>
          <img
            alt={product.name}
            src={product.cover_image || 'https://picsum.photos/seed/default/400/400'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLImageElement).style.transform = 'scale(1.06)' }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLImageElement).style.transform = 'scale(1)' }}
          />
          {hasDiscount && (
            <Tag
              color="#e85d3a"
              style={{
                position: 'absolute',
                top: 10,
                left: 10,
                borderRadius: 4,
                fontWeight: 600,
                fontSize: 13,
                border: 'none',
              }}
            >
              -{discountPct}%
            </Tag>
          )}
        </div>
      }
      bodyStyle={{ padding: '16px 18px' }}
    >
      <Card.Meta
        title={
          <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.4, color: '#1e1e24' }}>
            {product.name}
          </span>
        }
        description={
          <div>
            <div style={{ marginBottom: 6, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              {hasDiscount ? (
                <>
                  <span style={{ fontSize: 20, color: '#e85d3a', fontWeight: 700 }}>
                    ¥{product.discount_price}
                  </span>
                  <span style={{ fontSize: 14, textDecoration: 'line-through', color: '#b0b7c3' }}>
                    ¥{product.price}
                  </span>
                </>
              ) : (
                <span style={{ fontSize: 20, color: '#1e1e24', fontWeight: 700 }}>
                  ¥{product.price}
                </span>
              )}
            </div>
            <span style={{ fontSize: 12, color: '#b0b7c3' }}>
              已售 {product.sales_count.toLocaleString()}
            </span>
          </div>
        }
      />
    </Card>
  )
}
