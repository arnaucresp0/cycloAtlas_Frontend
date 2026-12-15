import './layout.css';

import { NavLink, Outlet } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ReloadPrompt } from '@/components/ReloadPrompt';
import { ThemeToggle } from '@/theme/ThemeToggle';

const NAV = [
  { to: '/', label: 'Atlas', end: true },
  { to: '/data', label: 'Data', end: false },
  { to: '/connect', label: 'Connect', end: false },
  // On wide screens the user's name in the top bar links to /account instead.
  { to: '/account', label: 'Account', end: false, mobileOnly: true },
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
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={item.mobileOnly ? 'tabs__link tabs__link--mobile-only' : 'tabs__link'}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="topbar__user">
          {user && (
            <NavLink to="/account" className="topbar__name" title={`${user.email} � Account`}>
              {user.display_name || user.email}
            </NavLink>
          )}
          <ThemeToggle />
          <button
            type="button"
            className="btn btn--ghost topbar__logout"
            onClick={() => void logout()}
          >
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
