import client from './client'

export const paymentsAPI = {
  create: (data: { order_id: number; method: string }) =>
    client.post('/payments', data),

  getStatus: (paymentNo: string) =>
    client.get(`/payments/${paymentNo}/status`),

  verifyAlipayReturn: (queryString: string) =>
    client.post(`/payments/alipay/return?${queryString}`),
}
