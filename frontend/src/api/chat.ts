import client from './client'

export const chatAPI = {
  createSession: () => client.post('/chat/sessions'),

  getMessages: (sessionId: number) =>
    client.get(`/chat/sessions/${sessionId}/messages`),

  sendMessage: (data: { session_id: number; content: string }) =>
    client.post('/chat/messages', data),

  getFAQ: () => client.get('/chat/faq'),
}
