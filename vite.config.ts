import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

const CSP = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' blob:",
  "font-src 'self'", "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ');

const fitxers = (cami: string): string[] =>
  statSync(cami).isDirectory() ? readdirSync(cami).sort().flatMap((f) => fitxers(join(cami, f))) : [cami];

/** La versió depén del contingut: el mateix codi dona sempre la mateixa versió. */
function versio(): string {
  const h = createHash('sha256');
  for (const f of ['src', 'public', 'index.html', 'package-lock.json', 'vite.config.ts'].flatMap(fitxers)) h.update(f).update(readFileSync(f));
  return `${JSON.parse(readFileSync('package.json', 'utf8')).version}-${process.env.VERSIO_PROVA ?? h.digest('hex').slice(0, 8)}`;
}

/** Posa la CSP en l'HTML i crea el service worker amb la llista de fitxers. */
function closca(v: string): Plugin {
  return {
    name: 'closca',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`),
    generateBundle(_, bundle) {
      const noms = Object.keys(bundle).filter((n) => n !== 'index.html' && !n.endsWith('.map'));
      const dibuixos = noms.filter((n) => n.endsWith('.webp')).sort();
      const base = ['./', 'manifest.webmanifest', 'icona-180.png', 'icona-192.png', ...noms.filter((n) => !n.endsWith('.webp'))];
      const font = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSIO__', JSON.stringify(v))
        .replace('__CLOSCA__', JSON.stringify(base))
        .replace('__DIBUIXOS__', JSON.stringify(dibuixos));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: font });
    },
  };
}

/** La demo es veu fora de Pages: sense manifest ni service worker. */
const mostra: Plugin = {
  name: 'mostra',
  transformIndexHtml: (html) => html.replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, '').replace('<title>Com va això?</title>',
    '<title>Com va això? · prova</title>\n<meta name="claude:search" content="Prova per a tocar d’un diari personal en valencià: quatre objectius de cada dia, plans, barres verticals per al cos i la ment, paraules i textos. Taulells de ceràmica amb pintura marbrejada. No guarda res.">'),
};

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const v = versio();
  return {
    base: demo ? './' : '/com-va-aixo/',
    define: { __VERSIO__: JSON.stringify(v), __DEMO__: JSON.stringify(demo) },
    plugins: [preact(), demo ? mostra : closca(v)],
    build: { outDir: demo ? 'dist-demo' : 'dist', target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
    test: { include: ['proves/unitat/**/*.test.ts'] },
  } as import('vite').UserConfig;
});
