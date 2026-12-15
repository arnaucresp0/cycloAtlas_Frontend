import { type FormEvent, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { errorMessage, isStatus } from '@/api/errors';
import { useAuth } from '@/auth/AuthContext';
import type { FromState } from '@/auth/guards';
import { config } from '@/config/env';

import { AuthLayout } from './AuthLayout';
import { text } from './formData';

/** Mirrors the API's RegisterRequest.password min_length. */
const MIN_PASSWORD = 10;

export default function RegisterPage() {
  if (!config.registrationOpen) return <RegistrationClosed />;
  return <RegisterForm />;
}

function RegistrationClosed() {
  return (
    <AuthLayout title="Accounts are by invitation">
      <p className="muted">
        This server doesn't take sign-ups. Ask its owner to create an account for you, then sign in
        with the email and password they give you.
      </p>
      <Link to="/login" className="btn btn--block">
        Sign in
      </Link>
    </AuthLayout>
  );
}

function RegisterForm() {
  const { register } = useAuth();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = text(form, 'password');
    if (password !== text(form, 'confirm')) {
      setError("Passwords don't match.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await register({
        email: text(form, 'email'),
        password,
        displayName: text(form, 'displayName'),
      });
    } catch (err) {
      setError(
        isStatus(err, 403)
          ? 'Registration is closed on this server. Ask its owner for an account.'
          : errorMessage(err),
      );
      setPending(false);
    }
  };

  return (
    <AuthLayout title="Create your atlas">
      <form onSubmit={onSubmit}>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <div className="field">
          <label htmlFor="displayName">Name (optional)</label>
          <input id="displayName" name="displayName" autoComplete="nickname" maxLength={100} />
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            maxLength={256}
            required
            aria-describedby="password-hint"
          />
          <span id="password-hint" className="field-hint">
            At least {MIN_PASSWORD} characters.
          </span>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD}
            required
          />
        </div>
        <button type="submit" className="btn btn--block" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth__switch muted">
        Already have an account?{' '}
        <Link to="/login" state={location.state as FromState | null}>
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
