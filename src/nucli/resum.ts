import { diaSetmana, dilluns, nomDia, setmana, suma, type Data } from './dates';
import { anotat, objectiusDe, tram, type Dia, type Objectiu, type Puntual } from './model';

/** Amb menys dies que estos, el resum diu el que hi ha i no trau conclusions. */
export const MINIM_DIES = 3;
/** Una diferència més menuda que esta (sobre 100) es conta com a «pràcticament igual». */
const IGUAL = 5;

export const llista = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} i ${x[x.length - 1]}`);

/** La setmana que es pot resumir des d'un dia: la seua si ja és diumenge o ha passat; si no, l'anterior. */
export const setmanaResum = (d: Data, hui: Data) => { const l = dilluns(d); return suma(l, 6) <= hui ? l : suma(l, -7); };

export type ResumSetmana = {
  dies: { data: Data; anotat: boolean; anim?: number; bonDia?: boolean }[];
  anotats: number;
  prou: boolean;
  /** Ordenats del més fet al menys fet. */
  objectius: { nom: string; dibuix: number; fets: boolean[]; total: number }[];
  acabats: { nom: string; dia: Data }[];
  pendents: string[];
  /** Només els dies contestats. */
  bons: { si: number; no: number };
  anim?: { mitjana: number; dies: number; abans?: number };
  millors: { data: Data; anim: number; frase: string; perQue: string }[];
};

export const comptaBons = (dies: (Dia | undefined)[]) => ({ si: dies.filter((d) => d?.bonDia === true).length, no: dies.filter((d) => d?.bonDia === false).length });

const mitjana = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const anims = (dies: (Dia | undefined)[]) => dies.map((d) => d?.barres.anim).filter((v): v is number => v !== undefined);

/** Tot el que es va acabar entre dos dies, i els objectius de setmana (o de mes) que quedaven sense fer. */
export function objectiusPuntuals(puntuals: Puntual[], tipus: 'setmana' | 'mes', des: Data, fi: Data) {
  const acabats = puntuals.filter((p) => p.tipus !== 'pla' && p.fet && p.fet >= des && p.fet <= fi).sort((a, b) => a.fet!.localeCompare(b.fet!)).map((p) => ({ nom: p.nom, dia: p.fet! }));
  const pendents = puntuals.filter((p) => p.tipus === tipus && p.periode! <= (tipus === 'mes' ? des.slice(0, 7) : des) && !(p.fet && p.fet <= fi) && !(p.arxivat && p.arxivat <= fi)).map((p) => p.nom);
  return { acabats, pendents };
}

export function resumSetmana(l: Data, dies: (Dia | undefined)[], abans: (Dia | undefined)[], objectius: Objectiu[], puntuals: Puntual[]): ResumSetmana {
  const dates = setmana(l), fi = dates[6];
  const anotats = dies.filter((d) => anotat(d)).length;
  const prou = anotats >= MINIM_DIES;

  const tocaven = objectius.filter((o) => dates.some((d, i) => objectiusDe([o], d, dies[i]).length > 0)).sort((a, b) => a.orde - b.orde);
  const obj = tocaven.map((o) => { const fets = dies.map((d) => !!d?.objectius[o.id]); return { nom: o.nom, dibuix: o.dibuix, fets, total: fets.filter(Boolean).length }; })
    .sort((a, b) => b.total - a.total);

  const { acabats, pendents } = objectiusPuntuals(puntuals, 'setmana', l, fi);

  const v = anims(dies), va = anims(abans);
  const anim = v.length >= MINIM_DIES ? { mitjana: mitjana(v), dies: v.length, abans: va.length >= MINIM_DIES ? mitjana(va) : undefined } : undefined;
  const max = Math.max(...v);
  const millors = anim ? dies.flatMap((d, i) => (d?.barres.anim === max ? [{ data: dates[i], anim: max, frase: d.frase.trim(), perQue: d.perQue.trim() }] : [])) : [];
  return { dies: dates.map((data, i) => ({ data, anotat: anotat(dies[i]), anim: dies[i]?.barres.anim, bonDia: dies[i]?.bonDia })), bons: comptaBons(dies), anotats, prou, objectius: obj, acabats, pendents, anim, millors };
}

/* Els textos, ací perquè es puguen provar */
export const textDies = (r: ResumSetmana) =>
  `${r.anotats === 7 ? 'Has anotat els 7 dies.' : r.anotats === 1 ? 'Has anotat 1 dels 7 dies.' : `Has anotat ${r.anotats} dels 7 dies.`}${r.prou ? '' : ' Amb tan pocs dies no es poden traure conclusions.'}`;

export function textObjectius(r: ResumSetmana): { titol: string; text: string } {
  const max = r.objectius[0]?.total ?? 0;
  if (!max) return { titol: 'Cap objectiu marcat', text: 'Esta setmana no n’has marcat cap.' };
  const primers = r.objectius.filter((o) => o.total === max);
  const grups = new Map<number, string[]>();
  for (const o of r.objectius) if (o.total < max) grups.set(o.total, [...(grups.get(o.total) ?? []), o.nom]);
  const resta = [...grups].map(([n, noms]) => `${llista(noms)}, ${n} de 7.`).join(' ');
  return {
    titol: primers.length === r.objectius.length && primers.length > 2 ? 'Tots igual' : llista(primers.map((o) => o.nom)),
    text: `${max} ${max === 1 ? 'dia' : 'dies'} de 7${primers.length > 1 ? ' cadascun' : ''}. ${resta}`.trim(),
  };
}

export function textAnim(a: NonNullable<ResumSetmana['anim']>, paraules: string[], anterior = { de: 'De la setmana anterior', que: 'que la setmana anterior' }): { titol: string; text: string } {
  const ara = paraules[tram(a.mitjana)];
  const base = `De mitjana, en ${a.dies} dies anotats.`;
  if (a.abans === undefined) return { titol: ara, text: `${base} ${anterior.de} no hi ha prou dies per a comparar.` };
  const dif = a.mitjana - a.abans, vell = paraules[tram(a.abans)].toLowerCase();
  if (Math.abs(dif) < IGUAL) return { titol: ara, text: `${base} Pràcticament igual ${anterior.que}.` };
  const com = dif > 0 ? 'Més alt' : 'Més baix';
  return { titol: ara, text: `${base} ${com} ${anterior.que}, que va ser ${vell}.` };
}

export function textBons({ si, no }: { si: number; no: number }): { titol: string; text: string } {
  const noes = no === 1 ? '1 dia vas dir que la veritat és que no.' : `${no} dies vas dir que la veritat és que no.`;
  if (!si) return { titol: 'Cap «clar que sí»', text: noes[0].toUpperCase() + noes.slice(1) };
  return { titol: si === 1 ? '1 bon dia' : `${si} bons dies`, text: no ? `I ${noes}` : 'I cap «la veritat és que no».' };
}
export const textFet = (x: { nom: string; dia: Data }) => `El vas marcar com a fet ${nomDia(x.dia)}.`;
export const INICIALS = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'];
export const inicial = (d: Data) => INICIALS[diaSetmana(d)];
