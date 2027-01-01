import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, type BrowserContext, type Page } from '@playwright/test';

const TIPUS: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export function compila(versio: string) {
  const dir = mkdtempSync(join(tmpdir(), 'cva-'));
  execFileSync('npx', ['vite', 'build', '--outDir', dir, '--logLevel', 'error'], { env: { ...process.env, VERSIO_PROVA: versio } });
  return dir;
}
/** Servix els fitxers com GitHub Pages, davall de /com-va-aixo/. Es pot canviar la versió publicada. */
export class Web {
  private s: Server;
  url = '';
  constructor(public dir: string) {
    this.s = createServer((q, r) => {
      const cami = new URL(q.url!, 'http://x').pathname;
      if (!cami.startsWith('/com-va-aixo/')) { r.writeHead(404).end(); return; }
      let f = join(this.dir, normalize(cami.slice('/com-va-aixo/'.length)));
      if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      if (!existsSync(f)) { r.writeHead(404).end(); return; }
      r.writeHead(200, { 'content-type': TIPUS[extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(f));
    });
  }
  async obri() { await new Promise<void>((f) => this.s.listen(0, '127.0.0.1', f)); this.url = `http://localhost:${(this.s.address() as { port: number }).port}/com-va-aixo/`; return this; }
  tanca() { this.s.closeAllConnections(); this.s.close(); }
}
/** Fa creure a la pàgina que s'ha obert des de la icona. */
export const comIcona = (c: BrowserContext) => c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
export async function passaSorpresa(p: Page) {
  await p.getByRole('button', { name: 'Toca per a vore la sorpresa' }).click();
  await p.getByRole('button', { name: 'Següent' }).click();
  await p.getByRole('button', { name: 'Omplir el dia' }).click();
}
export async function primerUs(p: Page, url: string) {
  await p.goto(url);
  await p.getByRole('button', { name: 'Començar' }).click();
  await passaSorpresa(p);
  await expect(p.getByRole('heading', { name: 'Què has fet hui?' })).toBeVisible();
}
export const visibilitat = (p: Page, v: 'hidden' | 'visible') => p.evaluate((x) => {
  Object.defineProperty(document, 'visibilityState', { value: x, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}, v);
