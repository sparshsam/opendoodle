# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |

## Reporting a vulnerability

Please report security issues privately through GitHub's
[Security Advisories](https://github.com/sparshsam/opendoodle/security/advisories/new) rather than
opening a public issue. Include:

- a description of the issue and its impact,
- steps to reproduce (or a proof of concept),
- the affected version/commit and browser.

We aim to acknowledge reports within 3 business days and to publish a fix and advisory once the
issue is resolved. Please do not disclose the issue publicly before a fix is available.

## Security model

OpenDoodle is a local-first static web application with no backend, no accounts, and no
telemetry. The relevant surface is therefore small:

- **Local data**: artwork and settings live in your browser's IndexedDB/localStorage on your
  device. Nothing is uploaded. Clearing site data deletes the local library — export a backup
  archive first if you need one.
- **Imports**: `.doodle` and archive files are untrusted input. The parser validates the ZIP
  structure, checks CRC/sizes, caps canvas dimensions (16,384 px), layer count (128) and image
  dimensions, and returns clear user-facing errors for corrupt or unsupported files. Layers are
  decoded as PNG pixels only — no scripts, HTML or SVG inside an artwork are ever executed.
- **Imported SVG images** are rasterized through an `<img>` element (scripts in SVG do not run)
  and converted to plain RGBA pixels.
- **Content Security Policy**: the app is served with a strict self-only CSP
  (`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'`). There is
  no `eval`, no remote code, no third-party origins and no inline script tags.
- **Service worker** only caches same-origin GET requests and never caches opaque or
  cross-origin responses.
- **No secrets**: the repository contains no credentials, and the app needs no environment
  variables.

## Dependency hygiene

Runtime dependencies are limited to React, React DOM and self-hosted variable fonts. Renovate /
Dependabot alerts are triaged regularly. `npm audit` is run as part of release checks.
