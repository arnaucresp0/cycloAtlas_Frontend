import './auth.css';

import type { ReactNode } from 'react';

import { ThemeToggle } from '@/theme/ThemeToggle';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="auth">
      <ThemeToggle className="auth__theme" />
      <div className="auth__panel">
        <div className="auth__brand">
          <img src="/favicon.svg" alt="" width={40} height={40} />
          <span>Cycling Atlas</span>
        </div>
        <span className="uci-stripe auth__stripe" aria-hidden />
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}
