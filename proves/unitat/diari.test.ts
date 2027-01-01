import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseIDB, BaseMemoria } from '../../src/nucli/base';
import { Diari, VersioNova, creaDiari, hiHaDiari } from '../../src/nucli/diari';
import { diaBuit, objectiusInicials } from '../../src/nucli/model';

let n = 0;
async function nou() {
  const nom = `prova-${n++}`;
  const base = new BaseIDB(nom);
  return { nom, base, diari: await creaDiari(base, objectiusInicials()) };
}
const dia = { ...diaBuit('2027-01-06'), frase: 'Paella a la vora del riu', barres: { anim: 71 } };

describe('guardat', () => {
  it('guarda, tanca i torna a obrir', async () => {
    const { nom, diari } = await nou();
    diari.guardaDia(dia);
    expect(await diari.buida()).toBe(true);
    const base = new BaseIDB(nom);
    expect(await hiHaDiari(base)).toBe(true);
    const altre = new Diari(base);
    expect(await altre.dia('2027-01-06')).toMatchObject({ frase: dia.frase, barres: { anim: 71 } });
    expect(await altre.dia('2027-01-07')).toBeUndefined();
    expect(await altre.llista('objectius')).toHaveLength(4);
  });
  it('si el guardat falla, el text no es perd i es pot tornar a provar', async () => {
    const base = new BaseMemoria();
    const d = await creaDiari(base, []);
    const be = base.posaRegistres.bind(base);
    base.posaRegistres = async () => { throw new Error('ple'); };
    d.guardaDia(dia);
    expect(await d.buida()).toBe(false);
    expect(await d.dia('2027-01-06')).toMatchObject({ frase: dia.frase });
    base.posaRegistres = be;
    expect(await d.buida()).toBe(true);
    expect(await new Diari(base).dia('2027-01-06')).toMatchObject({ frase: dia.frase });
  });
  it('un canvi fet mentre es guarda no es perd', async () => {
    const { diari, base } = await nou();
    diari.guardaDia({ ...dia, frase: 'u' });
    const p = diari.buida();
    diari.guardaDia({ ...dia, frase: 'dos' });
    await p; await diari.buida();
    expect((await new Diari(base).dia('2027-01-06'))?.frase).toBe('dos');
  });
  it('crear un diari no trepitja mai el que ja hi ha', async () => {
    const { base, diari } = await nou();
    diari.guardaDia(dia); await diari.buida();
    await expect(creaDiari(base, [])).rejects.toBeTruthy();
    expect(await new Diari(base).llista('objectius')).toHaveLength(4);
    expect(await new Diari(base).dia('2027-01-06')).toMatchObject({ frase: dia.frase });
  });
  it('no obri ni trepitja dades d’una versió més nova', async () => {
    const { base, diari } = await nou();
    await base.posaRegistres([['dia:2027-01-06', { v: 99, valor: dia }]]);
    await expect(diari.dia('2027-01-06')).rejects.toBeInstanceOf(VersioNova);
  });
  it('esborrar-ho tot ho deixa com el primer dia', async () => {
    const { base } = await nou();
    await base.esborraTot();
    expect(await hiHaDiari(base)).toBe(false);
  });
});

it('si iOS perd la connexió amb la base, la torna a obrir i guarda', async () => {
  const { base, diari } = await nou();
  const obri = IDBDatabase.prototype.transaction;
  let fallades = 1;
  IDBDatabase.prototype.transaction = function (...a) { if (fallades-- > 0) throw new DOMException('Connection to Indexed Database server lost', 'UnknownError'); return obri.apply(this, a); };
  diari.guardaDia(dia);
  const be = await diari.buida();
  IDBDatabase.prototype.transaction = obri;
  expect(be).toBe(true);
  expect(await new Diari(base).dia('2027-01-06')).toMatchObject({ frase: dia.frase });
});
