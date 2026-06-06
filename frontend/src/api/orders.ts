import client from './client'

export const ordersAPI = {
  create: (data: { address_snapshot: Record<string, string>; remark?: string }) =>
    client.post('/orders', data),

  list: (params?: { status?: string; page?: number }) =>
    client.get('/orders', { params }),

  getById: (id: number) => client.get(`/orders/${id}`),

  cancel: (id: number) => client.post(`/orders/${id}/cancel`),

  confirm: (id: number) => client.post(`/orders/${id}/confirm`),

  // 售后
  createAfterSale: (data: { order_id: number; type: string; reason: string; description?: string }) =>
    client.post('/after-sales', data),

  listAfterSales: (params?: { page?: number }) =>
    client.get('/after-sales', { params }),

  getAfterSale: (id: number) => client.get(`/after-sales/${id}`),

  cancelAfterSale: (id: number) => client.post(`/after-sales/${id}/cancel`),
}
