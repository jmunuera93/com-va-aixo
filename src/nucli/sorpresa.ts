import dades from '../dades/sorpreses.json';
import { distancia, type Data } from './dates';

export type Sorpresa = { paraula: { text: string; llengua: string; significat: string }; curiositat: { titol: string; text: string }; pregunta: string };

const { dies, reserva } = dades;
// Després de 2027: primer la reserva i, quan s'acaba, tot torna a començar.
const despres = {
  paraules: [...reserva.paraules, ...dies.map((d) => d.paraula)],
  curiositats: [...reserva.curiositats, ...dies.map((d) => d.curiositat)],
  preguntes: [...reserva.preguntes, ...dies.map((d) => d.pregunta)],
};

/** La sorpresa d'un dia és sempre la mateixa. L'1 de gener de 2027 és la primera; abans, també es mostra la primera. */
export function sorpresaDe(d: Data): Sorpresa {
  const n = Math.max(0, distancia('2027-01-01', d));
  if (n < dies.length) return dies[n];
  const m = n - dies.length;
  const { paraules, curiositats, preguntes } = despres;
  return { paraula: paraules[m % paraules.length], curiositat: curiositats[m % curiositats.length], pregunta: preguntes[m % preguntes.length] };
}
