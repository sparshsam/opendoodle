import { Link } from '../app/router';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <p className="site-footer__tagline">A calm place to make marks.</p>
          <p className="site-footer__fine">
            OpenDoodle <span className="mono">v0.1.0</span> · A Kovina studio · Free &amp; open source
          </p>
        </div>
        <nav className="site-footer__links" aria-label="Footer">
          <a href="https://github.com/sparshsam/opendoodle" rel="noreferrer" target="_blank">
            GitHub
          </a>
          <Link to="/about">About</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
