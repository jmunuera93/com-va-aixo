import { describe, expect, it } from 'vitest';
import colors from '../../src/dades/mesos.json';
import { comptesMes, diesMes, reparteix, resumMes, setmanesMes, textObjectiuMes, textParaula } from '../../src/nucli/mes';
import { MESOS } from '../../src/nucli/dates';
import { diaBuit, objectiusInicials, substituix, type Dia } from '../../src/nucli/model';

describe('mes', () => {
  it('sap els dies de cada mes, també en un any de traspàs', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => diesMes(`2027-${String(m).padStart(2, '0')}-15`).length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(diesMes('2028-02-01')).toHaveLength(29);
    expect(setmanesMes('2027-01-15')).toEqual(['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
    expect(setmanesMes('2027-02-15')).toEqual(['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22']);
  });
  it('fa els comptes d’un mes fet a mà', () => {
    const o = objectiusInicials();
    const [E, M, L] = o.map((x) => x.id);
    const nous = substituix(o, L, 'Dibuixar', '2027-01-11'); // l'11 canvia un objectiu
    const D = nous.find((x) => x.nom === 'Dibuixar')!.id;
    const dia = (n: number, x: Partial<Dia>): Dia => ({ ...diaBuit(`2027-01-${String(n).padStart(2, '0')}`), ...x });
    const r = comptesMes([
      dia(4, { objectius: { [E]: true, [L]: true }, barres: { anim: 0, energia: 50 }, paraules: ['Del chill'] }),
      undefined,
      dia(6, { sorpresaVista: true }), // obert però sense anotar res: no compta
      dia(7, { bonDia: false, barres: { anim: 100 }, paraules: ['De categoria', 'Del chill'] }),
      dia(12, { objectius: { [M]: true, [D]: true }, frase: 'x', paraules: ['No em queixe'] }),
    ], nous);
    expect(r.anotats).toBe(3);
    expect(r.bons).toEqual({ si: 0, no: 1 });
    expect(r.objectius.map((x) => [x.nom, x.si, x.no])).toEqual([['Entrenament', 1, 2], ['Mobilitat', 1, 2], ['Lectura', 1, 1], ['Dibuixar', 1, 0], ['Poc mòbil', 0, 3]]);
    expect(r.barres).toEqual({ anim: { mitjana: 50, dies: 2 }, energia: { mitjana: 50, dies: 1 }, son: undefined, digestio: undefined, estres: undefined });
    expect(r.paraules).toEqual([{ nom: 'Del chill', dies: 2 }, { nom: 'De categoria', dies: 1 }, { nom: 'No em queixe', dies: 1 }]);
  });
  it('un mes buit no s’inventa res', () => {
    expect(comptesMes(Array(31).fill(undefined), objectiusInicials())).toMatchObject({ anotats: 0, objectius: [], paraules: [], barres: { anim: undefined } });
  });
  it('hi ha dotze paletes, una per mes i en orde', () => {
    expect(colors.map((c) => [c.mes, c.nom.toLowerCase(), c.colors.length])).toEqual(MESOS.map((n, i) => [i + 1, n, 5]));
  });
});

describe('resum del mes', () => {
  const o = objectiusInicials();
  const [E, M, L] = o.map((x) => x.id);
  const marca = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, true]));
  const fes = (mes: string, x: Record<number, Partial<Dia>>) => diesMes(`${mes}-01`).map((d) => (x[Number(d.slice(8))] ? { ...diaBuit(d), ...x[Number(d.slice(8))] } : undefined));
  it('fa els comptes i compara amb el mes anterior', () => {
    const gener = fes('2027-01', { 1: { objectius: marca(M) }, 2: { objectius: marca(M) }, 3: { objectius: marca(E) }, 9: { text: 'x' } });
    const febrer = fes('2027-02', {
      1: { objectius: marca(M, E), barres: { anim: 80 }, frase: 'Primera', paraules: ['Del chill'], fotoId: 'f1' },
      2: { objectius: marca(M), barres: { anim: 80 }, frase: ' Bona ', bonDia: true, paraules: ['Del chill', 'De categoria'] },
      3: { objectius: marca(M), barres: { anim: 20 }, frase: 'Roïna', bonDia: false, fotoId: 'f3' } });
    const r = resumMes('2027-02-01', febrer, gener, o, [
      { id: '1', tipus: 'mes', nom: 'Taula', periode: '2027-02', fet: '2027-02-28' }, { id: '2', tipus: 'mes', nom: 'Trasters', periode: '2027-01' },
      { id: '3', tipus: 'mes', nom: 'Futur', periode: '2027-03' }, { id: '4', tipus: 'setmana', nom: 'Llibre', periode: '2027-02-01', fet: '2027-02-03' }, { id: '5', tipus: 'setmana', nom: 'Setmanal pendent', periode: '2027-02-08' }]);
    expect(textObjectiuMes(r)).toEqual({ titol: 'Mobilitat', text: '3 dies, de 3 anotats. En gener, 2 de 4. Entrenament, 1. Lectura, 0. Poc mòbil, 0.' });
    expect(textParaula(r.paraules)).toEqual({ titol: 'Del chill', text: '2 dies. Després, «De categoria», 1 dia.' });
    expect(r.frase).toEqual({ text: 'Bona', dia: '2027-02-02' }); // mateix ànim, però va dir «clar que sí»
    expect(r.fotos).toEqual([{ id: 'f1', dia: '2027-02-01' }, { id: 'f3', dia: '2027-02-03' }]);
    expect(r.acabats.map((x) => x.nom)).toEqual(['Llibre', 'Taula']);
    expect(r.pendents).toEqual(['Trasters']);
    expect(r.bons).toEqual({ si: 1, no: 1 });
  });
  it('mig buit i buit: ni conclusions ni errors', () => {
    const r = resumMes('2027-02-01', fes('2027-02', { 5: { objectius: marca(L) } }), fes('2027-01', { 1: { frase: 'x' } }), o, []);
    expect(r).toMatchObject({ prou: false, anotats: 1, abans: undefined, frase: undefined, fotos: [] });
    const b = resumMes('2027-02-01', fes('2027-02', {}), [], [], []);
    expect(b).toMatchObject({ prou: false, anotats: 0, primers: [], acabats: [], pendents: [] });
    expect(textObjectiuMes(b).titol).toBe('Cap objectiu marcat');
  });
  it('els empats es diuen', () => {
    const r = resumMes('2027-02-01', fes('2027-02', { 1: { objectius: marca(M, E, L) }, 2: { objectius: marca(M, E, L) }, 3: { frase: 'x' } }), [], o, []);
    expect(textObjectiuMes(r)).toEqual({ titol: '3 empatats', text: 'Entrenament, Mobilitat i Lectura: 2 dies cadascun, de 3 anotats. Poc mòbil, 0.' });
    expect(textParaula([{ nom: 'A', dies: 2 }, { nom: 'B', dies: 2 }])).toEqual({ titol: 'A i B', text: '2 dies cadascuna.' });
  });
  it('reparteix les fotos per tot el mes', () => {
    const x = Array.from({ length: 31 }, (_, i) => i);
    expect(reparteix(x, 9)).toEqual([0, 4, 8, 11, 15, 19, 23, 26, 30]);
    expect(reparteix([1, 2], 9)).toEqual([1, 2]);
  });
});
