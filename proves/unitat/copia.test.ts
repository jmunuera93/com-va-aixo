import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseIDB, type Registre } from '../../src/nucli/base';
import { fesCopia, obriCopia, restaura } from '../../src/nucli/copia';
import { suma } from '../../src/nucli/dates';
import { Diari, creaDiari } from '../../src/nucli/diari';
import { diaBuit, objectiusInicials } from '../../src/nucli/model';

const C = 'quatre paraules ben soltes', IT = 1000;
let n = 0;
async function any(dies = 365) {
  const base = new BaseIDB(`copia-${n++}`);
  const d = await creaDiari(base, objectiusInicials());
  for (let i = 0; i < dies; i++) d.guardaDia({ ...diaBuit(suma('2027-01-01', i)), frase: `Dia ${i} · àéíòú l·l ☀`, text: 'x'.repeat(300), barres: { anim: i % 101, son: 0 } });
  d.guardaLlista('paraules', ['Nostàlgic']);
  d.guardaCopia({ contrasenya: C });
  await d.buida();
  return base;
}
const ordena = (r: [string, Registre][]) => r.filter(([id]) => id !== 'copia').sort(([a], [b]) => (a < b ? -1 : 1));

describe('còpia', () => {
  it('un any sencer es restaura en una instal·lació buida i tot és igual', async () => {
    const base = await any();
    const { fitxer, resum } = await fesCopia(base, C, IT);
    expect(resum).toMatchObject({ dies: 365, primer: '2027-01-01', ultim: '2027-12-31' });
    const nova = new BaseIDB(`copia-${n++}`);
    const c = await obriCopia(fitxer, C);
    expect(c.registres.some(([id]) => id === 'copia')).toBe(false); // la contrasenya no ix mai
    await restaura(nova, c, { contrasenya: C });
    expect(ordena(await nova.tots())).toEqual(ordena(await base.tots()));
  });
  it('no deixa vore res sense la contrasenya', async () => {
    const { fitxer } = await fesCopia(await any(3), C, IT);
    const cru = Buffer.from(await fitxer.arrayBuffer()).toString('latin1');
    for (const t of ['Dia 0', '2027-01', 'Nost', 'objectius', C]) expect(cru).not.toContain(t);
    await expect(obriCopia(fitxer, 'una altra contrasenya')).rejects.toThrow('contrasenya');
  });
  it('dos còpies iguals no comparteixen clau', async () => {
    const base = await any(1);
    const [a, b] = await Promise.all([1, 2].map(async () => Buffer.from(await (await fesCopia(base, C, IT)).fitxer.arrayBuffer()).subarray(-60).toString('hex')));
    expect(a).not.toBe(b);
  });
  it('rebutja un fitxer tallat, allargat, tocat o amb els blocs canviats d’orde', async () => {
    const b = new Uint8Array(await (await fesCopia(await any(250), C, IT)).fitxer.arrayBuffer());
    const v = new DataView(b.buffer);
    const inicis: number[] = [];
    for (let p = 8 + v.getUint32(4); p < b.length; p += 4 + v.getUint32(p)) inicis.push(p);
    expect(inicis.length).toBeGreaterThanOrEqual(4);
    const mal = [
      b.slice(0, inicis.at(-1)), b.slice(0, b.length - 7), b.slice(0, 5), new Uint8Array(0),
      new Uint8Array([...b, 0, 0, 0, 1, 9]),
      new Uint8Array([...b.slice(0, inicis[1]), ...b.slice(inicis[2], inicis[3]), ...b.slice(inicis[1], inicis[2]), ...b.slice(inicis[3])]),
      ...[2, 12, 30, inicis[0] + 9, inicis[2] + 50, b.length - 1].map((i) => { const x = b.slice(); x[i] ^= 1; return x; }),
    ];
    for (const x of mal) await expect(obriCopia(new Blob([x]), C)).rejects.toThrow();
  });
  it('si falla a mitjan restauració, el diari d’abans queda intacte', async () => {
    const base = await any(5);
    const abans = await base.tots();
    const c = await obriCopia((await fesCopia(await any(2), C, IT)).fitxer, C);
    c.registres.push(['dia:2027-05-05', { v: 1, valor: () => 'no es pot guardar' }]);
    await expect(restaura(base, c, {})).rejects.toBeTruthy();
    expect(await base.tots()).toEqual(abans);
  });
  it('un diari tancat després de restaurar no torna a escriure', async () => {
    const base = await any(1);
    const d = new Diari(base);
    d.guardaDia({ ...diaBuit('2027-01-01'), frase: 'vell' });
    d.oblida();
    expect(await d.buida()).toBe(true);
    expect((await new Diari(base).dia('2027-01-01'))?.frase).toContain('Dia 0');
  });
});

