import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Link } from '../app/router';

export default function NotFoundPage() {
  return (
    <div className="page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="prose-page prose-page--center">
        <p className="overline">404</p>
        <h1 className="display display--section">This page has been torn out.</h1>
        <p className="prose-lede">The page you were looking for isn't on the desk. Let's get you back to a blank page.</p>
        <div className="prose-actions">
          <Link to="/" className="btn btn--primary btn--large">
            Back to the desk
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
