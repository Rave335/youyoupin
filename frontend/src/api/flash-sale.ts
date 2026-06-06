import client from './client'

export const flashSaleAPI = {
  listProducts: (params?: { page?: number; page_size?: number }) =>
    client.get('/flash-sale/products', { params }),

  enterLottery: (productId: number) =>
    client.post(`/flash-sale/${productId}/lottery`),

  getLotteryStatus: (productId: number) =>
    client.get(`/flash-sale/${productId}/lottery/status`),
}
