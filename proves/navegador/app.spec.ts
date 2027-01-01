import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { Web, comIcona, compila, passaSorpresa, primerUs, visibilitat } from './ajuda';

let web: Web;
test.beforeAll(async () => { web = await new Web(compila('u')).obri(); });
test.afterAll(() => web.tanca());

const barra = (p: Page, n: string) => p.getByRole('slider', { name: n });

/** Omple dies inventats directament en la base. El primer porta una foto. */
const ompliMes = (p: Page, mes: string, quins: number[]) => p.evaluate(async ([mes, quins]) => {
  const l = document.createElement('canvas'); l.width = l.height = 40;
  const foto = await (await new Promise<Blob>((f) => l.toBlob((b) => f(b!), 'image/jpeg'))).arrayBuffer();
  await new Promise<void>((fet) => {
    const r = indexedDB.open('com-va-aixo');
    r.onsuccess = () => {
      const t = r.result.transaction(['registres', 'fotos'], 'readwrite'), m = t.objectStore('registres'), q = m.get('objectius');
      q.onsuccess = () => {
        const id = q.result.valor.map((o: { id: string }) => o.id);
        quins.forEach((n, i) => {
          const data = `${mes}-${String(n).padStart(2, '0')}`;
          if (!i) t.objectStore('fotos').put(foto, `foto-${mes}`);
          m.put({ v: 1, valor: { data, objectius: { [id[1]]: true }, plans: {}, barres: { anim: i ? 60 : 90, energia: 70, son: 50, digestio: 45 }, paraules: ['Del chill'], frase: `Frase del ${n}`, perQue: '', text: '', respostaPregunta: '', sorpresaVista: true, bonDia: i % 2 === 0, ...(i ? {} : { fotoId: `foto-${mes}` }), creat: '', modificat: `${data}T10:00:00Z` } }, `dia:${data}`);
        });
      };
      t.oncomplete = () => { r.result.close(); fet(); };
    };
  });
}, [mes, quins] as const);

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
  await page.getByLabel('El dia en una frase').fill('Paella a la vora del riu');
  await page.getByRole('button', { name: /Mobilitat/ }).click();
  await expect(page.getByRole('button', { name: /Mobilitat/ })).toContainText('1 de 7 esta setmana');
  await page.getByRole('button', { name: 'Afegir un pla' }).click();
  await page.getByLabel('Què vols fer?').fill('Sense pantalles');
  await page.getByLabel('Quan?').fill('Després de sopar');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await page.getByRole('button', { name: /Sense pantalles/ }).click();
  await barra(page, 'Ànim').press('End');
  await page.getByLabel('I això per què?').fill('Perquè sí');
  await barra(page, 'Estrés').press('ArrowUp');
  await barra(page, 'Son').press('Home');
  await barra(page, 'Energia').press('End');
  await page.getByRole('button', { name: 'Buidar energia' }).click();
  await page.getByRole('button', { name: 'Una altra' }).click();
  await page.getByLabel('Una paraula teua').fill('nostàlgic');
  await page.getByRole('button', { name: 'Afegir', exact: true }).click();
  await page.getByLabel('Conta’m algo').fill('Prova.');
  await visibilitat(page, 'hidden');
  await page.waitForTimeout(300);
  await page.close();

  const p2 = await context.newPage();
  await p2.goto(web.url);
  await expect(p2.getByLabel('El dia en una frase')).toHaveValue('Paella a la vora del riu');
  await expect(p2.getByRole('button', { name: /Mobilitat/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(p2.getByRole('button', { name: /Sense pantalles/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(barra(p2, 'Ànim')).toHaveAttribute('aria-valuenow', '100');
  await expect(barra(p2, 'Son')).toHaveAttribute('aria-valuenow', '0');
  await expect(barra(p2, 'Energia')).toHaveAttribute('aria-valuetext', 'Sense anotar');
  await expect(p2.getByRole('button', { name: 'Nostàlgic' })).toHaveAttribute('aria-pressed', 'true');
  await expect(p2.getByLabel('Conta’m algo')).toHaveValue('Prova.');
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
  await page.getByLabel('El dia en una frase').fill('Any nou');
  await page.getByRole('button', { name: 'Guardar el dia' }).click();
  await expect(page.getByRole('heading', { name: 'Si hui fora un plat, quin seria?' })).toBeVisible();
  await page.getByLabel('La teua resposta').fill('Un arròs al forn');
  await page.getByRole('button', { name: 'Guardar la resposta' }).click();
  await expect(page.getByRole('button', { name: /Un arròs al forn/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('Any nou');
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
  await primerUs(page, web.url);
  await page.getByLabel('El dia en una frase').fill('El dia de la còpia');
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
  await page.getByRole('button', { name: 'Baixar la còpia' }).click();
  const d = await baixada;
  expect(d.suggestedFilename()).toMatch(/^com-va-aixo-\d{4}-\d{2}-\d{2}\.cva$/);
  const bytes = readFileSync(await d.path());
  expect(bytes.toString('latin1')).not.toContain('objectius');
  // Només compta com a feta si es confirma.
  await expect(page.getByText('Encara no has fet cap còpia.')).toBeVisible();
  await page.getByRole('button', { name: 'Sí, hi és' }).click();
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
  await expect(p.getByLabel('El dia en una frase')).toHaveValue('El dia de la còpia');
  await expect(p.getByRole('slider', { name: 'Ànim' })).toHaveAttribute('aria-valuenow', '100');
  await p.reload();
  await expect(p.getByLabel('El dia en una frase')).toHaveValue('El dia de la còpia');
  await altre.close();

  // Restaurar damunt d'un diari que ja té coses avisa i el substituïx.
  await page.getByRole('button', { name: 'Tancar' }).click();
  await page.getByLabel('El dia en una frase').fill('Canviat després');
  await page.getByRole('button', { name: 'Ajustos' }).click();
  await page.getByRole('button', { name: 'Fer o restaurar una còpia' }).click();
  await page.getByRole('button', { name: 'Restaurar una còpia' }).click();
  await page.getByLabel('Fitxer de la còpia').setInputFiles({ name: 'a.cva', mimeType: 'application/octet-stream', buffer: bytes });
  await page.getByLabel('Contrasenya de la còpia').fill('meló taula núvol gat');
  await page.getByRole('button', { name: 'Comprovar la còpia' }).click();
  await expect(page.getByText('Substituirà el diari')).toBeVisible();
  await page.getByRole('button', { name: 'Substituir el diari' }).click();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('El dia de la còpia');
});

test('foto: es reduïx, perd la ubicació, va en la còpia i es pot llevar', async ({ page, context, browser, contextOptions }) => {
  await comIcona(context);
  await primerUs(page, web.url);
  const foto = async (color: string) => {
    const b = Buffer.from(await page.evaluate(async (c) => {
      const l = document.createElement('canvas'); l.width = 3000; l.height = 2000;
      const x = l.getContext('2d')!; x.fillStyle = c; x.fillRect(0, 0, 3000, 2000);
      const j = await new Promise<Blob>((f) => l.toBlob((z) => f(z!), 'image/jpeg'));
      return [...new Uint8Array(await j.arrayBuffer())];
    }, color));
    const dades = Buffer.from('Exif\0\0GPS-39.47N-0.37W');
    return Buffer.concat([b.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, dades.length + 2]), dades, b.subarray(2)]);
  };
  const puja = (n: string, buffer: Buffer, mimeType = 'image/jpeg') => page.getByLabel(n, { exact: true }).setInputFiles({ name: 'f.jpg', mimeType, buffer });
  const guardades = () => page.evaluate(() => new Promise<string[]>((f) => {
    const r = indexedDB.open('com-va-aixo');
    r.onsuccess = () => { const q = r.result.transaction('fotos').objectStore('fotos').getAll(); q.onsuccess = () => { r.result.close(); f(q.result.map((x: ArrayBuffer) => Array.from(new Uint8Array(x), (n) => String.fromCharCode(n)).join(''))); }; };
  }));
  await page.getByLabel('El dia en una frase').fill('Amb foto');
  await puja('Afegir una foto', Buffer.from('no és cap foto'));
  await expect(page.getByText('No s’ha pogut obrir eixa foto')).toBeVisible();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('Amb foto');
  const original = await foto('#c8281c');
  expect(original.toString('latin1')).toContain('GPS-39');
  await puja('Afegir una foto', original);
  const img = page.getByRole('img', { name: 'La foto del dia' });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1600, 1067]);
  const [a] = await guardades();
  expect(a).not.toContain('GPS-39'); expect(a).not.toContain('Exif');
  await puja('Canviar la foto', await foto('#1f4e9e'));
  await expect.poll(async () => { const g = await guardades(); return g.length === 1 && g[0] !== a; }).toBe(true);
  await page.reload();
  await expect(img).toBeVisible();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('Amb foto');

  await page.getByRole('button', { name: 'Fer una còpia' }).click();
  await page.getByLabel('Contrasenya', { exact: true }).fill('meló taula núvol gat');
  await page.getByLabel('Repetix-la').fill('meló taula núvol gat');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('i 1 foto')).toBeVisible();
  const baixada = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar la còpia' }).click();
  const buffer = readFileSync(await (await baixada).path());
  const altre = await browser.newContext(contextOptions);
  await comIcona(altre);
  const p = await altre.newPage();
  await p.goto(web.url);
  await p.getByRole('button', { name: 'Ja tinc una còpia' }).click();
  await p.getByLabel('Fitxer de la còpia').setInputFiles({ name: 'a.cva', mimeType: 'application/octet-stream', buffer });
  await p.getByLabel('Contrasenya de la còpia').fill('meló taula núvol gat');
  await p.getByRole('button', { name: 'Comprovar la còpia' }).click();
  await p.getByRole('button', { name: 'Restaurar el diari' }).click();
  await expect(p.getByRole('img', { name: 'La foto del dia' })).toBeVisible();
  await altre.close();

  await page.getByRole('button', { name: 'Tancar' }).click();
  await page.getByRole('button', { name: 'Llevar la foto' }).click();
  await page.getByRole('button', { name: 'Sí, llevar-la' }).click();
  await expect(page.getByLabel('Afegir una foto')).toBeAttached();
  await expect(img).toHaveCount(0);
  await expect.poll(async () => (await guardades()).length).toBe(0);
});

test('resum: ix el diumenge en guardar, avisa el dilluns i fa els comptes', async ({ page, context }) => {
  await comIcona(context);
  await page.clock.install({ time: new Date('2027-01-07T20:00:00+01:00') });
  await primerUs(page, web.url);
  const dia = async (data: string, anim: string, fets: RegExp[], perQue: string) => {
    await page.clock.setSystemTime(new Date(`${data}T20:00:00+01:00`));
    await page.reload();
    if (data !== '2027-01-07') await passaSorpresa(page);
    await page.getByRole('slider', { name: 'Ànim' }).press(anim);
    for (const f of fets) await page.getByRole('button', { name: f }).click();
    await page.getByLabel('I això per què?').fill(perQue);
    await page.getByRole('button', { name: anim === 'End' ? 'Clar que sí' : 'La veritat és que no' }).click();
    await page.waitForTimeout(400);
  };
  await dia('2027-01-07', 'ArrowUp', [/^Mobilitat/], 'res');
  await dia('2027-01-08', 'End', [/^Mobilitat/, /^Lectura/], 'He dormit com un tronc');
  await expect(page.getByText('Resum de la setmana')).toHaveCount(0);
  await dia('2027-01-10', 'ArrowUp', [/^Mobilitat/], 'diumenge');
  await page.getByRole('button', { name: 'Guardar el dia' }).click();
  await page.getByRole('button', { name: 'Hui no conteste' }).click();
  await expect(page.getByRole('heading', { name: 'Del 4 al 10 de gener' })).toBeVisible();
  await expect(page.getByText('Has anotat 3 dels 7 dies.')).toBeVisible();
  const seguent = page.getByRole('button', { name: 'Següent' });
  await seguent.click();
  await expect(page.getByRole('heading', { name: '1 bon dia' })).toBeVisible();
  await expect(page.getByText('I 2 dies vas dir que la veritat és que no.')).toBeVisible();
  await seguent.click();
  await expect(page.getByRole('heading', { name: 'Mobilitat' })).toBeVisible();
  await expect(page.getByText('3 dies de 7. Lectura, 1 de 7. Entrenament i Poc mòbil, 0 de 7.')).toBeVisible();
  await seguent.click();
  await expect(page.getByText('no hi ha prou dies per a comparar')).toBeVisible();
  await seguent.click();
  await expect(page.getByRole('heading', { name: 'Divendres 8' })).toBeVisible();
  await expect(page.getByText('«He dormit com un tronc»')).toBeVisible();
  await seguent.click();
  await page.getByLabel('Un objectiu per a la setmana').fill('Acabar el llibre');
  await page.getByRole('button', { name: 'Afegir' }).click();
  await page.getByRole('button', { name: 'Acabar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Què has fet hui?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Acabar el llibre/ })).toHaveCount(0); // és de la setmana que ve
  await page.waitForTimeout(400);
  // El dilluns ja està vist i no insistix, però es pot tornar a vore.
  await page.clock.setSystemTime(new Date('2027-01-11T09:00:00+01:00'));
  await page.reload(); await passaSorpresa(page);
  await expect(page.getByText('El resum de la setmana ja està')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Acabar el llibre/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Resum de la setmana.*Del 4 al 10/ })).toBeVisible();
  // El dilluns següent, sense haver-lo vist, avisa.
  await page.getByLabel('Conta’m algo').fill('un dia solt');
  await page.waitForTimeout(400);
  await page.clock.setSystemTime(new Date('2027-01-18T09:00:00+01:00'));
  await page.reload(); await passaSorpresa(page);
  await page.getByRole('button', { name: 'Vore el resum' }).click();
  await expect(page.getByText('no es poden traure conclusions')).toBeVisible();
  await seguent.click();
  await expect(page.getByText('Encara no està fet.')).toBeVisible();
  await seguent.click();
  await expect(page.getByRole('heading', { name: 'Què vols acabar esta setmana?' })).toBeVisible();
});

test('mes: mosaic, comptes, canvi de mes i obrir un dia', async ({ page, context }) => {
  await comIcona(context);
  await page.clock.install({ time: new Date('2027-02-03T20:00:00+01:00') });
  await primerUs(page, web.url);
  await page.evaluate(() => new Promise<void>((fet) => {
    const r = indexedDB.open('com-va-aixo');
    r.onsuccess = () => {
      const t = r.result.transaction('registres', 'readwrite'), m = t.objectStore('registres'), q = m.get('objectius');
      q.onsuccess = () => {
        const id = q.result.valor.map((o: { id: string }) => o.id);
        const dia = (data: string, x: object) => m.put({ v: 1, valor: { data, objectius: {}, plans: {}, barres: {}, paraules: [], frase: '', perQue: '', text: '', respostaPregunta: '', sorpresaVista: true, creat: '', modificat: '2027-01-20T10:00:00Z', ...x } }, `dia:${data}`);
        dia('2027-01-04', { objectius: { [id[1]]: true }, barres: { anim: 90, son: 20 }, paraules: ['Del chill'], frase: 'Un dilluns rodó' });
        dia('2027-01-05', { objectius: { [id[1]]: true, [id[0]]: true }, barres: { anim: 70 }, paraules: ['Del chill', 'De categoria'] });
        dia('2027-01-20', { text: 'només text' });
      };
      t.oncomplete = () => { r.result.close(); fet(); };
    };
  }));
  await page.reload();
  await page.getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Febrer' })).toBeVisible();
  await expect(page.getByText('Cap dia pintat encara')).toBeVisible();
  await expect(page.getByRole('button', { name: '4 de febrer, encara no ha arribat', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Anar a març' })).toBeDisabled();
  await page.getByRole('button', { name: 'Anar a gener' }).click();
  await expect(page.getByRole('heading', { name: 'Gener' })).toBeVisible();
  await expect(page.getByText('3 dies pintats')).toBeVisible();
  await expect(page.locator('.mosaic > button')).toHaveCount(31);
  await expect(page.getByRole('button', { name: '20 de gener, anotat, sense l’ànim', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.objmes').nth(0)).toContainText('1 sí, 2 no');
  await expect(page.locator('.objmes').nth(1)).toContainText('2 sí, 1 no');
  await expect(page.locator('.mitjanes')).toContainText('ÀnimMolt bo');
  await expect(page.locator('.mitjanes')).toContainText('EstrésSense anotar');
  await expect(page.locator('.linia', { hasText: 'Del chill' })).toContainText('2 dies');
  await page.getByRole('button', { name: '4 de gener, ànim molt bo', exact: true }).click();
  await expect(page.getByText('Un dilluns rodó')).toBeVisible();
  await page.getByRole('button', { name: 'Del 4 al 10 de gener' }).click();
  await page.getByRole('button', { name: 'Tancar' }).click();
  await page.getByRole('button', { name: '6 de gener, sense anotar', exact: true }).click();
  await page.getByRole('button', { name: 'Omplir este dia' }).click();
  await expect(page.getByRole('heading', { name: 'Dimecres, 6 de gener' })).toBeVisible();
  await page.getByLabel('El dia en una frase').fill('Reis');
  const no = page.getByRole('button', { name: 'La veritat és que no' }), si = page.getByRole('button', { name: 'Clar que sí' });
  await no.click(); await no.click();
  await expect(no).toHaveAttribute('aria-pressed', 'false'); // es pot desmarcar
  await no.click(); await si.click();
  await expect(no).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(page.getByText('4 dies pintats')).toBeVisible();
  await expect(page.locator('.bons')).toContainText('1Clar que sí0La veritat és que no');
  await expect(page.getByText('Reis')).toBeVisible();
  await page.getByRole('button', { name: 'Hui', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dimecres, 3 de febrer' })).toBeVisible();
});

test('resum del mes: l’últim dia, darrere del de la setmana, i avís el mes següent', async ({ page, context }) => {
  await comIcona(context);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date('2027-01-31T20:00:00+01:00') }); // diumenge i últim dia
  await primerUs(page, web.url);
  await ompliMes(page, '2027-01', [4, 5, 12, 20, 29]);
  await page.reload();
  await page.getByRole('button', { name: 'Mes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resum de gener' })).toBeVisible();
  await page.getByRole('button', { name: 'Hui', exact: true }).click();
  await page.getByLabel('Conta’m algo').fill('final de mes');
  await page.getByRole('button', { name: 'Guardar el dia' }).click();
  await page.getByRole('button', { name: 'Hui no conteste' }).click();
  await expect(page.getByRole('heading', { name: 'Del 25 al 31 de gener' })).toBeVisible();
  await page.getByRole('button', { name: 'Tancar' }).click();
  const seguent = page.getByRole('button', { name: 'Següent' });
  const veu = async (titol: string, text?: string) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titol);
    if (text) await expect(page.getByText(text)).toBeVisible();
    await seguent.click();
  };
  await veu('Gener', 'Has anotat 6 dels 31 dies.');
  await veu('3 bons dies', 'I 2 dies vas dir que la veritat és que no.');
  await veu('Mobilitat', '5 dies, de 6 anotats.');
  await veu('Del chill', '5 dies.');
  await expect(page.locator('.trio')).toHaveText('EnergiaBonaSonRegularDigestióNormal');
  await veu('El cos');
  await veu('Bo', 'Del mes anterior no hi ha prou dies per a comparar.');
  await expect(page.getByRole('img', { name: 'La foto de dilluns 4' })).toBeVisible();
  await veu('1 foto');
  await veu('«Frase del 4»', 'La vas escriure dilluns 4.');
  await page.getByLabel('Un objectiu per al mes').fill('Fer la taula');
  await page.getByRole('button', { name: 'Afegir' }).click();
  await page.getByRole('button', { name: 'Acabar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Què has fet hui?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Fer la taula/ })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.clock.setSystemTime(new Date('2027-02-01T09:00:00+01:00'));
  await page.reload(); await passaSorpresa(page);
  await expect(page.getByRole('button', { name: /Fer la taula/ })).toBeVisible();
  await expect(page.getByText('El resum de gener ja està')).toHaveCount(0); // ja vist
  // Febrer no es mira fins a març: llavors avisa.
  await ompliMes(page, '2027-02', [3, 4, 5]);
  await page.clock.setSystemTime(new Date('2027-03-02T09:00:00+01:00'));
  await page.reload(); await passaSorpresa(page);
  await expect(page.getByText('El resum de febrer ja està')).toBeVisible();
  await page.getByRole('button', { name: 'Vore el resum del mes' }).click();
  await veu('Febrer', 'Has anotat 3 dels 28 dies.');
  await page.getByRole('button', { name: 'Tancar' }).click();
  await expect(page.getByText('El resum de febrer ja està')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('es pot omplir ahir però no demà', async ({ page, context }) => {
  await comIcona(context);
  await primerUs(page, web.url);
  await expect(page.getByRole('button', { name: 'Dia de després' })).toBeDisabled();
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByRole('heading', { name: 'Què vas fer?' })).toBeVisible();
  await page.getByLabel('El dia en una frase').fill('Ahir');
  await page.getByRole('button', { name: 'Hui', exact: true }).click();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('');
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByLabel('El dia en una frase')).toHaveValue('Ahir');
});

test('si passa la mitjanit en segon pla, en tornar mostra el dia nou i conserva el vell', async ({ page, context }) => {
  await comIcona(context);
  await page.clock.install({ time: new Date('2027-01-06T23:50:00+01:00') });
  await primerUs(page, web.url);
  await expect(page.getByRole('heading', { name: 'Dimecres, 6 de gener' })).toBeVisible();
  await page.getByLabel('Conta’m algo').fill('a mig escriure');
  await visibilitat(page, 'hidden');
  await page.clock.fastForward(20 * 60_000);
  await visibilitat(page, 'visible');
  await passaSorpresa(page);
  await expect(page.getByRole('heading', { name: 'Dijous, 7 de gener' })).toBeVisible();
  await expect(page.getByLabel('Conta’m algo')).toHaveValue('');
  await page.getByRole('button', { name: 'Dia d’abans' }).click();
  await expect(page.getByLabel('Conta’m algo')).toHaveValue('a mig escriure');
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
  await p.getByLabel('El dia en una frase').fill('Abans de reiniciar');
  await p.waitForFunction(async () => (await (await caches.open('com-va-aixo:dibuixos')).keys()).length === 36);
  await p.waitForTimeout(600);
  await c.close();

  c = await playwright.chromium.launchPersistentContext(dir, { ...contextOptions, ...launchOptions });
  await comIcona(c);
  await c.setOffline(true);
  p = await c.newPage();
  await p.goto(web.url);
 
  await expect(p.getByLabel('El dia en una frase')).toHaveValue('Abans de reiniciar');
  await p.getByLabel('El dia en una frase').fill('Escrit en mode avió');
  await p.waitForTimeout(600);
  await p.reload();
 
  await expect(p.getByLabel('El dia en una frase')).toHaveValue('Escrit en mode avió');
  await c.close();
});

test('una versió nova espera el permís i no toca el diari', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Es prova en Chromium');
  const w = await new Web(web.dir).obri();
  await comIcona(context);
  await primerUs(page, w.url);
  await page.getByLabel('El dia en una frase').fill('No em perdes');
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
 
  await expect(p.getByLabel('El dia en una frase')).toHaveValue('No em perdes');
  await p.getByRole('button', { name: 'Ajustos' }).click();
  await expect(p.getByText(/Versió .*-dos$/)).toBeVisible();
  await expect(p.getByText('Hi ha una versió nova')).toHaveCount(0);
  w.tanca();
});
