import { describe, expect, it } from 'vitest';
import { anotat, arxiva, compta, diaBuit, migra, objectiusDe, objectiusInicials, plansDe, preguntaPerQue, puntualFet, puntualsDe, substituix, tram, type Puntual } from '../../src/nucli/model';

describe('model', () => {
  it('els trams de les barres són de vint en vint', () => {
    expect([0, 19, 20, 39, 40, 60, 79, 80, 99, 100].map(tram)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4, 4]);
  });
  it('un dia està anotat si té almenys una dada; un zero també ho és', () => {
    const d = diaBuit('2027-01-06');
    expect(anotat(undefined)).toBe(false);
    expect(anotat(d)).toBe(false);
    expect(anotat({ ...d, sorpresaVista: true, frase: '  ' })).toBe(false);
    expect(anotat({ ...d, barres: { anim: 0 } })).toBe(true);
    expect(anotat({ ...d, frase: 'Bon dia' })).toBe(true);
  });
  it('compta els dies fets, sense inventar-se els que falten', () => {
    const o = 'x';
    const fet = { ...diaBuit('2027-01-04'), objectius: { x: true } };
    expect(compta([fet, undefined, diaBuit('2027-01-06'), fet, undefined, undefined, undefined], o)).toBe(2);
  });
  it('tria la pregunta segons estrés i ànim', () => {
    expect(preguntaPerQue({ estres: 60, anim: 90 })).toContain('estrés');
    expect(preguntaPerQue({ estres: 59, anim: 60 })).toContain('sentir bé');
    expect(preguntaPerQue({})).toContain('sentir així');
  });
  it('canviar un objectiu no altera els dies passats', () => {
    const o = objectiusInicials();
    const nous = substituix(o, o[2].id, 'Dibuixar', '2027-02-10');
    const noms = (d: string, dia?: ReturnType<typeof diaBuit>) => objectiusDe(nous, d, dia).map((x) => x.nom);
    expect(noms('2027-02-09')).toEqual(['Entrenament', 'Mobilitat', 'Lectura', 'Poc mòbil']);
    expect(noms('2027-02-10')).toEqual(['Entrenament', 'Mobilitat', 'Dibuixar', 'Poc mòbil']);
    // Si eixe mateix dia ja s'havia marcat el vell, no desapareix.
    expect(noms('2027-02-10', { ...diaBuit('2027-02-10'), objectius: { [o[2].id]: true } })).toContain('Lectura');
  });
  it('els objectius de setmana i de mes tenen el seu període', () => {
    const t: Puntual[] = [
      { id: 's', tipus: 'setmana', nom: 'Acabar el llibre', periode: '2027-01-04' },
      { id: 'm', tipus: 'mes', nom: 'Fer la taula', periode: '2027-01' },
    ];
    const ids = (p: Puntual[], d: string) => puntualsDe(p, d).map((x) => x.id);
    expect(ids(t, '2027-01-10')).toEqual(['s', 'm']);
    expect(ids(t, '2027-01-03')).toEqual(['m']);
    expect(ids(t, '2027-02-01')).toEqual(['s', 'm']); // encara pendents
    const fet = [{ ...t[0], fet: '2027-01-12' }, t[1]];
    expect(ids(fet, '2027-01-13')).toEqual(['s', 'm']);
    expect(ids(fet, '2027-01-18')).toEqual(['m']);
    expect(puntualFet(fet[0], '2027-01-06')).toBe(false); // eixa setmana encara no estava fet
    expect(puntualFet(fet[0], '2027-01-12')).toBe(true);
    expect(ids(arxiva(t, 's', '2027-01-06'), '2027-01-06')).toEqual(['m']);
    expect(ids(arxiva(t, 's', '2027-01-06'), '2027-01-05')).toEqual(['s', 'm']);
  });
  it('un pla no apareix abans d’haver-lo creat', () => {
    const p: Puntual[] = [{ id: 'p', tipus: 'pla', nom: 'Sense pantalles', des: '2027-01-06' }];
    expect(plansDe(p, '2027-01-05')).toHaveLength(0);
    expect(plansDe(p, '2027-01-06')).toHaveLength(1);
  });
  it('les migracions s’apliquen per orde i no perden res', () => {
    const passos = [(_: string, v: unknown) => ({ ...(v as object), nou: 1 }), (_: string, v: unknown) => ({ ...(v as object), nou: 2, altre: true })];
    expect(migra('dia:x', { frase: 'a' }, 1, passos)).toEqual({ frase: 'a', nou: 2, altre: true });
    expect(migra('dia:x', { frase: 'a', nou: 5 }, 2, passos)).toEqual({ frase: 'a', nou: 2, altre: true });
    expect(migra('dia:x', { frase: 'a' }, 3, passos)).toEqual({ frase: 'a' });
  });
});
