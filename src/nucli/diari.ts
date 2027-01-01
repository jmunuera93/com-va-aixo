import type { Base } from './base';
import type { ConfigCopia } from './copia';
import { setmana, type Data } from './dates';
import { ESQUEMA, diaBuit, migra, nouId, type Dia, type Objectiu, type Puntual } from './model';

type Registres = { objectius: Objectiu[]; puntuals: Puntual[]; paraules: string[]; /** Els resums ja vistos: el dilluns de la setmana, o el mes ('2027-01'). */ vistos: string[] };
export type EstatGuardat = 'be' | 'guardant' | 'error';

/** Un registre fet amb una versió de l'app més nova que esta. */
export class VersioNova extends Error { constructor() { super('Estes dades són d’una versió més nova de l’app. Actualitza-la per a obrir-les.'); } }

/** El diari obert. Guarda sol cada canvi en la base de l'iPhone. */
export class Diari {
  /** Canvis encara sense guardar. L'últim de cada registre és el que val. */
  readonly pendents = new Map<string, unknown>();
  private rellotge?: ReturnType<typeof setTimeout>;
  private cua: Promise<void> = Promise.resolve();
  private estat: EstatGuardat = 'be';
  enCanviar: (e: EstatGuardat) => void = () => {};
  private avisa(e: EstatGuardat) { if (e !== this.estat) { this.estat = e; this.enCanviar(e); } }

  constructor(private base: Base) {}

  private async llig<T>(id: string): Promise<T | undefined> {
    if (this.pendents.has(id)) return this.pendents.get(id) as T;
    const x = await this.base.registre(id);
    if (!x) return undefined;
    if (x.v > ESQUEMA) throw new VersioNova();
    return migra(id, x.valor, x.v) as T;
  }
  private guarda(id: string, valor: unknown) {
    this.pendents.set(id, valor);
    if (this.estat === 'be') this.avisa('guardant');
    clearTimeout(this.rellotge);
    this.rellotge = setTimeout(() => void this.buida(), 250);
  }

  /** Guarda ara mateix tot el que està pendent. Torna false si no s'ha pogut; en eixe cas no es perd res de la memòria. */
  buida(): Promise<boolean> {
    clearTimeout(this.rellotge);
    const fet = this.cua.then(async () => {
      const lot = [...this.pendents];
      if (!lot.length) return true;
      try {
        await this.base.posaRegistres(lot.map(([id, valor]) => [id, { v: ESQUEMA, valor }]));
        for (const [id, v] of lot) if (this.pendents.get(id) === v) this.pendents.delete(id);
        if (!this.pendents.size) this.avisa('be');
        return true;
      } catch {
        this.avisa('error');
        return false;
      }
    });
    this.cua = fet.then(() => {});
    return fet;
  }

  /** Després de restaurar, este diari ja no ha de guardar res més. */
  oblida() { clearTimeout(this.rellotge); this.pendents.clear(); this.enCanviar = () => {}; }

  foto = (id: string) => this.base.foto(id);
  /** Canvia un dia des de fora de la pantalla: agafa sempre el que hi ha més recent, encara que no estiga guardat. */
  private async canviaDia(d: Data, x: Partial<Dia>): Promise<Dia> {
    const llegit = await this.diaOBuit(d);
    const nou = { ...((this.pendents.get(`dia:${d}`) as Dia | undefined) ?? llegit), ...x, modificat: new Date().toISOString() };
    this.guardaDia(nou);
    return nou;
  }
  /** Primer es guarda la foto nova i després el dia. La vella només s'esborra quan tot això ja està segur. */
  async posaFoto(d: Data, foto: ArrayBuffer): Promise<Dia> {
    const vella = (await this.dia(d))?.fotoId;
    const id = nouId();
    await this.base.posaFoto(id, foto);
    const nou = await this.canviaDia(d, { fotoId: id });
    if ((await this.buida()) && vella) await this.base.esborraFoto(vella).catch(() => {});
    return nou;
  }
  async llevaFoto(d: Data): Promise<Dia> {
    const vella = (await this.dia(d))?.fotoId;
    const nou = await this.canviaDia(d, { fotoId: undefined });
    if ((await this.buida()) && vella) await this.base.esborraFoto(vella).catch(() => {});
    return nou;
  }

  async copia(): Promise<ConfigCopia> { return (await this.llig<ConfigCopia>('copia')) ?? {}; }
  guardaCopia(c: ConfigCopia) { this.guarda('copia', c); }
  dia = (d: Data) => this.llig<Dia>(`dia:${d}`);
  async diaOBuit(d: Data) { return (await this.dia(d)) ?? diaBuit(d); }
  dies = (ds: Data[]) => Promise.all(ds.map(this.dia));
  setmana = (d: Data) => this.dies(setmana(d));
  guardaDia(d: Dia) { this.guarda(`dia:${d.data}`, { ...d, modificat: new Date().toISOString() }); }
  async llista<K extends keyof Registres>(k: K): Promise<Registres[K]> { return (await this.llig<Registres[K]>(k)) ?? ([] as unknown as Registres[K]); }
  guardaLlista<K extends keyof Registres>(k: K, v: Registres[K]) { this.guarda(k, v); }
}

export const hiHaDiari = async (base: Base) => !!(await base.registre('objectius'));
export async function creaDiari(base: Base, objectius: Objectiu[]) {
  await base.crea([['objectius', { v: ESQUEMA, valor: objectius }]]);
  return new Diari(base);
}
