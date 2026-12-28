import { Link } from '../app/router';

export function Wordmark({ to = '/', size = 'md' }: { to?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <Link to={to} className={`wordmark wordmark--${size}`} aria-label="OpenDoodle home">
      <span className="wordmark__open">Open</span>
      <span className="wordmark__doodle">Doodle</span>
    </Link>
  );
}
