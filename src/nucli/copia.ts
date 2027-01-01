/**
 * La còpia de seguretat: un fitxer .cva xifrat amb una contrasenya pròpia.
 *
 *   'CVA1' · llargària de la capçalera (4 bytes) · capçalera JSON · blocs
 *   bloc = llargària (4 bytes) · AES-GCM( tipus (1 byte) · contingut )
 *
 * Cada fitxer té una sal nova i, per tant, una clau nova: el comptador de blocs servix d'IV sense repetir-se mai.
 * La capçalera, el número de bloc i si és l'últim van lligats a cada bloc: no es pot canviar l'orde ni tallar el fitxer.
 * El contingut: un bloc de resum, els registres (tipus 1, JSON) i una foto per bloc (tipus 2: llargària de l'id, id i JPEG).
 */
import type { Base, Registre } from './base';
import { ESQUEMA, anotat, migra, type Dia } from './model';

const enc = new TextEncoder();
const MAGIA = 'CVA1';
export const FORMAT = 1;
export const ITERACIONS = 600_000;
export const MINIM = 12;
const PER_BLOC = 100;
const JSON_ = 1;
const FOTO = 2;
/** El que no ix mai en la còpia: la configuració de la còpia mateixa (porta la contrasenya). */
export const PRIVAT = 'copia';

export type Resum = { creat: string; registres: number; dies: number; fotos?: number; primer?: string; ultim?: string };
export type Contingut = { resum: Resum; registres: [string, Registre][]; fotos: [string, Blob][] };
type Cap = { format: number; sal: string; iteracions: number };

export class ErrorCopia extends Error {}
const MAL = 'El fitxer està incomplet o fet malbé. Prova amb una altra còpia.';

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const iv = (i: number) => { const b = new Uint8Array(12); new DataView(b.buffer).setUint32(8, i); return b; };

async function clau(contrasenya: string, sal: Uint8Array<ArrayBuffer>, iterations: number, us: KeyUsage) {
  const base = await crypto.subtle.importKey('raw', enc.encode(contrasenya.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations }, base, { name: 'AES-GCM', length: 256 }, false, [us]);
}
/** El que va lligat a cada bloc. */
function lligam(cap: Uint8Array, i: number, ultim: boolean) {
  const b = new Uint8Array(cap.length + 5);
  b.set(cap); b.set(u32(i), cap.length); b[cap.length + 4] = ultim ? 1 : 0;
  return b;
}

const idBo = (id: string) => /^dia:\d{4}-\d{2}-\d{2}$/.test(id) || ['objectius', 'puntuals', 'paraules', 'vistos'].includes(id);

const fotosDe = (r: [string, Registre][]) => r.filter(([id]) => id.startsWith('dia:')).map(([id, x]) => (migra(id, x.valor, x.v) as Dia).fotoId).filter((f): f is string => !!f);

function resumeix(r: [string, Registre][], fotos: number, creat: string): Resum {
  const dies = r.filter(([id, x]) => id.startsWith('dia:') && anotat(migra(id, x.valor, x.v) as Dia)).map(([id]) => id.slice(4)).sort();
  return { creat, registres: r.length, dies: dies.length, fotos, primer: dies[0], ultim: dies.at(-1) };
}

export async function fesCopia(base: Base, contrasenya: string, iteracions = ITERACIONS): Promise<{ fitxer: Blob; resum: Resum }> {
  const registres = (await base.tots()).filter(([id]) => id !== PRIVAT);
  const hiHa = new Set(await base.idsFotos());
  const fotos = fotosDe(registres).filter((id) => hiHa.has(id));
  const resum = resumeix(registres, fotos.length, new Date().toISOString());
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cap = enc.encode(JSON.stringify({ format: FORMAT, sal: b64(sal), iteracions } satisfies Cap));
  const k = await clau(contrasenya, sal, iteracions, 'encrypt');
  const blocs: unknown[] = [resum];
  for (let i = 0; i < registres.length; i += PER_BLOC) blocs.push(registres.slice(i, i + PER_BLOC));
  const parts: BlobPart[] = [enc.encode(MAGIA), u32(cap.length), cap];
  const total = blocs.length + fotos.length;
  for (let i = 0; i < total; i++) {
    let pla: Uint8Array<ArrayBuffer>;
    if (i < blocs.length) {
      const cos = enc.encode(JSON.stringify(blocs[i]));
      pla = new Uint8Array(cos.length + 1);
      pla[0] = JSON_; pla.set(cos, 1);
    } else {
      // Les fotos es lligen d'una en una perquè no s'òmpliga la memòria.
      const id = fotos[i - blocs.length], nom = enc.encode(id), f = await base.foto(id);
      if (!f) throw new Error('Falta una foto');
      pla = new Uint8Array(2 + nom.length + f.byteLength);
      pla[0] = FOTO; pla[1] = nom.length; pla.set(nom, 2); pla.set(new Uint8Array(f), 2 + nom.length);
    }
    const x = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv(i), additionalData: lligam(cap, i, i === total - 1) }, k, pla);
    parts.push(new Blob([u32(x.byteLength), x])); // un Blob per bloc: el navegador els pot deixar en disc
  }
  return { fitxer: new Blob(parts, { type: 'application/octet-stream' }), resum };
}

