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
import * as session from './session';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const snap = useSyncExternalStore(
    session.sessionStore.subscribe,
    session.sessionStore.getSnapshot,
  );
  const signedIn = snap.phase === 'signed-in';

  // Every cached query belongs to one user: drop them all when the session ends (sign-out,
  // expiry, revocation, or sign-out in another tab). Token rotation keeps the cache.
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    if (wasSignedIn.current && !signedIn) queryClient.clear();
    wasSignedIn.current = signedIn;
  }, [signedIn, queryClient]);

  const me = useQuery({
    queryKey: queryKeys.me(),
    queryFn: () => unwrap(api.GET('/api/v1/users/me')),
    enabled: signedIn,
    staleTime: 5 * 60_000,
  });

  const { refetch } = me;
  const refetchMe = useCallback(() => void refetch(), [refetch]);
  const retryBootstrap = useCallback(() => void session.bootstrapSession(), []);

  const state: AuthState = useMemo(() => {
    switch (snap.phase) {
      case 'booting':
        return { status: 'loading', user: null };
      case 'signed-out':
        return { status: 'anonymous', user: null };
      case 'unreachable':
        return { status: 'error', user: null, error: snap.error, retry: retryBootstrap };
      case 'signed-in':
        if (me.data) return { status: 'authenticated', user: me.data };
        // A rejected session has already signed us out in the client middleware. Anything
        // else (network down, 5xx) keeps the session and offers a retry.
        if (me.isError) return { status: 'error', user: null, error: me.error, retry: refetchMe };
        return { status: 'loading', user: null };
    }
  }, [snap, me.data, me.isError, me.error, refetchMe, retryBootstrap]);

  const register = useCallback(async ({ email, password, displayName }: RegisterInput) => {
    await unwrap(
      api.POST('/api/v1/auth/register', {
        body: { email, password, display_name: displayName?.trim() || null },
      }),
    );
    await session.login(email, password);
  }, []);

  const logoutEverywhere = useCallback(async () => {
    await unwrap(api.POST('/api/v1/auth/logout-all'));
    session.endSessionEverywhere();
  }, []);

  const value: AuthContextValue = useMemo(
    () => ({
      state,
      login: session.login,
      register,
      logout: session.logout,
      logoutEverywhere,
    }),
    [state, register, logoutEverywhere],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
