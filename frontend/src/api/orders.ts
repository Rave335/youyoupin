import client from './client'

export const ordersAPI = {
  create: (data: { address_id: number; remark?: string }) =>
    client.post('/orders', data),

  list: (params?: { status?: string; page?: number }) =>
    client.get('/orders', { params }),

  getById: (id: number) => client.get(`/orders/${id}`),

  cancel: (id: number) => client.post(`/orders/${id}/cancel`),

  confirm: (id: number) => client.post(`/orders/${id}/confirm`),
}
