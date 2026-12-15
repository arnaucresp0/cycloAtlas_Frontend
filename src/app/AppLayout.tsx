import './layout.css';

import { NavLink, Outlet } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ReloadPrompt } from '@/components/ReloadPrompt';

const NAV = [
  { to: '/', label: 'Atlas', end: true },
  { to: '/map', label: 'Map', end: false },
  { to: '/connect', label: 'Connect', end: false },
];

/** Shell for signed-in pages: top bar on wide screens, bottom tab bar on phones. */
export function AppLayout() {
  const { state, logout } = useAuth();
  const user = state.status === 'authenticated' ? state.user : null;

  return (
    <div className="shell">
      <header className="topbar">
        <NavLink to="/" className="topbar__brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>Cycling Atlas</span>
        </NavLink>
        <nav className="tabs" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="tabs__link">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="topbar__user">
          {user && (
            <span className="topbar__name" title={user.email}>
              {user.display_name || user.email}
            </span>
          )}
          <button type="button" className="btn btn--ghost topbar__logout" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main className="shell__main">
        <Outlet />
      </main>
      <ReloadPrompt />
    </div>
  );
}
