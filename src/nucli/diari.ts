import type { Base } from './base';
import { setmana, type Data } from './dates';
import { ESQUEMA, diaBuit, migra, type Dia, type Objectiu, type Puntual } from './model';

type Registres = { objectius: Objectiu[]; puntuals: Puntual[]; paraules: string[] };
export type EstatGuardat = 'be' | 'error';

/** Un registre fet amb una versió de l'app més nova que esta. */
export class VersioNova extends Error { constructor() { super('Estes dades són d’una versió més nova de l’app. Actualitza-la per a obrir-les.'); } }

/** El diari obert. Guarda sol cada canvi en la base de l'iPhone. */
export class Diari {
  /** Canvis encara sense guardar. L'últim de cada registre és el que val. */
  readonly pendents = new Map<string, unknown>();
  private rellotge?: ReturnType<typeof setTimeout>;
  private cua: Promise<void> = Promise.resolve();
  enCanviar: (e: EstatGuardat) => void = () => {};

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
        this.enCanviar('be');
        return true;
      } catch {
        this.enCanviar('error');
        return false;
      }
    });
    this.cua = fet.then(() => {});
    return fet;
  }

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
