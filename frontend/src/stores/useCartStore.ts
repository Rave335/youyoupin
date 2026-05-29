import { create } from 'zustand'
import { cartAPI } from '@/api/cart'

interface CartItem {
  id: number
  product_id: number
  product_name: string
  cover_image: string | null
  price: number
  discount_price: number | null
  quantity: number
  stock: number
}

interface CartState {
  items: CartItem[]
  totalCount: number
  totalAmount: number
  loading: boolean
  fetchCart: () => Promise<void>
  addItem: (productId: number, quantity: number) => Promise<void>
  updateQuantity: (itemId: number, quantity: number) => Promise<void>
  removeItem: (itemId: number) => Promise<void>
  clearCart: () => Promise<void>
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  totalCount: 0,
  totalAmount: 0,
  loading: false,

  fetchCart: async () => {
    set({ loading: true })
    try {
      const res = await cartAPI.getCart()
      set({
        items: res.data.items,
        totalCount: res.data.total_count,
        totalAmount: res.data.total_amount,
      })
    } finally {
      set({ loading: false })
    }
  },

  addItem: async (productId, quantity) => {
    await cartAPI.addItem({ product_id: productId, quantity })
    await get().fetchCart()
  },

  updateQuantity: async (itemId, quantity) => {
    await cartAPI.updateItem(itemId, { quantity })
    await get().fetchCart()
  },

  removeItem: async (itemId) => {
    await cartAPI.removeItem(itemId)
    await get().fetchCart()
  },

  clearCart: async () => {
    await cartAPI.clearCart()
    set({ items: [], totalCount: 0, totalAmount: 0 })
  },
}))
