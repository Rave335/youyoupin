import client from './client'

export const adminAPI = {
  // ── Products ──
  listProducts: (params?: { page?: number; page_size?: number; keyword?: string; status?: string }) =>
    client.get('/admin/products', { params }),

  createProduct: (data: any) => client.post('/admin/products', data),

  updateProduct: (id: number, data: any) => client.put(`/admin/products/${id}`, data),

  deleteProduct: (id: number) => client.delete(`/admin/products/${id}`),

  // ── Categories ──
  listCategories: () => client.get('/admin/categories'),

  createCategory: (data: any) => client.post('/admin/categories', data),

  updateCategory: (id: number, data: any) => client.put(`/admin/categories/${id}`, data),

  deleteCategory: (id: number) => client.delete(`/admin/categories/${id}`),

  // ── Orders ──
  listOrders: (params?: { page?: number; page_size?: number; status?: string; order_no?: string }) =>
    client.get('/admin/orders', { params }),

  updateOrderStatus: (id: number, status: string) =>
    client.put(`/admin/orders/${id}`, { status }),

  // ── Knowledge ──
  listKnowledge: (category?: string) =>
    client.get('/admin/knowledge', { params: category ? { category } : {} }),

  createKnowledge: (data: any) => client.post('/admin/knowledge', data),

  updateKnowledge: (id: number, data: any) => client.put(`/admin/knowledge/${id}`, data),

  deleteKnowledge: (id: number) => client.delete(`/admin/knowledge/${id}`),

  // ── Tickets ──
  listTickets: (params?: { page?: number; page_size?: number; status?: string }) =>
    client.get('/admin/tickets', { params }),

  replyTicket: (id: number, data: { reply: string; status: string }) =>
    client.put(`/admin/tickets/${id}`, data),

  // ── Users ──
  listUsers: (params?: { page?: number; page_size?: number; role?: string }) =>
    client.get('/admin/users', { params }),

  createUser: (data: { username: string; email: string; phone?: string; password: string; role: string }) =>
    client.post('/admin/users', data),

  updateUser: (id: number, data: { username?: string; email?: string; phone?: string; password?: string; role?: string; is_active?: boolean }) =>
    client.put(`/admin/users/${id}`, data),

  // ── After-Sales ──
  listAfterSales: (params?: { page?: number; page_size?: number; status?: string }) =>
    client.get('/admin/after-sales', { params }),

  approveAfterSale: (id: number) => client.post(`/admin/after-sales/${id}/approve`),

  rejectAfterSale: (id: number) => client.post(`/admin/after-sales/${id}/reject`),
}
