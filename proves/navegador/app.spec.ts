import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { Web, comIcona, compila, primerUs, visibilitat } from './ajuda';

let web: Web;
test.beforeAll(async () => { web = await new Web(compila('u')).obri(); });
test.afterAll(() => web.tanca());

const barra = (p: Page, n: string) => p.getByRole('slider', { name: n });

test('en el navegador només explica com instal·lar-la', async ({ page }) => {
  await page.goto(web.url);
  await expect(page.getByText('Afegir a la pantalla d’inici')).toBeVisible();
  await expect(page.locator('input, textarea')).toHaveCount(0);
});

test('anotar un dia, tancar, i continua tot igual', async ({ page, context }) => {
  await comIcona(context);
  const fora: string[] = [];
  const errors: string[] = [];
  context.on('request', (r) => { if (!r.url().startsWith(web.url) && !/^(data|blob):/.test(r.url())) fora.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await primerUs(page, web.url);
  await expect(page.getByRole('slider')).toHaveCount(5);
  for (const n of ['Energia', 'Son', 'Digestió', 'Ànim', 'Estrés']) await expect(barra(page, n)).toHaveAttribute('aria-valuetext', 'Sense anotar');
  await page.getByLabel('Posa-li títol al dia').fill('Paella a la vora del riu');
  await page.getByRole('button', { name: /Mobilitat/ }).click();
  await expect(page.getByRole('button', { name: /Mobilitat/ })).toContainText('1 de 7 esta setmana');
  await page.getByRole('button', { name: 'Afegir un pla' }).click();
  await page.getByLabel('Què vols fer?').fill('Sense pantalles');
  await page.getByLabel('Quan?').fill('Després de sopar');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.getByRole('button', { name: /Sense pantalles/ }).click();
  await barra(page, 'Ànim').press('End');
  await expect(page.getByText('Què t’ha fet sentir bé?')).toBeVisible();
  await barra(page, 'Estrés').press('ArrowUp');
  await barra(page, 'Son').press('Home');
  await barra(page, 'Energia').press('End');
  await page.getByRole('button', { name: 'Buidar energia' }).click();
  await page.getByRole('button', { name: 'Una altra' }).click();
  await page.getByLabel('Una paraula teua').fill('nostàlgic');
  await page.getByRole('button', { name: 'Afegir', exact: true }).click();
  await page.getByLabel('Vols contar res més?').fill('Prova.');
  await visibilitat(page, 'hidden');
  await page.waitForTimeout(300);
  await page.close();

  const p2 = await context.newPage();
  await p2.goto(web.url);
  await expect(p2.getByLabel('Posa-li títol al dia')).toHaveValue('Paella a la vora del riu');
  await expect(p2.getByRole('button', { name: /Mobilitat/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(p2.getByRole('button', { name: /Sense pantalles/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(barra(p2, 'Ànim')).toHaveAttribute('aria-valuenow', '100');
  await expect(barra(p2, 'Son')).toHaveAttribute('aria-valuenow', '0');
  await expect(barra(p2, 'Energia')).toHaveAttribute('aria-valuetext', 'Sense anotar');
  await expect(p2.getByRole('button', { name: 'Nostàlgic' })).toHaveAttribute('aria-pressed', 'true');
  await expect(p2.getByLabel('Vols contar res més?')).toHaveValue('Prova.');
  expect(fora).toEqual([]);
  expect(errors).toEqual([]);
});

test('es pot omplir ahir però no demà', async ({ page, context }) => {
  await comIcona(context);
  await primerUs(page, web.url);
  await expect(page.getByRole('button', { name: 'Dia de després' })).toBeDisabled();
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByRole('heading', { name: 'Què vas fer?' })).toBeVisible();
  await page.getByLabel('Posa-li títol al dia').fill('Ahir');
  await page.getByRole('button', { name: 'Tornar a hui' }).click();
  await expect(page.getByLabel('Posa-li títol al dia')).toHaveValue('');
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByLabel('Posa-li títol al dia')).toHaveValue('Ahir');
});

test('si passa la mitjanit en segon pla, en tornar mostra el dia nou i conserva el vell', async ({ page, context }) => {
  await comIcona(context);
  await page.clock.install({ time: new Date('2027-01-06T23:50:00+01:00') });
  await primerUs(page, web.url);
  await expect(page.getByRole('heading', { name: 'Dimecres, 6 de gener' })).toBeVisible();
  await page.getByLabel('Vols contar res més?').fill('a mig escriure');
  await visibilitat(page, 'hidden');
  await page.clock.fastForward(20 * 60_000);
  await visibilitat(page, 'visible');
  await expect(page.getByRole('heading', { name: 'Dijous, 7 de gener' })).toBeVisible();
  await expect(page.getByLabel('Vols contar res més?')).toHaveValue('');
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByLabel('Vols contar res més?')).toHaveValue('a mig escriure');
});

test('canviar un objectiu i esborrar-ho tot', async ({ page, context }) => {
  await comIcona(context);
  await primerUs(page, web.url);
  await page.getByRole('button', { name: 'Ajustos' }).click();
  await page.getByRole('button', { name: 'Canviar Lectura' }).click();
  await page.getByLabel('Canviar «Lectura»').fill('Dibuixar');
  await page.getByRole('button', { name: 'És un objectiu nou' }).click();
  await page.getByRole('button', { name: 'Tancar' }).click();
  await expect(page.getByRole('button', { name: /Dibuixar/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Lectura/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByRole('button', { name: /Lectura/ })).toBeVisible();
  await page.getByRole('button', { name: 'Ajustos' }).click();
  await page.getByRole('button', { name: 'Esborrar-ho tot' }).click();
  await page.getByLabel(/Escriu ESBORRAR/).fill('esborrar');
  await page.getByRole('button', { name: 'Esborrar el diari' }).click();
  await page.getByRole('button', { name: 'Sí, esborrar-ho per a sempre' }).click();
  await expect(page.getByRole('button', { name: 'Començar' })).toBeVisible();
});

test('gestos de les barres: tocar, agafar, mantindre i desplaçar', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Els gestos simulats només van en Chromium');
  await comIcona(context);
  await primerUs(page, web.url);
  const e = barra(page, 'Energia');
  const cdp = await context.newCDPSession(page);
  const toc = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const val = async () => Number((await e.getAttribute('aria-valuenow')) ?? NaN);
  const scroll = () => page.evaluate(() => scrollY);
  const quiet = () => page.waitForTimeout(350);
  await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await quiet();
  let c = (await e.boundingBox())!;
  const x = c.x + c.width / 2;

  // 1. Desplaçar la pàgina començant damunt d'una barra buida: no anota res.
  let s = await scroll();
  await toc('touchStart', x, c.y + 150);
  for (let i = 1; i <= 10; i++) await toc('touchMove', x, c.y + 150 - i * 12);
  await toc('touchEnd'); await quiet();
  expect(await scroll()).toBeGreaterThan(s + 50);
  await expect(e).toHaveAttribute('aria-valuetext', 'Sense anotar');

  // 2. Un toc anota l'altura.
  c = (await e.boundingBox())!;
  await toc('touchStart', x, c.y + 111); await toc('touchEnd'); await quiet();
  expect(Math.abs((await val()) - 50)).toBeLessThanOrEqual(1);

  // 3. Desplaçar fora de la marca no canvia el valor.
  s = await scroll();
  await toc('touchStart', x, c.y + 200);
  for (let i = 1; i <= 10; i++) await toc('touchMove', x, c.y + 200 + i * 12);
  await toc('touchEnd'); await quiet();
  expect(await scroll()).toBeLessThan(s - 50);
  expect(Math.abs((await val()) - 50)).toBeLessThanOrEqual(1);

  // 4. Agafar la marca arrossega de seguida i la pàgina no es mou.
  c = (await e.boundingBox())!; s = await scroll();
  await toc('touchStart', x, c.y + 113);
  for (let i = 1; i <= 8; i++) await toc('touchMove', x, c.y + 113 - i * 10);
  await toc('touchEnd'); await quiet();
  expect(await val()).toBeGreaterThan(80);
  expect(await scroll()).toBe(s);

  // 5. Mantindre i arrossegar des d'un altre punt.
  await toc('touchStart', c.x + 12, c.y + 200);
  await page.waitForTimeout(260);
  for (let i = 1; i <= 8; i++) await toc('touchMove', c.x + 12, c.y + 200 - i * 5);
  await toc('touchEnd'); await quiet();
  expect(Math.abs((await val()) - valor(160))).toBeLessThanOrEqual(1);
  expect(await scroll()).toBe(s);
});
const valor = (y: number) => Math.round(100 - (y / 222) * 100);

test('les dades sobreviuen a tancar el navegador, i obri sense connexió', async ({ playwright, browserName, contextOptions, launchOptions }) => {
  test.skip(browserName !== 'chromium', 'El mode sense connexió de Playwright amb service worker només va en Chromium');
  const dir = mkdtempSync(join(tmpdir(), 'perfil-'));
  let c = await playwright.chromium.launchPersistentContext(dir, { ...contextOptions, ...launchOptions });
  await comIcona(c);
  let p = await c.newPage();
  await primerUs(p, web.url);
  await p.getByLabel('Posa-li títol al dia').fill('Abans de reiniciar');
  await p.waitForFunction(async () => (await (await caches.open('com-va-aixo:dibuixos')).keys()).length === 36);
  await p.waitForTimeout(600);
  await c.close();

  c = await playwright.chromium.launchPersistentContext(dir, { ...contextOptions, ...launchOptions });
  await comIcona(c);
  await c.setOffline(true);
  p = await c.newPage();
  await p.goto(web.url);
 
  await expect(p.getByLabel('Posa-li títol al dia')).toHaveValue('Abans de reiniciar');
  await p.getByLabel('Posa-li títol al dia').fill('Escrit en mode avió');
  await p.waitForTimeout(600);
  await p.reload();
 
  await expect(p.getByLabel('Posa-li títol al dia')).toHaveValue('Escrit en mode avió');
  await c.close();
});

test('una versió nova espera el permís i no toca el diari', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Es prova en Chromium');
  const w = await new Web(web.dir).obri();
  await comIcona(context);
  await primerUs(page, w.url);
  await page.getByLabel('Posa-li títol al dia').fill('No em perdes');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  w.dir = compila('dos');
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByText('Hi ha una versió nova')).toBeVisible({ timeout: 15_000 });
  // Tancar i tornar a obrir no l'aplica: encara és la vella.
  await page.close();
  const p = await context.newPage();
  await p.goto(w.url);
  await expect(p.getByText('Hi ha una versió nova')).toBeVisible({ timeout: 15_000 });
  await p.getByRole('button', { name: 'Ajustos' }).click();
  await expect(p.getByText(/Versió .*-u$/)).toBeVisible();
  await p.getByRole('button', { name: 'Actualitzar' }).click();
 
  await expect(p.getByLabel('Posa-li títol al dia')).toHaveValue('No em perdes');
  await p.getByRole('button', { name: 'Ajustos' }).click();
  await expect(p.getByText(/Versió .*-dos$/)).toBeVisible();
  await expect(p.getByText('Hi ha una versió nova')).toHaveCount(0);
  w.tanca();
});
