import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

export default function TermsPage() {
  return (
    <div className="page">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="prose-page">
        <p className="overline">Terms</p>
        <h1 className="display display--section">Free software, plainly stated.</h1>
        <p className="prose-meta">Last updated: 28 December 2026</p>

        <section className="prose-section">
          <h2>Licence</h2>
          <p>
            OpenDoodle is free and open-source software released under the GNU General Public License v3.0 only (GPL-3.0-only). You
            are free to use it, study it, share it and modify it under the terms of that licence. The full licence text
            ships with the source code.
          </p>
        </section>

        <section className="prose-section">
          <h2>Your artwork</h2>
          <p>
            Everything you create with OpenDoodle belongs to you. We claim no ownership, licence or rights over your
            artwork and never receive a copy of it. You are responsible for keeping your own backups — export pages or
            your library archive regularly, especially before clearing browser data.
          </p>
        </section>

        <section className="prose-section">
          <h2>Provided as-is</h2>
          <p>
            OpenDoodle is provided “as is”, without warranty of any kind, express or implied, including but not limited
            to the warranties of merchantability, fitness for a particular purpose and non-infringement. To the extent
            permitted by law, the authors are not liable for any loss of artwork or other damages arising from use of
            the application.
          </p>
        </section>

        <section className="prose-section">
          <h2>Acceptable use</h2>
          <p>
            There are no accounts and no service to abuse. You may use OpenDoodle for personal, educational or
            commercial creative work, offline or online, without restriction.
          </p>
        </section>

        <section className="prose-section">
          <h2>Changes</h2>
          <p>
            These terms may be updated as the application evolves. Significant changes will be noted in the project's
            changelog and on this page.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
