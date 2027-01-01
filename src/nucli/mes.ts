import { MESOS, dilluns, mesDe, nomDia, numMes, suma, type Data } from './dates';
import { anotat, objectiusDe, type Barra, type Dia, type Objectiu, type Puntual } from './model';
import { MINIM_DIES, comptaBons, llista, objectiusPuntuals } from './resum';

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
  objectius: { id: string; nom: string; dibuix: number; si: number; no: number }[];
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
    return { id: o.id, nom: o.nom, dibuix: o.dibuix, si, no: tocaven.length - si };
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

export const ultimDia = (d: Data) => { const x = diesMes(d); return x[x.length - 1]; };

export type ResumMes = ComptesMes & {
  prou: boolean;
  /** Els més fets (més d'un si empaten) i els altres, de més a menys. */
  primers: ComptesMes['objectius'];
  resta: ComptesMes['objectius'];
  abans?: { nom: string; comptes: ComptesMes };
  acabats: { nom: string; dia: Data }[];
  pendents: string[];
  frase?: { text: string; dia: Data };
  fotos: { id: string; dia: Data }[];
};

/** `dies` i `abans` són els dies d'este mes i de l'anterior, en orde. */
export function resumMes(d: Data, dies: (Dia | undefined)[], abans: (Dia | undefined)[], objectius: Objectiu[], puntuals: Puntual[]): ResumMes {
  const c = comptesMes(dies, objectius), a = comptesMes(abans, objectius);
  const orde = [...c.objectius].sort((x, y) => y.si - x.si), max = orde[0]?.si ?? 0;
  // Una frase del dia amb l'ànim més alt; si empaten, abans la d'un «clar que sí» i després la primera.
  const ambFrase = dies.filter((x): x is Dia => !!x?.frase.trim());
  const punts = (x: Dia) => (x.barres.anim ?? -1) + (x.bonDia ? 0.5 : 0);
  const triada = ambFrase.reduce<Dia | undefined>((m, x) => (!m || punts(x) > punts(m) ? x : m), undefined);
  return {
    ...c,
    prou: c.anotats >= MINIM_DIES,
    primers: max ? orde.filter((o) => o.si === max) : [],
    resta: orde.filter((o) => o.si < max || !max),
    abans: a.anotats >= MINIM_DIES ? { nom: MESOS[numMes(suma(primerDia(d), -1)) - 1], comptes: a } : undefined,
    ...objectiusPuntuals(puntuals, 'mes', primerDia(d), ultimDia(d)),
    frase: triada && { text: triada.frase.trim(), dia: triada.data },
    fotos: dies.flatMap((x) => (x?.fotoId ? [{ id: x.fotoId, dia: x.data }] : [])),
  };
}

const nDies = (n: number) => `${n} ${n === 1 ? 'dia' : 'dies'}`;
const en = (mes: string) => `En ${mes}`;

export function textObjectiuMes(r: ResumMes): { titol: string; text: string } {
  if (!r.primers.length) return { titol: 'Cap objectiu marcat', text: 'Este mes no n’has marcat cap.' };
  const p = r.primers[0], empat = r.primers.length > 1;
  const vell = !empat && r.abans?.comptes.objectius.find((o) => o.id === p.id);
  const resta = r.resta.map((o) => `${o.nom}, ${o.si}`).join('. ');
  return {
    titol: r.primers.length > 2 ? `${r.primers.length} empatats` : llista(r.primers.map((o) => o.nom)),
    text: [`${r.primers.length > 2 ? `${llista(r.primers.map((o) => o.nom))}: ` : ''}${nDies(p.si)}${empat ? ' cadascun' : ''}, de ${r.anotats} anotats.`,
      vell ? `${en(r.abans!.nom)}, ${vell.si} de ${r.abans!.comptes.anotats}.` : '', resta ? `${resta}.` : ''].filter(Boolean).join(' '),
  };
}

export function textParaula(p: ComptesMes['paraules']): { titol: string; text: string } {
  const primeres = p.filter((x) => x.dies === p[0].dies), segona = p[primeres.length];
  return {
    titol: primeres.length > 2 ? `${primeres.length} empatades` : llista(primeres.map((x) => x.nom)),
    text: `${primeres.length > 2 ? `${llista(primeres.map((x) => `«${x.nom}»`))}: ` : ''}${nDies(p[0].dies)}${primeres.length > 1 ? ' cadascuna' : ''}.${segona ? ` Després, «${segona.nom}», ${nDies(segona.dies)}.` : ''}`,
  };
}

/** Com a molt `n` fotos, repartides per tot el mes. */
export const reparteix = <T>(x: T[], n: number): T[] => (x.length <= n ? x : Array.from({ length: n }, (_, i) => x[Math.round((i * (x.length - 1)) / (n - 1))]));
export const textFrase = (f: { dia: Data }) => `La vas escriure ${nomDia(f.dia)}.`;
