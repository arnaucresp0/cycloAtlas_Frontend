import { useRegisterSW } from 'virtual:pwa-register/react';

/** Tells the user a new version is ready instead of swapping code under them mid-import. */
export function ReloadPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className="reload-prompt" role="status">
      <span>A new version of Cycling Atlas is available.</span>
      <button type="button" className="btn" onClick={() => void updateServiceWorker(true)}>
        Reload
      </button>
      <button
        type="button"
        className="btn btn--ghost"
        style={{ color: 'inherit', borderColor: 'transparent', background: 'transparent' }}
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}
