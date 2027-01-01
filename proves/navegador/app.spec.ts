import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { Web, comIcona, compila, passaSorpresa, primerUs, visibilitat } from './ajuda';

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
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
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

test('la sorpresa ix una volta al dia i la pregunta rara en guardar', async ({ page, context }) => {
  await comIcona(context);
  await page.clock.install({ time: new Date('2027-01-01T12:00:00+01:00') });
  await page.goto(web.url);
  await page.getByRole('button', { name: 'Començar' }).click();
  await page.getByRole('button', { name: 'Toca per a vore la sorpresa' }).click();
  await expect(page.getByRole('heading', { name: 'Komorebi' })).toBeVisible();
  // Si es tanca a mitges, torna a eixir.
  await page.reload();
  await passaSorpresa(page);
  await expect(page.getByRole('button', { name: 'Guardar el dia' })).toBeDisabled();
  await expect(page.getByText('Si hui fora un plat')).toHaveCount(0);
  await page.getByLabel('Posa-li títol al dia').fill('Any nou');
  await page.getByRole('button', { name: 'Guardar el dia' }).click();
  await expect(page.getByRole('heading', { name: 'Si hui fora un plat, quin seria?' })).toBeVisible();
  await page.getByLabel('La teua resposta').fill('Un arròs al forn');
  await page.getByRole('button', { name: 'Guardar la resposta' }).click();
  await expect(page.getByRole('button', { name: /Un arròs al forn/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Posa-li títol al dia')).toHaveValue('Any nou');
  await expect(page.getByRole('button', { name: /Un arròs al forn/ })).toBeVisible();
  // Ja contestada, no torna a preguntar.
  await page.getByRole('button', { name: 'Guardar el dia' }).click();
  await expect(page.getByText('Dia guardat en este iPhone')).toBeVisible();
  await page.getByRole('button', { name: /La sorpresa de hui/ }).click();
  await page.getByRole('button', { name: 'Següent' }).click();
  await page.getByRole('button', { name: 'Tornar al dia' }).click();
  await page.clock.setSystemTime(new Date('2027-01-02T09:00:00+01:00'));
  await page.reload();
  await page.getByRole('button', { name: 'Toca per a vore la sorpresa' }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Komorebi');
});

test('còpia: fer-la, restaurar-la en una instal·lació buida i rebutjar les que no van bé', async ({ page, context, browser, contextOptions }) => {
  await comIcona(context);
  await context.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await primerUs(page, web.url);
  await page.getByLabel('Posa-li títol al dia').fill('El dia de la còpia');
  await page.getByRole('slider', { name: 'Ànim' }).press('End');
  await expect(page.getByText('Encara no has fet cap còpia.')).toBeVisible();
  await page.getByRole('button', { name: 'Fer una còpia' }).click();
  await page.getByLabel('Contrasenya', { exact: true }).fill('curta');
  await expect(page.getByText('Falten 7 caràcters')).toBeVisible();
  await page.getByLabel('Contrasenya', { exact: true }).fill('meló taula núvol gat');
  await page.getByLabel('Repetix-la').fill('meló taula núvol gat');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('1 dia anotat')).toBeVisible();
  const baixada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar la còpia' }).click();
  const d = await baixada;
  expect(d.suggestedFilename()).toMatch(/^com-va-aixo-\d{4}-\d{2}-\d{2}\.cva$/);
  const bytes = readFileSync(await d.path());
  expect(bytes.toString('latin1')).not.toContain('objectius');
  // Només compta com a feta si es confirma.
  await expect(page.getByText('Encara no has fet cap còpia.')).toBeVisible();
  await page.getByRole('button', { name: 'Sí, ja està guardada' }).click();
  await expect(page.getByText('L’última còpia és de hui.')).toBeVisible();

  const altre = await browser.newContext(contextOptions);
  await comIcona(altre);
  const p = await altre.newPage();
  await p.goto(web.url);
  await p.getByRole('button', { name: 'Ja tinc una còpia' }).click();
  const fitxer = (buffer: Buffer) => p.getByLabel('Fitxer de la còpia').setInputFiles({ name: 'a.cva', mimeType: 'application/octet-stream', buffer });
  const comprova = p.getByRole('button', { name: 'Comprovar la còpia' });
  await fitxer(bytes);
  await p.getByLabel('Contrasenya de la còpia').fill('una altra cosa');
  await comprova.click();
  await expect(p.getByText('Comprova la contrasenya')).toBeVisible();
  await p.getByLabel('Contrasenya de la còpia').fill('meló taula núvol gat');
  await fitxer(Buffer.from('açò és una foto'));
  await comprova.click();
  await expect(p.getByText('no és una còpia')).toBeVisible();
  await fitxer(bytes);
  await comprova.click();
  await expect(p.getByText('La còpia està bé')).toBeVisible();
  await p.getByRole('button', { name: 'Restaurar el diari' }).click();
  await expect(p.getByLabel('Posa-li títol al dia')).toHaveValue('El dia de la còpia');
  await expect(p.getByRole('slider', { name: 'Ànim' })).toHaveAttribute('aria-valuenow', '100');
  await p.reload();
  await expect(p.getByLabel('Posa-li títol al dia')).toHaveValue('El dia de la còpia');
  await altre.close();

  // Restaurar damunt d'un diari que ja té coses avisa i el substituïx.
  await page.getByRole('button', { name: 'Tancar' }).click();
  await page.getByLabel('Posa-li títol al dia').fill('Canviat després');
  await page.getByRole('button', { name: 'Ajustos' }).click();
  await page.getByRole('button', { name: 'Fer o restaurar una còpia' }).click();
  await page.getByRole('button', { name: 'Restaurar una còpia' }).click();
  await page.getByLabel('Fitxer de la còpia').setInputFiles({ name: 'a.cva', mimeType: 'application/octet-stream', buffer: bytes });
  await page.getByLabel('Contrasenya de la còpia').fill('meló taula núvol gat');
  await page.getByRole('button', { name: 'Comprovar la còpia' }).click();
  await expect(page.getByText('Substituirà el diari')).toBeVisible();
  await page.getByRole('button', { name: 'Substituir el diari' }).click();
  await expect(page.getByLabel('Posa-li títol al dia')).toHaveValue('El dia de la còpia');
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
  await passaSorpresa(page);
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
