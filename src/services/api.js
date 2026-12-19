import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let currentRole = 'Administrator';

export function setApiRole(role) {
  currentRole = role;
}

api.interceptors.request.use((config) => {
  config.headers['X-User-Role'] = currentRole;
  return config;
});

api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const message =
      err.response?.data?.error || err.message || 'An unexpected API error occurred';
    return Promise.reject(new Error(message));
  }
);

export const analyticsApi = {
  getOverview: (params = {}) => api.get('/analytics', { params }),
  getForecast: () => api.get('/forecast'),
};

export const needsApi = {
  list: () => api.get('/needs'),
  get: (id) => api.get(`/needs/${id}`),
  create: (data) => api.post('/needs', data),
  update: (id, data) => api.put(`/needs/${id}`, data),
};

export const inventoryApi = {
  list: () => api.get('/inventory'),
  create: (data) => api.post('/inventory', data),
  update: (id, data) => api.put(`/inventory/${id}`, data),
};

export const allocationsApi = {
  list: () => api.get('/allocations'),
  runSmartAllocation: () => api.post('/allocations'),
  decide: (id, decision) => api.post(`/allocations/${id}/decision`, { decision }),
};

export const donationsApi = {
  list: () => api.get('/donations'),
  create: (data) => api.post('/donations', data),
};

export const volunteersApi = {
  list: () => api.get('/volunteers'),
  create: (data) => api.post('/volunteers', data),
  update: (id, data) => api.put(`/volunteers/${id}`, data),
};

export const deliveriesApi = {
  list: () => api.get('/deliveries'),
  create: (data) => api.post('/deliveries', data),
  update: (id, data) => api.put(`/deliveries/${id}`, data),
};

export const mapApi = {
  getMapData: () => api.get('/map-data'),
};

export const assistantApi = {
  ask: (question) => api.post('/assistant', { question }),
};

export const demoApi = {
  reset: () => api.post('/demo/reset'),
  health: () => api.get('/health'),
};

export default api;
