import { Card } from 'antd'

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
  return (
    <Card
      hoverable
      onClick={onClick}
      cover={
        <img
          alt={product.name}
          src={product.cover_image || 'https://picsum.photos/seed/default/400/400'}
          style={{ height: 200, objectFit: 'cover' }}
        />
      }
    >
      <Card.Meta
        title={product.name}
        description={
          <div>
            {product.discount_price ? (
              <span>
                <span style={{ fontSize: 18, color: '#f5222d', fontWeight: 'bold' }}>
                  ¥{product.discount_price}
                </span>
                <span style={{ textDecoration: 'line-through', color: '#999', marginLeft: 8 }}>
                  ¥{product.price}
                </span>
              </span>
            ) : (
              <span style={{ fontSize: 18, color: '#f5222d', fontWeight: 'bold' }}>
                ¥{product.price}
              </span>
            )}
            <div style={{ color: '#999', fontSize: 12, marginTop: 4 }}>
              已售 {product.sales_count}
            </div>
          </div>
        }
      />
    </Card>
  )
}
