import { createContext, useContext } from 'react';

import type { Schemas } from '@/api/client';

export type User = Schemas['UserRead'];

export type AuthState =
  | { status: 'anonymous'; user: null }
  | { status: 'loading'; user: null }
  | { status: 'error'; user: null; error: unknown; retry: () => void }
  | { status: 'authenticated'; user: User };

export interface RegisterInput {
  email: string;
  password: string;
  displayName?: string;
}

export interface AuthContextValue {
  state: AuthState;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  /** Ends this device's session. */
  logout: () => Promise<void>;
  /** Ends every session of this user, on every device. */
  logoutEverywhere: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
