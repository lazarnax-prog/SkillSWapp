import { create } from 'zustand';
import type { AuthResponse, RegisterInput, UserDto } from '@skillswap/shared';
import { api, setAuthFailureHandler } from '../lib/api';
import { queryClient } from '../lib/query';
import { connectSocket, disconnectSocket, updateSocketToken } from '../lib/socket';
import { tokenStore } from '../lib/storage';

interface AuthState {
  user: UserDto | null;
  hydrated: boolean;
  busy: boolean;
  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<UserDto>;
  signUp: (input: RegisterInput) => Promise<UserDto>;
  setSession: (response: AuthResponse) => Promise<UserDto>;
  setUser: (user: UserDto) => void;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
  setAvailability: (isAvailable: boolean) => Promise<void>;
}

async function applySession(response: AuthResponse): Promise<UserDto> {
  await tokenStore.save({
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
  });
  await tokenStore.saveUser(response.user);
  updateSocketToken(response.accessToken);
  return response.user;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  hydrated: false,
  busy: false,

  hydrate: async () => {
    try {
      const { accessToken } = await tokenStore.load();
      const cachedUser = await tokenStore.loadUser<UserDto>();

      if (!accessToken) {
        set({ hydrated: true, user: null });
        return;
      }

      if (cachedUser) set({ user: cachedUser });

      try {
        const me = await api.get<UserDto>('/users/me');
        set({ user: me });
        await tokenStore.saveUser(me);
        connectSocket(accessToken);
      } catch {
        const refreshToken = tokenStore.getRefreshToken();
        if (!refreshToken) {
          await tokenStore.clear();
          set({ user: null });
        }
      }
    } finally {
      set({ hydrated: true });
    }
  },

  signIn: async (email, password) => {
    set({ busy: true });
    try {
      const response = await api.post<AuthResponse>(
        '/auth/login',
        { email: email.trim().toLowerCase(), password },
        { auth: false },
      );
      const user = await applySession(response);
      set({ user });
      connectSocket(response.accessToken);
      return user;
    } finally {
      set({ busy: false });
    }
  },

  signUp: async (input) => {
    set({ busy: true });
    try {
      const response = await api.post<AuthResponse>('/auth/register', input, { auth: false });
      const user = await applySession(response);
      set({ user });
      connectSocket(response.accessToken);
      return user;
    } finally {
      set({ busy: false });
    }
  },

  setSession: async (response) => {
    const user = await applySession(response);
    set({ user });
    connectSocket(response.accessToken);
    return user;
  },

  setUser: (user) => {
    set({ user });
    void tokenStore.saveUser(user);
  },

  refreshMe: async () => {
    const me = await api.get<UserDto>('/users/me');
    set({ user: me });
    await tokenStore.saveUser(me);
  },

  signOut: async () => {
    const refreshToken = tokenStore.getRefreshToken();
    if (refreshToken) {
      await api.post('/auth/logout', { refreshToken }, { auth: false }).catch(() => undefined);
    }
    disconnectSocket();
    await tokenStore.clear();
    queryClient.clear();
    set({ user: null });
  },

  setAvailability: async (isAvailable) => {
    const current = get().user;
    if (!current) return;
    set({ user: { ...current, isAvailable } });
    try {
      await api.patch('/users/me/availability', { isAvailable });
      await tokenStore.saveUser({ ...current, isAvailable });
    } catch (error) {
      set({ user: current });
      throw error;
    }
  },
}));

setAuthFailureHandler(() => {
  disconnectSocket();
  void tokenStore.clear();
  queryClient.clear();
  useAuth.setState({ user: null });
});
