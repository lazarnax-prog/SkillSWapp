import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'skillswap.accessToken';
const REFRESH_KEY = 'skillswap.refreshToken';
const USER_KEY = 'skillswap.user';

/**
 * SecureStore n'existe pas sur le web : on retombe sur localStorage.
 * Les jetons restent en mémoire pour éviter un aller-retour à chaque requête.
 */
const memory: { accessToken: string | null; refreshToken: string | null } = {
  accessToken: null,
  refreshToken: null,
};

async function read(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      const storage = globalThis.localStorage;
      return storage ? storage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function write(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const storage = globalThis.localStorage;
      if (!storage) return;
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // stockage indisponible : la session restera en mémoire uniquement
  }
}

export const tokenStore = {
  getAccessToken(): string | null {
    return memory.accessToken;
  },
  getRefreshToken(): string | null {
    return memory.refreshToken;
  },
  async load(): Promise<{ accessToken: string | null; refreshToken: string | null }> {
    const [accessToken, refreshToken] = await Promise.all([
      read(ACCESS_KEY),
      read(REFRESH_KEY),
    ]);
    memory.accessToken = accessToken;
    memory.refreshToken = refreshToken;
    return { accessToken, refreshToken };
  },
  async save(tokens: { accessToken: string; refreshToken: string }): Promise<void> {
    memory.accessToken = tokens.accessToken;
    memory.refreshToken = tokens.refreshToken;
    await Promise.all([
      write(ACCESS_KEY, tokens.accessToken),
      write(REFRESH_KEY, tokens.refreshToken),
    ]);
  },
  async clear(): Promise<void> {
    memory.accessToken = null;
    memory.refreshToken = null;
    await Promise.all([write(ACCESS_KEY, null), write(REFRESH_KEY, null), write(USER_KEY, null)]);
  },
  async saveUser(user: unknown): Promise<void> {
    await write(USER_KEY, JSON.stringify(user));
  },
  async loadUser<T>(): Promise<T | null> {
    const raw = await read(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
};
