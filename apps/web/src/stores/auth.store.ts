import { create } from 'zustand';
import { api, getAccessToken, setAuthTokens } from '../lib/api';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  isGuest?: boolean;
  githubUsername: string;
  hasGithubPat: boolean;
}

interface AuthStore {
  user: AuthUser | null;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  upgradeGuestAccount: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  loading: false,
  initialized: false,

  init: async () => {
    if (!getAccessToken()) {
      set({ user: null, initialized: true });
      return;
    }
    set({ loading: true });
    try {
      const { data } = await api.get<AuthUser>('/auth/me');
      set({ user: data, initialized: true, loading: false });
    } catch {
      setAuthTokens(null, null);
      set({ user: null, initialized: true, loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      setAuthTokens(data.accessToken, data.refreshToken);
      set({ user: data.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (fullName, email, password) => {
    set({ loading: true });
    try {
      const { data } = await api.post('/auth/register', { fullName, email, password });
      setAuthTokens(data.accessToken, data.refreshToken);
      set({ user: data.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  loginAsGuest: async () => {
    set({ loading: true });
    try {
      const { data } = await api.post('/auth/guest');
      setAuthTokens(data.accessToken, data.refreshToken);
      // Seed 1 ready-to-edit starter CV so guests can explore Editor & PDF export immediately
      try {
        await api.post('/cvs', {
          title: 'CV Mẫu Dùng Thử — Modern Sidebar',
          templateSlug: 'modern-sidebar',
          hydrateFromProfile: false,
        });
      } catch {
        // Non-blocking: guest can still create CVs from Dashboard
      }
      set({ user: data.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  upgradeGuestAccount: async (fullName, email, password) => {
    set({ loading: true });
    try {
      const { data } = await api.post('/auth/upgrade-guest', { fullName, email, password });
      setAuthTokens(data.accessToken, data.refreshToken);
      set({ user: data.user, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      setAuthTokens(null, null);
      set({ user: null });
    }
  },

  setUser: (user) => set({ user }),
}));

if (import.meta.hot) {
  import.meta.hot.accept(() => import.meta.hot?.invalidate());
}
