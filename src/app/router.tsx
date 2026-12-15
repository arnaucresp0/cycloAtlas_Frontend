import { createBrowserRouter, Navigate } from 'react-router';

import { PublicOnly, RequireAuth } from '@/auth/guards';
import ConnectRidesPage from '@/features/connect/ConnectRidesPage';
import StravaCallbackPage from '@/features/connect/StravaCallbackPage';
import DataPage from '@/features/data/DataPage';
import AccountPage from '@/pages/AccountPage';
import HomePage from '@/pages/HomePage';
import LoginPage from '@/pages/LoginPage';
import NotFoundPage from '@/pages/NotFoundPage';
import RegisterPage from '@/pages/RegisterPage';

import { AppLayout } from './AppLayout';

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, path: '/', element: <HomePage /> },
          { path: '/data', element: <DataPage /> },
          // The explore map merged into the Atlas; keep old links working.
          { path: '/map', element: <Navigate to="/" replace /> },
          { path: '/connect', element: <ConnectRidesPage /> },
          { path: '/account', element: <AccountPage /> },
          // Must match the API's STRAVA_REDIRECT_URI.
          { path: '/integrations/strava/callback', element: <StravaCallbackPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
