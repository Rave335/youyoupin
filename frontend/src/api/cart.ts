import client from './client'

export const cartAPI = {
  getCart: () => client.get('/cart'),

  addItem: (data: { product_id: number; quantity: number }) =>
    client.post('/cart/items', data),

  updateItem: (itemId: number, data: { quantity: number }) =>
    client.put(`/cart/items/${itemId}`, data),

  removeItem: (itemId: number) => client.delete(`/cart/items/${itemId}`),

  clearCart: () => client.delete('/cart'),
}
