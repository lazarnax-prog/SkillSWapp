import { Platform } from 'react-native';

const fallback = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? fallback).replace(/\/$/, '');
export const SOCKET_URL = (process.env.EXPO_PUBLIC_SOCKET_URL ?? API_URL).replace(/\/$/, '');

export const DEMO_PASSWORD = 'Skillswap123!';

export const DEMO_ACCOUNTS = [
  { email: 'amina@skillswap.dev', label: 'Amina — aidante' },
  { email: 'nora@skillswap.dev', label: 'Nora — demandeuse' },
  { email: 'admin@skillswap.dev', label: 'Lina — admin' },
] as const;