/** Obri i comprova el fitxer sencer. No toca res del que hi ha guardat. */
export async function obriCopia(fitxer: Blob, contrasenya: string): Promise<Contingut> {
  let p = 0;
  const llig = async (n: number) => {
    if (n < 0 || p + n > fitxer.size) throw new ErrorCopia(MAL);
    const b = new Uint8Array(await fitxer.slice(p, p + n).arrayBuffer());
    p += n;
    return b;
  };
  const num = async () => { const b = await llig(4); return new DataView(b.buffer).getUint32(0); };
  if (fitxer.size < 8 || new TextDecoder().decode(await llig(4)) !== MAGIA) throw new ErrorCopia('Este fitxer no és una còpia de «Com va això?».');
  const llarg = await num();
  if (llarg > 4096) throw new ErrorCopia(MAL);
  const cap = await llig(llarg);
  let c: Cap, sal: Uint8Array<ArrayBuffer>;
  try { c = JSON.parse(new TextDecoder().decode(cap)); sal = deB64(c.sal); } catch { throw new ErrorCopia(MAL); }
  if (c.format > FORMAT) throw new ErrorCopia('Esta còpia és d’una versió més nova de l’app. Actualitza l’app i torna-ho a provar.');
  if (!(c.iteracions > 0 && c.iteracions <= 10_000_000)) throw new ErrorCopia(MAL);
  const k = await clau(contrasenya, sal, c.iteracions, 'decrypt');

  const blocs: unknown[] = [];
  const fotos: [string, Blob][] = [];
  while (p < fitxer.size) {
    const x = await llig(await num());
    const i = blocs.length + fotos.length;
    let pla: Uint8Array<ArrayBuffer>;
    try { pla = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv(i), additionalData: lligam(cap, i, p === fitxer.size) }, k, x)); }
    catch { throw new ErrorCopia(i === 0 ? 'No s’ha pogut obrir. Comprova la contrasenya. Si és la bona, el fitxer està fet malbé.' : MAL); }
    if (pla[0] === FOTO) {
      const fi = 2 + pla[1];
      fotos.push([new TextDecoder().decode(pla.subarray(2, fi)), new Blob([pla.subarray(fi)], { type: 'image/jpeg' })]);
      continue;
    }
    if (pla[0] !== JSON_) throw new ErrorCopia('Esta còpia és d’una versió més nova de l’app. Actualitza l’app i torna-ho a provar.');
    blocs.push(JSON.parse(new TextDecoder().decode(pla.subarray(1))));
  }
  const resum = blocs[0] as Resum | undefined;
  const registres = blocs.slice(1).flat() as [string, Registre][];
  if (!resum || registres.length !== resum.registres || !registres.some(([id]) => id === 'objectius') || !registres.every(([id]) => idBo(id))) throw new ErrorCopia(MAL);
  if (registres.some(([, x]) => x.v > ESQUEMA)) throw new ErrorCopia('Esta còpia és d’una versió més nova de l’app. Actualitza l’app i torna-ho a provar.');
  const ids = new Set(fotosDe(registres));
  if (fotos.length !== (resum.fotos ?? 0) || fotos.some(([id, f]) => !ids.has(id) || !f.size)) throw new ErrorCopia(MAL);
  return { resum, registres, fotos };
}

/**
 * Primer guarda les fotos que falten, al costat de les que hi ha. Després canvia tots els registres
 * en una sola operació. Si falla abans d'acabar, el diari d'abans queda intacte.
 */
export async function restaura(base: Base, c: Contingut, config: ConfigCopia) {
  const hiHavia = new Set(await base.idsFotos());
  const noves = c.fotos.filter(([id]) => !hiHavia.has(id));
  try {
    for (const [id, f] of noves) await base.posaFoto(id, await f.arrayBuffer());
    await base.substituix([...c.registres, [PRIVAT, { v: ESQUEMA, valor: config }]], new Set(c.fotos.map(([id]) => id)));
  } catch (e) {
    for (const [id] of noves) await base.esborraFoto(id).catch(() => {});
    throw e;
  }
}

export type ConfigCopia = { contrasenya?: string; ultima?: string };
export const nomFitxer = (d: string) => `com-va-aixo-${d}.cva`;
