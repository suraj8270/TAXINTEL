import axios from 'axios';
import { auth } from './firebase';

function resolveApiBaseUrl() {
  const configured = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  const isBrowser = typeof window !== 'undefined';
  const host = isBrowser ? window.location.hostname : 'localhost';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';

  // When accessed via a shared tunnel (e.g. trycloudflare.com) or LAN IP,
  // always use same-origin /api/v1 so Vite's proxy forwards to the backend seamlessly.
  if (!isLocalHost && (!configured || /^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(configured))) {
    return '/api/v1';
  }

  return configured || '/api/v1';
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 15000,
});

api.interceptors.request.use(
  async (config) => {
    const currentUser = auth?.currentUser;
    if (currentUser && !config.headers?.Authorization) {
      try {
        const token = await currentUser.getIdToken();
        if (token) {
          config.headers = config.headers || {};
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Proceed without token if unavailable
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
