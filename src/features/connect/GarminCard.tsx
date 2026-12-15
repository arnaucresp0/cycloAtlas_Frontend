/**
 * Garmin Connect. cycling-atlas-api has a Garmin adapter stub but no /integrations/garmin
 * endpoints yet, so there is nothing to call. When they ship, mirror StravaCard
 * (authorize-url → callback route → exchange → sync) after `npm run gen:api:live`.
 */
export function GarminCard() {
  return (
    <div className="connect-card card">
      <h2>Garmin</h2>
      <p className="muted">Sync rides straight from Garmin Connect.</p>
      <button type="button" className="btn btn--ghost" disabled aria-describedby="garmin-note">
        Connect Garmin
      </button>
      <p id="garmin-note" className="field-hint">
        Coming soon: the server doesn't support Garmin yet. Meanwhile, export FIT files from Garmin
        Connect and upload them here.
      </p>
    </div>
  );
}
