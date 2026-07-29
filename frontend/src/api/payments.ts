import client from './client'

export const paymentsAPI = {
  create: (data: { order_id: number; method: string }) =>
    client.post('/payments', data),

  getStatus: (paymentNo: string) =>
    client.get(`/payments/${paymentNo}/status`),

  verifyAlipayReturn: (queryString: string) =>
    client.get(`/payments/alipay/return?${queryString}`),

  mockCallback: (paymentNo: string) =>
    client.post('/payments/mock/callback', { payment_no: paymentNo }),
}
