import axios from 'axios';
import { API_BASE_URL } from '@env';
import { useAuthStore } from '../stores/authStore';

const BASE_URL = API_BASE_URL || 'https://ezehub-backend.onrender.com/api/v1';

console.log('🌐 [API] Base URL:', BASE_URL);

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// Log every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  
  console.log(`📤 [API REQUEST] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`, config.params || '');
  if (config.data && config.headers['Content-Type'] !== 'multipart/form-data') {
    console.log('   📦 Body:', JSON.stringify(config.data).slice(0, 200));
  }
  return config;
});

// Log every response
api.interceptors.response.use(
  (response) => {
    console.log(`📥 [API RESPONSE] ${response.status} ${response.config.method?.toUpperCase()} ${response.config.url}`);
    console.log('   ✅ Data:', JSON.stringify(response.data).slice(0, 300));
    return response;
  },
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message;
    
    console.log(`❌ [API ERROR] ${status || 'NETWORK'} ${original?.method?.toUpperCase()} ${original?.url}`);
    console.log('   ❌ Message:', message);
    if (error.response?.data) console.log('   ❌ Body:', JSON.stringify(error.response.data).slice(0, 300));

    if (status === 401 && !original._retry) {
      console.log('🔄 [AUTH] Token expired, attempting refresh...');
      original._retry = true;
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
          console.log('🔄 [AUTH] Token refreshed successfully');
          useAuthStore.getState().setTokens(data.data.accessToken, data.data.refreshToken);
          original.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api(original);
        } catch (refreshErr) {
          console.log('🔄 [AUTH] Refresh failed, logging out:', refreshErr.message);
          useAuthStore.getState().logout();
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
