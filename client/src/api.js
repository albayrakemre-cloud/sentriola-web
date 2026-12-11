let authToken = null;

export function setAuthToken(token) {
  authToken = token || null;
}

async function request(path, options = {}) {
  const token = authToken;
  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {

  }

  if (!res.ok) {
    const error = new Error(data?.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const registerUser = (username, password) =>
  request('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) });

export const loginUser = (username, password) =>
  request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });

export const logoutUser = () => request('/api/auth/logout', { method: 'POST' });

export const analyzeUrl = (url) =>
  request('/api/analyze/url', { method: 'POST', body: JSON.stringify({ url }) });

export const analyzeSms = (text) =>
  request('/api/analyze/sms', { method: 'POST', body: JSON.stringify({ text }) });

export const reviewWithAi = (type, text, scanId, localScore) =>
  request('/api/ai/review', { method: 'POST', body: JSON.stringify({ type, text, scanId, localScore }) });

export const getHistory = () => request('/api/history');

export const deleteHistoryItem = (id) =>
  request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });