import { dilluns, mesDe, suma, type Data } from './dates';
import { anotat, objectiusDe, type Barra, type Dia, type Objectiu } from './model';
import { comptaBons } from './resum';

export const BARRES: Barra[] = ['energia', 'son', 'digestio', 'anim', 'estres'];
export const primerDia = (d: Data): Data => `${d.slice(0, 7)}-01`;
/** Tots els dies del mes d'una data. */
export const diesMes = (d: Data): Data[] => {
  const x: Data[] = [];
  for (let k = primerDia(d); mesDe(k) === mesDe(d); k = suma(k, 1)) x.push(k);
  return x;
};
/** Els dilluns de totes les setmanes que tenen algun dia en el mes. */
export const setmanesMes = (d: Data): Data[] => [...new Set(diesMes(d).map(dilluns))];

export type ComptesMes = {
  anotats: number;
  bons: { si: number; no: number };
  objectius: { nom: string; dibuix: number; si: number; no: number }[];
  barres: Record<Barra, { mitjana: number; dies: number } | undefined>;
  paraules: { nom: string; dies: number }[];
};

/**
 * En un dia anotat, un objectiu sense marcar és un «no». Els dies sense anotar no compten,
 * ni els dies en què eixe objectiu encara no existia o ja estava arxivat.
 * La mitjana de cada barra només compta els dies en què s'ha anotat eixa barra.
 */
export function comptesMes(dies: (Dia | undefined)[], objectius: Objectiu[]): ComptesMes {
  const bons = dies.filter((d): d is Dia => anotat(d));
  const obj = [...objectius].sort((a, b) => a.orde - b.orde).map((o) => {
    const tocaven = bons.filter((d) => objectiusDe([o], d.data, d).length > 0);
    const si = tocaven.filter((d) => d.objectius[o.id]).length;
    return { nom: o.nom, dibuix: o.dibuix, si, no: tocaven.length - si };
  }).filter((o) => o.si + o.no > 0);
  const barres = Object.fromEntries(BARRES.map((b) => {
    const v = bons.map((d) => d.barres[b]).filter((x): x is number => x !== undefined);
    return [b, v.length ? { mitjana: v.reduce((x, y) => x + y, 0) / v.length, dies: v.length } : undefined];
  })) as ComptesMes['barres'];
  const compte = new Map<string, number>();
  for (const d of bons) for (const p of new Set(d.paraules)) compte.set(p, (compte.get(p) ?? 0) + 1);
  // L'orde és estable: en un empat, va davant la que es va triar abans.
  const paraules = [...compte].map(([nom, n]) => ({ nom, dies: n })).sort((a, b) => b.dies - a.dies);
  return { anotats: bons.length, bons: comptaBons(bons), objectius: obj, barres, paraules };
}
