import './styles/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { createQueryClient } from './app/queryClient';
import { router } from './app/router';
import { AuthProvider } from './auth/AuthProvider';
import { bootstrapSession } from './auth/session';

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
