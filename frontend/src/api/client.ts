import axios from 'axios'

const client = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let isRefreshing = false
let refreshPromise: Promise<string | null> | null = null

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/login') || originalRequest.url?.includes('/auth/refresh')) {
        return Promise.reject(error)
      }

      originalRequest._retry = true
      const refreshToken = sessionStorage.getItem('refreshToken')

      if (refreshToken) {
        if (!isRefreshing) {
          isRefreshing = true
          refreshPromise = client.post('/auth/refresh', { refresh_token: refreshToken })
            .then((res) => {
              const { access_token, refresh_token } = res.data
              sessionStorage.setItem('accessToken', access_token)
              sessionStorage.setItem('refreshToken', refresh_token)
              return access_token
            })
            .catch(() => {
              sessionStorage.removeItem('accessToken')
              sessionStorage.removeItem('refreshToken')
              if (window.location.pathname !== '/login') {
                window.location.href = '/login'
              }
              return null
            })
            .finally(() => { isRefreshing = false; refreshPromise = null })
        }

        const newToken = await refreshPromise
        if (newToken) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`
          return client(originalRequest)
        }
      } else {
        sessionStorage.removeItem('accessToken')
        sessionStorage.removeItem('refreshToken')
        if (window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  },
)

export default client
