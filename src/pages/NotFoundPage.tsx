import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="center-screen">
      <div style={{ textAlign: 'center' }}>
        <p className="eyebrow">404</p>
        <h1>Off the map</h1>
        <p className="muted">This page isn't part of your atlas.</p>
        <Link to="/" className="btn">
          Back home
        </Link>
      </div>
    </div>
  );
}
