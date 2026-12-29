import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

let accessTokenMemory: string | null = localStorage.getItem('cv_access_token');
let refreshTokenFallback: string | null = localStorage.getItem('cv_refresh_token');

export function setAuthTokens(accessToken: string | null, refreshToken?: string | null) {
  accessTokenMemory = accessToken;
  if (accessToken) {
    localStorage.setItem('cv_access_token', accessToken);
  } else {
    localStorage.removeItem('cv_access_token');
  }

  if (refreshToken !== undefined) {
    refreshTokenFallback = refreshToken;
    if (refreshToken) {
      localStorage.setItem('cv_refresh_token', refreshToken);
    } else {
      localStorage.removeItem('cv_refresh_token');
    }
  }
}

export function getAccessToken() {
  return accessTokenMemory;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string | null) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null = null) {
  for (const p of failedQueue) {
    if (error) p.reject(error);
    else p.resolve(token);
  }
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token) => {
              if (token) originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          refreshTokenFallback ? { refreshToken: refreshTokenFallback } : {},
          { withCredentials: true },
        );
        const { accessToken, refreshToken } = res.data;
        setAuthTokens(accessToken, refreshToken);
        processQueue(null, accessToken);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        setAuthTokens(null, null);
        window.dispatchEvent(new Event('auth:expired'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  },
);