describe('còpia amb fotos', () => {
  const foto = (k: number, mida: number) => { const b = new Uint8Array(mida); for (let i = 0; i < mida; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(mida, i + 65536))); b[0] = k; return b.buffer; };
  const ambFotos = async (quantes: number, mida: number) => {
    const base = await any(quantes);
    const d = new Diari(base);
    for (let i = 0; i < quantes; i++) await d.posaFoto(suma('2027-01-01', i), foto(i, mida));
    return base;
  };
  it('un any amb 365 fotos de 300 KB es fa i es restaura igual', async () => {
    const base = await ambFotos(365, 300_000);
    await base.posaFoto('orfe', foto(1, 10)); // una foto sense dia no va en la còpia
    const { fitxer, resum } = await fesCopia(base, C, IT);
    expect(resum).toMatchObject({ dies: 365, fotos: 365 });
    const nova = new BaseIDB(`copia-${n++}`);
    await restaura(nova, await obriCopia(fitxer, C), {});
    const ids = await nova.idsFotos();
    expect(ids).toHaveLength(365);
    for (const id of ids) expect(Buffer.compare(Buffer.from((await nova.foto(id))!), Buffer.from((await base.foto(id))!))).toBe(0);
  }, 60_000);
  it('restaurar lleva les fotos d’abans, i si falla les conserva', async () => {
    const base = await ambFotos(3, 1000);
    const abans = { r: await base.tots(), f: await base.idsFotos() };
    const c = await obriCopia((await fesCopia(await ambFotos(2, 1000), C, IT)).fitxer, C);
    await expect(restaura(base, { ...c, registres: [...c.registres, ['dia:2027-05-05', { v: 1, valor: () => 0 }]] }, {})).rejects.toBeTruthy();
    expect({ r: await base.tots(), f: await base.idsFotos() }).toEqual(abans);
    await restaura(base, c, {});
    expect((await base.idsFotos()).sort()).toEqual(c.fotos.map(([id]) => id).sort());
  });
  it('si falla el guardat de la foto, el text del dia continua', async () => {
    const base = await any(1);
    const d = new Diari(base);
    base.posaFoto = async () => { throw new DOMException('ple', 'QuotaExceededError'); };
    await expect(d.posaFoto('2027-01-01', foto(1, 10))).rejects.toBeTruthy();
    expect(await d.dia('2027-01-01')).toMatchObject({ frase: expect.stringContaining('Dia 0') });
    expect((await d.dia('2027-01-01'))?.fotoId).toBeUndefined();
  });
});

it('obri la base de la versió anterior sense perdre res', async () => {
  const nom = `vella-${n++}`;
  const dia = { ...diaBuit('2027-01-01'), frase: 'Escrit amb la 0.3.1', paraules: ['Tranquil'] };
  await new Promise<void>((be) => {
    const r = indexedDB.open(nom, 1);
    r.onupgradeneeded = () => { const m = r.result.createObjectStore('registres'); m.put({ v: 1, valor: objectiusInicials() }, 'objectius'); m.put({ v: 1, valor: dia }, 'dia:2027-01-01'); };
    r.onsuccess = () => { r.result.close(); be(); };
  });
  const d = new Diari(new BaseIDB(nom));
  expect(await d.dia('2027-01-01')).toEqual(dia);
  await d.posaFoto('2027-01-01', new ArrayBuffer(8));
  expect(await d.dia('2027-01-01')).toMatchObject({ frase: 'Escrit amb la 0.3.1', paraules: ['Tranquil'], fotoId: expect.any(String) });
});
