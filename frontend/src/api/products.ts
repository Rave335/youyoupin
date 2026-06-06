import client from './client'

export const productsAPI = {
  list: (params?: { category_id?: number; keyword?: string; sort?: string; page?: number; page_size?: number }) =>
    client.get('/products', { params }),

  getById: (id: number) => client.get(`/products/${id}`),

  getHot: () => client.get('/products/hot'),

  getHotSearch: (limit?: number) => client.get('/products/hot-search', { params: { limit } }),

  getReviews: (id: number) => client.get(`/products/${id}/reviews`),
}
