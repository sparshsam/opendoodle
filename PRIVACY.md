# Privacy

OpenDoodle is private by default. There is no account, no telemetry, no analytics, no advertising,
and no server that receives your artwork.

- **What we collect**: nothing.
- **Where your data lives**: only in your browser's local storage (IndexedDB for the artwork
  library and settings, localStorage for the theme preference and visit counter for the install
  prompt). Nothing is uploaded or synced.
- **Offline cache**: a service worker caches the application shell so the studio works offline.
  It is separate from your artwork; clearing it never deletes your pages.
- **Network requests**: none to third parties. The page is a static site served by Vercel, which
  may process standard technical request information (IP address, user agent) to deliver the
  files, as any web host does. Fonts, icons, scripts and sheets are all self-hosted.
- **Your choices**: export individual pages or the whole library at any time; delete pages or
  sketchbooks from the desk; clear all local data via your browser's site settings.
- **Contact**: open an issue at https://github.com/sparshsam/opendoodle/issues or email
  hello@kovina.org.

Last updated: 28 December 2026. The in-app policy at `/privacy` carries the same commitments.
