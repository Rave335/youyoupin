import { Card, Tag } from 'antd'
import { ShoppingCartOutlined } from '@ant-design/icons'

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
      className="hover-lift"
      style={{
        borderRadius: 14,
        overflow: 'hidden',
        height: '100%',
        border: '1px solid #e8e6f0',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      cover={
        <div style={{ position: 'relative', overflow: 'hidden', height: 220, background: '#f5f4fa' }}>
          <img
            alt={product.name}
            src={product.cover_image || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="#e8e6f0" width="400" height="400"/><text fill="#94a3b8" font-size="48" font-family="sans-serif" x="200" y="220" text-anchor="middle">${product.name.slice(0,2)}</text></svg>`)}`}
            onError={(e) => {
              const el = e.currentTarget as HTMLImageElement
              if (el.src.startsWith('data:')) return
              const initials = product.name.slice(0, 2)
              const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="%23e8e6f0" width="400" height="400"/><text fill="%2394a3b8" font-size="48" font-family="sans-serif" x="200" y="220" text-anchor="middle">${initials}</text></svg>`
              el.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transition: 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLImageElement).style.transform = 'scale(1.08)' }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLImageElement).style.transform = 'scale(1)' }}
          />
          {/* 折扣角标 */}
          {hasDiscount && (
            <div style={{
              position: 'absolute',
              top: 0, left: 0,
              background: 'linear-gradient(135deg, #f04e2c, #f97316)',
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              padding: '5px 12px 5px 10px',
              borderRadius: '0 0 10px 0',
              letterSpacing: '0.02em',
            }}>
              -{discountPct}%
            </div>
          )}
          {/* 销量徽章 */}
          {product.sales_count > 100 && (
            <div style={{
              position: 'absolute',
              top: 10, right: 10,
              background: 'rgba(0,0,0,0.55)',
              color: '#fff',
              fontSize: 11,
              fontWeight: 600,
              padding: '3px 10px',
              borderRadius: 10,
              backdropFilter: 'blur(4px)',
            }}>
              热卖
            </div>
          )}
          {/* 悬停购物车图标 */}
          <div style={{
            position: 'absolute',
            bottom: 10, right: 10,
            width: 36, height: 36,
            borderRadius: '50%',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.12)',
            opacity: 0,
            transform: 'translateY(6px)',
            transition: 'all 0.25s ease',
          }}
            className="cart-icon"
          >
            <ShoppingCartOutlined style={{ fontSize: 16, color: '#4f46e5' }} />
          </div>
        </div>
      }
      bodyStyle={{ padding: '16px 18px' }}
    >
      <Card.Meta
        title={
          <span style={{ fontSize: 15, fontWeight: 620, lineHeight: 1.4, color: '#0f172a' }}>
            {product.name}
          </span>
        }
        description={
          <div>
            <div style={{ marginBottom: 6, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              {hasDiscount ? (
                <>
                  <span style={{ fontSize: 22, color: '#f04e2c', fontWeight: 750 }}>
                    ¥{product.discount_price}
                  </span>
                  <span style={{ fontSize: 14, textDecoration: 'line-through', color: '#c0bdd0' }}>
                    ¥{product.price}
                  </span>
                </>
              ) : (
                <span style={{ fontSize: 22, color: '#0f172a', fontWeight: 750 }}>
                  ¥{product.price}
                </span>
              )}
            </div>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>
              已售 {product.sales_count.toLocaleString()}
            </span>
          </div>
        }
      />
      {/* 小的 CSS hack: 在卡片悬停时显示 cart 图标 */}
      <style>{`
        .hover-lift:hover .cart-icon {
          opacity: 1 !important;
          transform: translateY(0) !important;
        }
      `}</style>
    </Card>
  )
}
