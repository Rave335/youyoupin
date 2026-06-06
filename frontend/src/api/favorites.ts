import client from './client'

export const favoritesAPI = {
  add: (productId: number) => client.post('/favorites', { product_id: productId }),
  remove: (productId: number) => client.delete(`/favorites/${productId}`),
  list: (params?: { page?: number; page_size?: number }) => client.get('/favorites', { params }),
  check: (productId: number) => client.get(`/favorites/check/${productId}`),
}
