import './styles/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { createQueryClient } from './app/queryClient';
import { router } from './app/router';
import { AuthProvider } from './auth/AuthProvider';
import { bootstrapSession } from './auth/session';
import { config } from './config/env';

async function start() {
  // `import.meta.env.DEV &&` lets the production build drop the mock code entirely.
  if (import.meta.env.DEV && config.mockApi) {
    const { startMockApi } = await import('./mocks/browser');
    await startMockApi();
  }

  // Restore the session from the refresh cookie while the first render shows a spinner.
  void bootstrapSession();

  const queryClient = createQueryClient();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}

void start();
