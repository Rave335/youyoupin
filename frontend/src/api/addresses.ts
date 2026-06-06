import client from './client'

export interface Address {
  id: number
  user_id: number
  receiver_name: string
  phone: string
  province: string
  city: string
  district: string
  detail: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export const addressesAPI = {
  list: () => client.get<Address[]>('/addresses'),

  create: (data: {
    receiver_name: string
    phone: string
    province: string
    city: string
    district: string
    detail: string
    is_default: boolean
  }) => client.post<Address>('/addresses', data),

  update: (
    id: number,
    data: Partial<{
      receiver_name: string
      phone: string
      province: string
      city: string
      district: string
      detail: string
      is_default: boolean
    }>,
  ) => client.put<Address>(`/addresses/${id}`, data),

  delete: (id: number) => client.delete(`/addresses/${id}`),
}
