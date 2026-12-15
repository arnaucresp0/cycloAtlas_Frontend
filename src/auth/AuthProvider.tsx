import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { api, unwrap } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';

import {
  AuthContext,
  type AuthContextValue,
  type AuthState,
  type RegisterInput,
} from './AuthContext';
import { tokenStore } from './tokenStore';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const session = useSyncExternalStore(tokenStore.subscribe, tokenStore.getSnapshot);
  const token = session?.accessToken ?? null;

  // Every cached query belongs to one user: drop them all whenever the session changes
  // (sign-out, sign-in as someone else, expiry, or a change from another tab).
  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current !== token) {
      previousToken.current = token;
      queryClient.clear();
    }
  }, [token, queryClient]);

  const me = useQuery({
    queryKey: queryKeys.me(token),
    queryFn: () => unwrap(api.GET('/api/v1/users/me')),
    enabled: token !== null,
    staleTime: 5 * 60_000,
  });

  const { refetch } = me;
  const refetchMe = useCallback(() => void refetch(), [refetch]);

  const state: AuthState = useMemo(() => {
    if (token === null) return { status: 'anonymous', user: null };
    if (me.data) return { status: 'authenticated', user: me.data };
    // A 401 has already cleared the token in the client middleware. Anything else (network
    // down, 5xx) keeps the session and offers a retry.
    if (me.isError) return { status: 'error', user: null, error: me.error, retry: refetchMe };
    return { status: 'loading', user: null };
  }, [token, me.data, me.isError, me.error, refetchMe]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await unwrap(api.POST('/api/v1/auth/login', { body: { email, password } }));
    tokenStore.set(res.access_token, res.expires_in);
  }, []);

  const register = useCallback(
    async ({ email, password, displayName }: RegisterInput) => {
      await unwrap(
        api.POST('/api/v1/auth/register', {
          body: { email, password, display_name: displayName?.trim() || null },
        }),
      );
      await login(email, password);
    },
    [login],
  );

  const logout = useCallback(() => tokenStore.clear(), []);

  const value: AuthContextValue = useMemo(
    () => ({ state, login, register, logout }),
    [state, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
