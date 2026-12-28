import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

export default function PrivacyPage() {
  return (
    <div className="page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="prose-page">
        <p className="overline">Privacy</p>
        <h1 className="display display--section">Nothing leaves your device.</h1>
        <p className="prose-lede">
          OpenDoodle is built to be private by default. There is no account to create, no analytics to disable and no
          server that receives your artwork.
        </p>
        <p className="prose-meta">Last updated: 28 December 2026</p>

        <section className="prose-section">
          <h2>What we collect</h2>
          <p>
            <strong>Nothing.</strong> OpenDoodle collects no personal information, no usage analytics, no crash reports,
            no cookies for tracking, no advertising identifiers and no device fingerprints. It makes no network requests
            to any third party.
          </p>
        </section>

        <section className="prose-section">
          <h2>Where your data lives</h2>
          <p>
            Your artwork, sketchbooks, palettes and preferences are stored only in your browser's local storage
            (IndexedDB and localStorage) on the device you are using. They are not uploaded, synced or shared. The
            service worker cache used for offline access contains only the app itself and can be cleared without ever
            touching your artwork.
          </p>
          <p>
            Because the data lives on your device, only you control it: you can delete any page or sketchbook from the
            desk, or export everything as a portable archive.
          </p>
        </section>

        <section className="prose-section">
          <h2>Your rights and choices</h2>
          <ul className="prose-list">
            <li>Export any artwork as PNG or as the open .doodle format at any time.</li>
            <li>Export your entire library from the desk as a ZIP archive.</li>
            <li>Delete individual pages or sketchbooks from the desk.</li>
            <li>Clear all local data by clearing this site's storage in your browser settings.</li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>Hosting</h2>
          <p>
            The app is served as a static site over HTTPS by Vercel. Like any web host, Vercel may process standard
            technical request information (such as your IP address and user agent) to deliver the page. No analytics,
            fonts, images or scripts are loaded from any other third party.
          </p>
        </section>

        <section className="prose-section">
          <h2>Contact</h2>
          <p>
            Questions about privacy can be raised as an issue on{' '}
            <a href="https://github.com/sparshsam/opendoodle/issues" target="_blank" rel="noreferrer">
              GitHub
            </a>{' '}
            or by email to <a href="mailto:hello@kovina.org">hello@kovina.org</a>.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
