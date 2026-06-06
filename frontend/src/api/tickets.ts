import client from './client'

export const ticketsAPI = {
  create: (data: { title: string; content: string; session_id?: number }) =>
    client.post('/tickets', data),

  listMy: (params?: { page?: number; page_size?: number }) =>
    client.get('/tickets', { params }),

  close: (id: number) => client.put(`/tickets/${id}/close`),
}
