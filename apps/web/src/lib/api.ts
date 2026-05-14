import axios, { type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/auth.store';

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000';

export const api = axios.create({ baseURL: BASE_URL, withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err: unknown) => {
    if (!axios.isAxiosError(err)) return Promise.reject(err);

    // Guard: never retry the refresh endpoint itself
    if (err.config?.url?.includes('/api/auth/refresh')) return Promise.reject(err);

    const config = err.config as RetryableConfig | undefined;
    if (err.response?.status !== 401 || !config || config._retry) {
      return Promise.reject(err);
    }

    config._retry = true;

    try {
      const { data } = await axios.post<{ accessToken: string }>(
        `${BASE_URL}/api/auth/refresh`,
        {},
        { withCredentials: true },
      );
      useAuthStore.getState().setAuth({ accessToken: data.accessToken });
      config.headers.Authorization = `Bearer ${data.accessToken}`;
      return api(config);
    } catch {
      useAuthStore.getState().clearAuth();
      window.location.href = '/login';
      return Promise.reject(err);
    }
  },
);
