/** Dates locals com a text 'AAAA-MM-DD'. Els comptes es fan en UTC perquè el canvi d'hora no els afecte. */
export type Data = string;

const dos = (n: number) => String(n).padStart(2, '0');
const aUTC = (d: Data) => { const [a, m, dia] = d.split('-').map(Number); return new Date(Date.UTC(a, m - 1, dia)); };
const deUTC = (d: Date): Data => `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`;

export const avui = (ara = new Date()): Data => `${ara.getFullYear()}-${dos(ara.getMonth() + 1)}-${dos(ara.getDate())}`;
export const suma = (d: Data, dies: number): Data => { const x = aUTC(d); x.setUTCDate(x.getUTCDate() + dies); return deUTC(x); };
/** Dies de `a` a `b`. */
export const distancia = (a: Data, b: Data) => Math.round((aUTC(b).getTime() - aUTC(a).getTime()) / 864e5);
/** 0 = dilluns … 6 = diumenge */
export const diaSetmana = (d: Data) => (aUTC(d).getUTCDay() + 6) % 7;
export const dilluns = (d: Data): Data => suma(d, -diaSetmana(d));
export const setmana = (d: Data): Data[] => { const l = dilluns(d); return [0, 1, 2, 3, 4, 5, 6].map((i) => suma(l, i)); };
export const mesDe = (d: Data) => d.slice(0, 7);
export const numMes = (d: Data) => Number(d.slice(5, 7));

const DIES = ['Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte', 'Diumenge'];
export const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
export const deMes = (m: number) => (/^[ao]/.test(MESOS[m - 1]) ? `d’${MESOS[m - 1]}` : `de ${MESOS[m - 1]}`);
export const curta = (d: Data) => `${Number(d.slice(8))} ${deMes(numMes(d))} de ${d.slice(0, 4)}`;
export const dataLlarga = (d: Data) => `${DIES[diaSetmana(d)]}, ${Number(d.slice(8))} ${deMes(numMes(d))}`;
/** «dissabte 30» */
export const nomDia = (d: Data) => `${DIES[diaSetmana(d)].toLowerCase()} ${Number(d.slice(8))}`;
/** «Del 4 al 10 de gener», «Del 28 de desembre al 3 de gener», «De l’1 al 7 de febrer» */
export const rang = (a: Data, b: Data) => {
  const [x, y] = [a, b].map((d) => Number(d.slice(8)));
  const vocal = (n: number) => n === 1 || n === 11;
  return `${vocal(x) ? 'De l’' : 'Del '}${x}${mesDe(a) === mesDe(b) ? '' : ` ${deMes(numMes(a))}`} ${vocal(y) ? 'a l’' : 'al '}${y} ${deMes(numMes(b))}`;
};
