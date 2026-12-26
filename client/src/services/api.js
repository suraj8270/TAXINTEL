import axios from 'axios';
import { auth } from './firebase';

function resolveApiBaseUrl() {
  const configured = String(import.meta.env.VITE_API_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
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

export function getApiErrorMessage(err, fallback = 'Request failed. Please try again.') {
  const apiMessage = err?.response?.data?.message;
  if (apiMessage && typeof apiMessage === 'string') {
    return apiMessage;
  }

  const status = err?.response?.status;
  const contentType = String(err?.response?.headers?.['content-type'] || '').toLowerCase();
  const rawData = err?.response?.data;
  const isHtml =
    contentType.includes('text/html') ||
    (typeof rawData === 'string' && rawData.trim().toLowerCase().startsWith('<!doctype'));

  if (status === 405 || isHtml) {
    return 'API route hit the frontend instead of the backend. On Vercel, set VITE_API_BASE_URL to your Render URL ending in /api/v1 and redeploy.';
  }

  if (err?.code === 'ECONNABORTED') {
    return 'Server took too long to respond (Render free tier may be waking up). Please retry in a few seconds.';
  }

  if (!err?.response) {
    return 'Cannot reach the TaxIntel backend server. Check that the backend is live, VITE_API_BASE_URL is set correctly, and CORS_ORIGIN allows this site.';
  }

  if (status) {
    return `${fallback} (HTTP ${status})`;
  }

  return err?.message || fallback;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 45000,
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
