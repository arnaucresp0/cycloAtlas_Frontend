import { Navigate, Outlet, useLocation } from 'react-router';

import { errorMessage } from '@/api/errors';
import { FullPageSpinner } from '@/components/FullPageSpinner';

import { useAuth } from './AuthContext';

export interface FromState {
  from?: string;
}

/** Renders child routes only for a signed-in user; otherwise redirects to /login. */
export function RequireAuth() {
  const { state } = useAuth();
  const location = useLocation();
  if (state.status === 'loading') return <FullPageSpinner label="Loading your atlas" />;
  if (state.status === 'error') {
    return (
      <div className="center-screen">
        <div className="card" role="alert" style={{ maxWidth: '28rem' }}>
          <h2>Couldn't load your account</h2>
          <p className="muted">{errorMessage(state.error)}</p>
          <button type="button" className="btn" onClick={state.retry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'anonymous') {
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from } satisfies FromState} />;
  }
  return <Outlet />;
}

/** Login / register: bounce a signed-in user to where they were going. */
export function PublicOnly() {
  const { state } = useAuth();
  const location = useLocation();
  if (state.status === 'authenticated') {
    const from = (location.state as FromState | null)?.from ?? '/';
    return <Navigate to={from} replace />;
  }
  return <Outlet />;
}
