export function FullPageSpinner({ label }: { label: string }) {
  return (
    <div className="center-screen" role="status" aria-live="polite">
      <div style={{ display: 'grid', justifyItems: 'center', gap: '0.75rem' }}>
        <div className="spinner" />
        <span className="muted">{label}…</span>
      </div>
    </div>
  );
}
