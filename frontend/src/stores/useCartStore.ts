import { create } from 'zustand'

interface CartItem {
  id: number
  productId: number
  productName: string
  coverImage: string
  price: number
  quantity: number
}

interface CartState {
  items: CartItem[]
  totalCount: number
  setItems: (items: CartItem[]) => void
  addItem: (item: CartItem) => void
  removeItem: (id: number) => void
  updateQuantity: (id: number, quantity: number) => void
  clearCart: () => void
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  totalCount: 0,
  setItems: (items) => set({ items, totalCount: items.reduce((s, i) => s + i.quantity, 0) }),
  addItem: (item) => {
    const items = [...get().items, item]
    set({ items, totalCount: items.reduce((s, i) => s + i.quantity, 0) })
  },
  removeItem: (id) => {
    const items = get().items.filter((i) => i.id !== id)
    set({ items, totalCount: items.reduce((s, i) => s + i.quantity, 0) })
  },
  updateQuantity: (id, quantity) => {
    const items = get().items.map((i) => (i.id === id ? { ...i, quantity } : i))
    set({ items, totalCount: items.reduce((s, i) => s + i.quantity, 0) })
  },
  clearCart: () => set({ items: [], totalCount: 0 }),
}))
