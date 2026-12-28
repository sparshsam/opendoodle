import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

/** Emits dist/sw.js with the precache manifest and a content-derived version. */
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'opendoodle-service-worker',
    apply: 'build',
    closeBundle() {
      const outDir = 'dist';
      const files = walk(outDir)
        .map((file) => '/' + relative(outDir, file).split(sep).join('/'))
        .filter((url) => url !== '/sw.js' && !url.endsWith('.map') && !url.startsWith('/starters/') && !url.startsWith('/.vite/'))
        .sort();
      const hash = createHash('sha256');
      for (const url of files) {
        hash.update(url);
        hash.update(String(statSync(join(outDir, url)).size));
      }
      const version = hash.digest('hex').slice(0, 12);
      const template = readFileSync('src/sw/service-worker.js', 'utf8');
      const sw = template
        .replace('/*__VERSION__*/ \'dev\'', JSON.stringify(version))
        .replace('/*__PRECACHE_MANIFEST__*/ []', JSON.stringify(files));
      writeFileSync(join(outDir, 'sw.js'), sw);
      console.log(`[opendoodle] service worker written (${files.length} precached files, v${version})`);
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorkerPlugin()],
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    sourcemap: false,
    manifest: true,
    chunkSizeWarningLimit: 600,
  },
  server: { port: 5173 },
  preview: {
    port: 4173,
    headers: {
      'Content-Security-Policy':
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    },
  },
});
