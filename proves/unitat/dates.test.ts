import { describe, expect, it } from 'vitest';
import { avui, dataLlarga, diaSetmana, dilluns, setmana, suma } from '../../src/nucli/dates';

describe('dates', () => {
  it('escriu les dates en valencià', () => {
    expect(dataLlarga('2027-01-06')).toBe('Dimecres, 6 de gener');
    expect(dataLlarga('2027-04-01')).toBe('Dijous, 1 d’abril');
    expect(dataLlarga('2027-08-15')).toBe('Diumenge, 15 d’agost');
    expect(dataLlarga('2027-10-09')).toBe('Dissabte, 9 d’octubre');
  });
  it('usa el dia local, també prop de mitjanit', () => {
    expect(avui(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
    expect(avui(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
  it('la setmana va de dilluns a diumenge i creua el final d’any', () => {
    expect(setmana('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(dilluns('2027-01-03')).toBe('2026-12-28');
    expect(dilluns('2027-01-04')).toBe('2027-01-04');
  });
  it('no es perd en el canvi d’hora ni en final de mes', () => {
    expect(suma('2027-03-27', 1)).toBe('2027-03-28');
    expect(suma('2027-03-28', 1)).toBe('2027-03-29');
    expect(suma('2027-10-31', 1)).toBe('2027-11-01');
    expect(suma('2027-02-28', 1)).toBe('2027-03-01');
    expect(suma('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('passa tot 2027 dia a dia sense botar-ne cap', () => {
    let d = '2027-01-01';
    const vistos = new Set<string>();
    for (let i = 0; i < 365; i++) { vistos.add(d); const s = suma(d, 1); expect(diaSetmana(s)).toBe((diaSetmana(d) + 1) % 7); d = s; }
    expect(vistos.size).toBe(365);
    expect(d).toBe('2028-01-01');
  });
});
