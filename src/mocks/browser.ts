import { setupWorker } from 'msw/browser';

import { handlers } from './handlers';

/** Start the fake API before the app makes its first request. Dev only. */
export async function startMockApi(): Promise<void> {
  await setupWorker(...handlers).start({
    onUnhandledFrame: 'bypass', // map tiles, fonts, Vite modules go to the network
    quiet: true,
  });
  console.info('[cycling-atlas] Mock API on: every /api call is answered in the browser.');
}
