import { dilluns, mesDe, type Data } from './dates';

export const ESQUEMA = 1;

export type Barra = 'energia' | 'son' | 'digestio' | 'anim' | 'estres';
export type Dia = {
  data: Data;
  objectius: Record<string, boolean>;
  plans: Record<string, boolean>;
  barres: Partial<Record<Barra, number>>;
  paraules: string[];
  frase: string; perQue: string; text: string;
  respostaPregunta: string; sorpresaVista: boolean;
  /** «Ha sigut un bon dia?» Absent = sense contestar, que no és un no. */
  bonDia?: boolean;
  fotoId?: string;
  creat: string; modificat: string;
};
/** `des` i `arxivat` són dates: val des del dia `des` (inclòs) fins al dia `arxivat` (no inclòs). */
export type Objectiu = { id: string; nom: string; dibuix: 0 | 1 | 2 | 3; orde: number; des?: Data; arxivat?: Data };
export type Puntual = { id: string; tipus: 'pla' | 'setmana' | 'mes'; nom: string; quan?: string; periode?: string; des?: Data; fet?: Data; arxivat?: Data };

export const PARAULES = [
  'Del chill', 'No em queixe', 'Mejor que morirse', 'El millor dia de la meua vida',
  'Fatal, gracias', 'De categoria', 'Otro día más en la oficina', 'Bé, però tampoc per a tirar coets',
];
export const NOMS_BARRA: Record<Barra, string> = { energia: 'Energia', son: 'Son', digestio: 'Digestió', anim: 'Ànim', estres: 'Estrés' };
export const TRAMS: Record<Barra, string[]> = {
  energia: ['Sense forces', 'Baixa', 'Normal', 'Bona', 'A tope'],
  son: ['Molt roín', 'Roín', 'Regular', 'Bo', 'Molt bo'],
  digestio: ['Molt roïna', 'Pesada', 'Normal', 'Bona', 'Molt lleugera'],
  anim: ['Molt baix', 'Baix', 'Normal', 'Bo', 'Molt bo'],
  estres: ['Gens', 'Poc', 'Normal', 'Prou', 'Molt'],
};
export const BON_DIA = { pregunta: 'Ha sigut un bon dia?', si: 'Clar que sí', no: 'La veritat és que no' };
export const tram = (v: number) => Math.min(4, Math.floor(v / 20));

export const nouId = () => crypto.randomUUID();
export const objectiusInicials = (): Objectiu[] =>
  ['Entrenament', 'Mobilitat', 'Lectura', 'Poc mòbil'].map((nom, i) => ({ id: nouId(), nom, dibuix: i as 0 | 1 | 2 | 3, orde: i }));

export const diaBuit = (data: Data): Dia => {
  const ara = new Date().toISOString();
  return { data, objectius: {}, plans: {}, barres: {}, paraules: [], frase: '', perQue: '', text: '', respostaPregunta: '', sorpresaVista: false, creat: ara, modificat: ara };
};

const algun = (r: Record<string, boolean>) => Object.values(r).some(Boolean);
/** Un dia està anotat si té almenys una dada. Haver vist la sorpresa no compta. */
export const anotat = (d?: Dia): boolean =>
  !!d && (algun(d.objectius) || algun(d.plans) || Object.keys(d.barres).length > 0 || d.paraules.length > 0
    || [d.frase, d.perQue, d.text, d.respostaPregunta].some((t) => t.trim() !== '') || d.bonDia !== undefined || !!d.fotoId);

const vigent = (x: { des?: Data; arxivat?: Data }, d: Data) => (!x.des || x.des <= d) && (!x.arxivat || d < x.arxivat);

/** Els objectius que tocaven eixe dia, i també els arxivats que s'hi van marcar. */
export const objectiusDe = (tots: Objectiu[], d: Data, dia?: Dia) =>
  tots.filter((o) => vigent(o, d) || dia?.objectius[o.id]).sort((a, b) => a.orde - b.orde || (a.arxivat ?? '9').localeCompare(b.arxivat ?? '9'));

export const plansDe = (tots: Puntual[], d: Data, dia?: Dia) =>
  tots.filter((p) => p.tipus === 'pla' && (vigent(p, d) || dia?.plans[p.id]));

export const periodeDe = (tipus: 'setmana' | 'mes', d: Data) => (tipus === 'setmana' ? dilluns(d) : mesDe(d));

/** Objectius de setmana i de mes que toca ensenyar. Els que quedaren sense acabar es veuen fins que es facen o s'arxiven. */
export const puntualsDe = (tots: Puntual[], d: Data) =>
  tots.filter((p) => {
    if (p.tipus === 'pla' || !p.periode || (p.arxivat && p.arxivat <= d)) return false;
    const ara = periodeDe(p.tipus, d);
    return p.periode === ara || (p.periode < ara && (!p.fet || periodeDe(p.tipus, p.fet) >= ara));
  }).sort((a, b) => (a.tipus === b.tipus ? 0 : a.tipus === 'setmana' ? -1 : 1));
export const puntualFet = (p: Puntual, d: Data) => !!p.fet && p.tipus !== 'pla' && periodeDe(p.tipus, p.fet) <= periodeDe(p.tipus, d);

export const compta = (dies: (Dia | undefined)[], idObjectiu: string) => dies.filter((d) => d?.objectius[idObjectiu]).length;

/** Canviar un objectiu per un altre: el vell s'arxiva i el nou ocupa el seu lloc. */
export const substituix = (tots: Objectiu[], id: string, nom: string, d: Data): Objectiu[] => {
  const vell = tots.find((o) => o.id === id);
  if (!vell) return tots;
  return [...arxiva(tots, id, d), { id: nouId(), nom, dibuix: vell.dibuix, orde: vell.orde, des: d }];
};
export const arxiva = <T extends { id: string; arxivat?: Data }>(tots: T[], id: string, d: Data): T[] => tots.map((o) => (o.id === id ? { ...o, arxivat: d } : o));

/** Migracions de l'esquema: la posició n passa un registre de la versió n+1 a la n+2. Mai han de llevar res. */
export const MIGRACIONS: ((id: string, valor: unknown) => unknown)[] = [];
export function migra(id: string, valor: unknown, versio: number, passos = MIGRACIONS): unknown {
  for (let v = versio; v <= passos.length; v++) valor = passos[v - 1](id, valor);
  return valor;
}
