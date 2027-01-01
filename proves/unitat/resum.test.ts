import { describe, expect, it } from 'vitest';
import { nomDia, rang, setmana } from '../../src/nucli/dates';
import { TRAMS, diaBuit, objectiusInicials, type Dia, type Puntual } from '../../src/nucli/model';
import { resumSetmana, setmanaResum, textAnim, textBons, textDies, textObjectius } from '../../src/nucli/resum';

const L = '2027-01-04';
const o = objectiusInicials();
const [E, M, Le] = o.map((x) => x.id);
const fes = (l: string, x: (Partial<Dia> | null)[]) => setmana(l).map((d, i) => (x[i] ? { ...diaBuit(d), ...x[i] } : undefined));
const marca = (...ids: string[]) => Object.fromEntries(ids.map((i) => [i, true]));

describe('resum de la setmana', () => {
  it('fa els comptes d’una setmana feta a mà', () => {
    const dies = fes(L, [
      { objectius: marca(M, E), barres: { anim: 60 } }, { objectius: marca(M), barres: { anim: 80 }, perQue: ' Dinar amb la colla ', frase: 'Bo' }, null,
      { objectius: marca(M, Le), barres: { anim: 10 } }, { text: 'sense ànim' }, null, null]);
    const abans = fes('2026-12-28', [{ barres: { anim: 30 } }, { barres: { anim: 30 } }, { barres: { anim: 30 } }]);
    const r = resumSetmana(L, dies, abans, o, []);
    expect(r.anotats).toBe(4);
    expect(r.objectius.map((x) => [x.nom, x.total])).toEqual([['Mobilitat', 3], ['Entrenament', 1], ['Lectura', 1], ['Poc mòbil', 0]]);
    expect(textObjectius(r)).toEqual({ titol: 'Mobilitat', text: '3 dies de 7. Entrenament i Lectura, 1 de 7. Poc mòbil, 0 de 7.' });
    expect(r.anim).toEqual({ mitjana: 50, dies: 3, abans: 30 }); // el dia sense ànim no compta com a zero
    expect(textAnim(r.anim!, TRAMS.anim)).toEqual({ titol: 'Normal', text: 'De mitjana, en 3 dies anotats. Més alt que la setmana anterior, que va ser baix.' });
    expect(r.millors).toEqual([{ data: '2027-01-05', anim: 80, frase: 'Bo', perQue: 'Dinar amb la colla' }]);
  });
  it('amb pocs dies no trau conclusions, i buida no falla', () => {
    const r = resumSetmana(L, fes(L, [{ barres: { anim: 90 } }, { barres: { anim: 10 } }]), [], o, []);
    expect(r).toMatchObject({ prou: false, anim: undefined, millors: [] });
    expect(textDies(r)).toContain('2 dels 7 dies. Amb tan pocs dies');
    const b = resumSetmana(L, fes(L, []), fes(L, []), [], []);
    expect(b.anotats).toBe(0);
    expect(textObjectius(b).titol).toBe('Cap objectiu marcat');
  });
  it('un zero d’ànim sí que compta, i els empats es diuen tots', () => {
    const r = resumSetmana(L, fes(L, [{ barres: { anim: 0 } }, { barres: { anim: 60 } }, { barres: { anim: 60 } }]), [], o, []);
    expect(r.anim?.mitjana).toBe(40);
    expect(r.millors.map((m) => nomDia(m.data))).toEqual(['dimarts 5', 'dimecres 6']);
  });
  it('compta els bons dies; sense contestar no és un no', () => {
    const r = resumSetmana(L, fes(L, [{ bonDia: true }, { bonDia: false }, { frase: 'x' }, { bonDia: true }]), [], o, []);
    expect(r.anotats).toBe(4);
    expect(r.bons).toEqual({ si: 2, no: 1 });
    expect(textBons(r.bons)).toEqual({ titol: '2 bons dies', text: 'I 1 dia vas dir que la veritat és que no.' });
    expect(textBons({ si: 1, no: 0 })).toEqual({ titol: '1 bon dia', text: 'I cap «la veritat és que no».' });
    expect(textBons({ si: 0, no: 3 })).toEqual({ titol: 'Cap «clar que sí»', text: '3 dies vas dir que la veritat és que no.' });
  });
  it('separa el que s’ha acabat del que queda', () => {
    const p: Puntual[] = [
      { id: '1', tipus: 'setmana', nom: 'Llibre', periode: L, fet: '2027-01-09' },
      { id: '2', tipus: 'mes', nom: 'Taula', periode: '2027-01', fet: '2027-01-10' },
      { id: '3', tipus: 'setmana', nom: 'Trasters', periode: '2026-12-28' },
      { id: '4', tipus: 'setmana', nom: 'Fet després', periode: L, fet: '2027-01-12' },
      { id: '5', tipus: 'setmana', nom: 'Arxivat', periode: L, arxivat: '2027-01-06' },
      { id: '6', tipus: 'setmana', nom: 'Futur', periode: '2027-01-11' },
      { id: '7', tipus: 'pla', nom: 'Pla' }];
    const r = resumSetmana(L, fes(L, []), [], o, p);
    expect(r.acabats.map((x) => x.nom)).toEqual(['Llibre', 'Taula']);
    expect(r.pendents).toEqual(['Trasters', 'Fet després']);
  });
  it('sap quina setmana toca i com es diu', () => {
    expect(setmanaResum('2027-01-09', '2027-01-09')).toBe('2026-12-28');
    expect(setmanaResum('2027-01-10', '2027-01-10')).toBe(L);
    expect(setmanaResum('2027-01-06', '2027-01-20')).toBe(L);
    expect(rang('2026-12-28', '2027-01-03')).toBe('Del 28 de desembre al 3 de gener');
    expect(rang('2027-02-01', '2027-02-07')).toBe('De l’1 al 7 de febrer');
    expect(rang('2027-04-05', '2027-04-11')).toBe('Del 5 a l’11 d’abril');
  });
});
