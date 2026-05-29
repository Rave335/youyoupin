import client from './client'

export const productsAPI = {
  list: (params?: { category_id?: number; keyword?: string; sort?: string; page?: number; page_size?: number }) =>
    client.get('/products', { params }),

  getById: (id: number) => client.get(`/products/${id}`),

  getHot: () => client.get('/products/hot'),

  getReviews: (id: number) => client.get(`/products/${id}/reviews`),
}
