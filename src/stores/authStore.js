import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export const useAuthStore = create((set, get) => ({
  user: null,
  resident: null,
  accessToken: null,
  refreshToken: null,
  isLoading: true,

  setAuth: ({ user, resident, accessToken, refreshToken }) => {
    console.log('🔐 [AUTH STORE] setAuth called, user:', user?.firstName, user?.lastName);
    set({ user, resident, accessToken, refreshToken, isLoading: false });
    SecureStore.setItemAsync('resident-auth', JSON.stringify({ user, resident, accessToken, refreshToken }));
  },

  setTokens: (accessToken, refreshToken) => {
    console.log('🔐 [AUTH STORE] setTokens called');
    set({ accessToken, refreshToken });
    const { user, resident } = get();
    SecureStore.setItemAsync('resident-auth', JSON.stringify({ user, resident, accessToken, refreshToken }));
  },

  logout: () => {
    console.log('🔐 [AUTH STORE] logout called');
    set({ user: null, resident: null, accessToken: null, refreshToken: null, isLoading: false });
    SecureStore.deleteItemAsync('resident-auth');
  },

  loadAuth: async () => {
    console.log('🔐 [AUTH STORE] loadAuth — checking SecureStore...');
    try {
      const stored = await SecureStore.getItemAsync('resident-auth');
      if (stored) {
        const parsed = JSON.parse(stored);
        console.log('🔐 [AUTH STORE] Found stored auth for:', parsed.user?.firstName);
        set({ ...parsed, isLoading: false });
      } else {
        console.log('🔐 [AUTH STORE] No stored auth found');
        set({ isLoading: false });
      }
    } catch (err) {
      console.log('🔐 [AUTH STORE] Error loading auth:', err.message);
      set({ isLoading: false });
    }
  },
}));
