import client from './client'

export const authAPI = {
  sendSms: (phone: string) => client.post('/auth/send-sms', { phone }),

  register: (data: { username: string; email: string; password: string; phone: string; sms_code: string }) =>
    client.post('/auth/register', data),

  registerByEmail: (data: { username: string; email: string; password: string }) =>
    client.post('/auth/register/email', data),

  login: (data: { email: string; password: string }) =>
    client.post('/auth/login', data),

  loginByPhone: (data: { phone: string; sms_code: string }) =>
    client.post('/auth/login/phone', data),

  loginByPhonePassword: (data: { phone: string; password: string }) =>
    client.post('/auth/login/phone-password', data),

  refresh: (refreshToken: string) =>
    client.post('/auth/refresh', { refresh_token: refreshToken }),

  getMe: () => client.get('/auth/me'),

  updateMe: (data: object) => client.put('/auth/me', data),

  uploadAvatar: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return client.post('/auth/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  deleteAvatar: () => client.delete('/auth/me/avatar'),

  changePassword: (data: { current_password: string; new_password: string }) =>
    client.post('/auth/change-password', data),
}
