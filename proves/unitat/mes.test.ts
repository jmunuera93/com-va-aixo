import { describe, expect, it } from 'vitest';
import colors from '../../src/dades/mesos.json';
import { comptesMes, diesMes, setmanesMes } from '../../src/nucli/mes';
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
