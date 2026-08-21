import axios from 'axios';
import { clearToken, getToken, saveToken } from '../utils/storage';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken();
    }

    if (error.code === 'ECONNABORTED' || error.message === 'Network Error') {
      return Promise.reject({
        ...error,
        message: 'The backend is unreachable. Please verify that it is running.',
      });
    }

    return Promise.reject(error);
  },
);

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/** Uploaded images are stored as /uploads/xxx.jpg relative paths; this turns
 * them into an absolute URL the <img> tag can load, with a null-safe fallback. */
export function resolveImageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_BASE_URL}${path}`;
}

export const authService = {
  login: async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (data?.access_token) {
      saveToken(data.access_token);
    }
    return data;
  },
  me: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },
  register: async (payload: Record<string, unknown>) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  listUsers: async () => {
    const { data } = await api.get('/auth/users');
    return data;
  },
  createStaffUser: async (payload: Record<string, unknown>) => {
    const { data } = await api.post('/auth/users', payload);
    return data;
  },
  logout: () => clearToken(),
};

export const reportService = {
  submit: async (formData: FormData) => {
    const { data } = await api.post('/reports', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  list: async (params?: Record<string, unknown>) => {
    const { data } = await api.get('/reports', { params });
    return data;
  },
  get: async (id: number) => {
    const { data } = await api.get(`/reports/${id}`);
    return data;
  },
  update: async (id: number, payload: Record<string, unknown>) => {
    const { data } = await api.patch(`/reports/${id}`, payload);
    return data;
  },
  track: async (ids: number[]) => {
    if (ids.length === 0) return [];
    const { data } = await api.get('/reports/track', { params: { ids: ids.join(',') } });
    return data;
  },
  accept: async (id: number) => {
    const { data } = await api.post(`/reports/${id}/accept`);
    return data;
  },
  setEta: async (id: number, etaText: string) => {
    const { data } = await api.post(`/reports/${id}/eta`, { eta_text: etaText });
    return data;
  },
  complete: async (id: number, notes?: string, photo?: File) => {
    const formData = new FormData();
    if (notes) formData.append('notes', notes);
    if (photo) formData.append('photo', photo);
    const { data } = await api.post(`/reports/${id}/complete`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  assign: async (id: number, assignedToUserId: number) => {
    const { data } = await api.post(`/reports/${id}/assign`, { assigned_to_user_id: assignedToUserId });
    return data;
  },
  events: async (id: number) => {
    const { data } = await api.get(`/reports/${id}/events`);
    return data;
  },
  analytics: async () => {
    const { data } = await api.get('/reports/analytics/summary');
    return data;
  },
};

export default api;
