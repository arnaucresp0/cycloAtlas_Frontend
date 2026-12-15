import { type FormEvent, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { errorMessage } from '@/api/errors';
import { useAuth } from '@/auth/AuthContext';
import type { FromState } from '@/auth/guards';
import { config } from '@/config/env';

import { AuthLayout } from './AuthLayout';
import { text } from './formData';

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      // On success the session changes and <PublicOnly> redirects to where the user was going.
      await login(text(form, 'email'), text(form, 'password'));
    } catch (err) {
      setError(errorMessage(err));
      setPending(false);
    }
  };

  return (
    <AuthLayout title="Sign in">
      <form onSubmit={onSubmit}>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <button type="submit" className="btn btn--block" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {config.registrationOpen ? (
        <p className="auth__switch muted">
          New here?{' '}
          <Link to="/register" state={location.state as FromState | null}>
            Create an account
          </Link>
        </p>
      ) : (
        <p className="auth__switch muted">
          Accounts are by invitation. Ask the server owner for one.
        </p>
      )}
      {config.mockApi && (
        <p className="alert" role="note">
          Mock API: any email and password signs you in.
        </p>
      )}
    </AuthLayout>
  );
}
