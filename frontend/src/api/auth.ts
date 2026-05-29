import client from './client'

export const authAPI = {
  register: (data: { username: string; email: string; password: string }) =>
    client.post('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    client.post('/auth/login', data),

  refresh: (refreshToken: string) =>
    client.post('/auth/refresh', { refresh_token: refreshToken }),

  getMe: () => client.get('/auth/me'),

  updateMe: (data: object) => client.put('/auth/me', data),
}
