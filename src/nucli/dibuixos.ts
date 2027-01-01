import type { Data } from './dates';

const urls = import.meta.glob('../dibuixos/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const url = (mes: number, quin: 'gran' | 'xic' | 'barra') => `url(${urls[`../dibuixos/${String(mes).padStart(2, '0')}_${quin}.webp`]})`;

export const gran = (mes: number, k: number) => `${url(mes, 'gran')} ${(k % 3) * 50}% ${k > 2 ? 100 : 0}% / 300% 200%`;
/** Un tros apaïsat del quadre gran, per a les targetes. */
export const franja = (mes: number, k: number) => `${url(mes, 'gran')} ${(k % 3) * 50}% ${k > 2 ? 81 : 14}% / 300% auto`;
export const xic = (mes: number, k: number, fila: number) => `${url(mes, 'xic')} ${k * 25}% ${(fila * 100) / 3}% / 500% 400%`;
export const pintura = (mes: number, k: number) => `${url(mes, 'barra')} ${k * 25}% 0 / 500% 100%`;
/** Dibuix d'un objectiu: la fila 3 de `xic`. */
export const objectiu = (mes: number, dibuix: number) => xic(mes, dibuix, 3);
/** La variant d'un dia és sempre la mateixa. */
export const variant = (d: Data) => { let h = 7; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 3; };
