#!/usr/bin/env node
/**
 * Runs scripts/generate-starters.ts through Vite's module loader so the TypeScript
 * engine can be imported directly in Node. Usage: node scripts/generate-starters.mjs
 */
import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
try {
  await server.ssrLoadModule('/scripts/generate-starters.ts');
} finally {
  await server.close();
}
