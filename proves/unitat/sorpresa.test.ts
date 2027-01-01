import { describe, expect, it } from 'vitest';
import dades from '../../src/dades/sorpreses.json';
import { suma } from '../../src/nucli/dates';
import { sorpresaDe } from '../../src/nucli/sorpresa';

describe('sorpresa', () => {
  it('cada dia de 2027 té la seua, per orde', () => {
    dades.dies.forEach((d, i) => { expect(d.dia).toBe(i + 1); expect(sorpresaDe(suma('2027-01-01', i))).toBe(d); });
    expect(sorpresaDe('2027-12-31')).toBe(dades.dies[364]);
  });
  it('abans de 2027 mostra la primera; després, la reserva i torna a començar', () => {
    expect(sorpresaDe('2026-12-31')).toBe(dades.dies[0]);
    expect(sorpresaDe('2028-01-01').paraula).toBe(dades.reserva.paraules[0]);
    expect(sorpresaDe(suma('2028-01-01', dades.reserva.preguntes.length)).pregunta).toBe(dades.dies[0].pregunta);
    for (let i = 0; i < 1200; i++) expect(sorpresaDe(suma('2028-01-01', i)).curiositat.titol).toBeTruthy();
  });
});
