import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Link } from '../app/router';
import { Glyph } from '../icons/Glyphs';

export default function AboutPage() {
  return (
    <div className="page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="prose-page">
        <p className="overline">About</p>
        <h1 className="display display--section">Software you own should be software you can keep.</h1>
        <p className="prose-lede">
          OpenDoodle is a digital stationery studio: an unlimited pencil case, a stack of paper and a quiet desk — free,
          open source, and entirely local to your device.
        </p>

        <section className="prose-section">
          <h2>What it is</h2>
          <p>
            OpenDoodle bundles 22 instruments across six material families — graphite, ink, markers, wet paint, airbrush
            and erasers — each with its own physical character. Graphite skips over the peaks of rough paper, watercolor
            granulates and darkens at its wet edges, oil paint picks up the color beneath it. Papers, palettes, layers,
            selections, guides and symmetry are all included, with no subscription, account or upsell anywhere.
          </p>
        </section>

        <section className="prose-section">
          <h2>Your work stays yours</h2>
          <p>
            Everything you draw is saved locally in your browser and works offline. OpenDoodle sends no telemetry, makes
            no third-party requests and requires no sign-in. Your artwork is stored in the documented, open{' '}
            <span className="mono">.doodle</span> format (a ZIP archive of plain JSON and PNG layers) and can be exported
            as a PNG or as a full library archive whenever you like.
          </p>
          <ul className="prose-list">
            <li>
              <Glyph name="check" size={16} /> Local-first — your device holds the only copy
            </li>
            <li>
              <Glyph name="check" size={16} /> Open format — inspect and recover layers with any ZIP tool
            </li>
            <li>
              <Glyph name="check" size={16} /> Offline PWA — install it and draw on a plane
            </li>
            <li>
              <Glyph name="check" size={16} /> No accounts, tracking, ads or paid dependencies
            </li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>A Kovina studio</h2>
          <p>
            OpenDoodle is part of the{' '}
            <a href="https://kovina.org" target="_blank" rel="noreferrer">
              Kovina
            </a>{' '}
            collection of open-source tools built for ownership, permanence and everyday use. It is licensed under the
            GNU General Public License v3.0 only (GPL-3.0-only).
          </p>
          <p>
            The source lives at{' '}
            <a href="https://github.com/sparshsam/opendoodle" target="_blank" rel="noreferrer">
              github.com/sparshsam/opendoodle
            </a>
            . The drawing engine is platform-independent, with documented paths for native wrappers on Windows, macOS,
            Linux, iOS, iPadOS and Android.
          </p>
        </section>

        <div className="prose-actions">
          <Link to="/" className="btn btn--primary btn--large">
            Open a fresh page
          </Link>
          <Link to="/sheets" className="btn btn--secondary btn--large">
            Browse coloring sheets
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
