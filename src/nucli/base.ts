/** El guardat, separat de les pantalles. Tot queda en la base de dades de l'app en este mòbil. */
export type Registre = { v: number; valor: unknown };
export interface Base {
  registre(id: string): Promise<Registre | undefined>;
  posaRegistres(r: [string, Registre][]): Promise<void>;
  /** Crea el diari. Falla si ja n'hi ha un: mai trepitja el que hi havia. */
  crea(r: [string, Registre][]): Promise<void>;
  esborraTot(): Promise<void>;
}

const NOM = 'com-va-aixo';
const VERSIO_BD = 1;
const MAG = 'registres';

const espera = <T>(r: IDBRequest<T>) => new Promise<T>((be, mal) => { r.onsuccess = () => be(r.result); r.onerror = () => mal(r.error); });
const acaba = (t: IDBTransaction) => new Promise<void>((be, mal) => {
  t.oncomplete = () => be();
  t.onabort = t.onerror = () => mal(t.error ?? new Error('No s’ha pogut guardar'));
});

export class BaseIDB implements Base {
  private bd?: Promise<IDBDatabase>;
  constructor(private nom = NOM) {}

  private obri(): Promise<IDBDatabase> {
    return (this.bd ??= new Promise<IDBDatabase>((be, mal) => {
      const r = indexedDB.open(this.nom, VERSIO_BD);
      r.onupgradeneeded = (e) => {
        // Cada versió només afig. Mai s'esborra cap magatzem.
        if (e.oldVersion < 1) r.result.createObjectStore(MAG);
      };
      r.onsuccess = () => {
        const bd = r.result;
        // iOS pot tancar la connexió en segon pla: la pròxima operació la torna a obrir.
        bd.onclose = () => { this.bd = undefined; };
        bd.onversionchange = () => { bd.close(); this.bd = undefined; };
        be(bd);
      };
      r.onerror = () => mal(r.error);
      r.onblocked = () => mal(new Error('L’app està oberta en un altre lloc'));
    }).catch((e) => { this.bd = undefined; throw e; }));
  }
  private async tx<T>(mode: IDBTransactionMode, f: (m: IDBObjectStore) => T): Promise<{ t: IDBTransaction; v: T }> {
    const fes = async () => { const t = (await this.obri()).transaction(MAG, mode); return { t, v: f(t.objectStore(MAG)) }; };
    try { return await fes(); } catch (e) {
      if ((e as DOMException).name !== 'InvalidStateError') throw e;
      this.bd = undefined;
      return fes();
    }
  }
  async registre(id: string) { return espera<Registre | undefined>((await this.tx('readonly', (m) => m.get(id))).v); }
  async posaRegistres(r: [string, Registre][]) { await acaba((await this.tx('readwrite', (m) => { for (const [id, x] of r) m.put(x, id); })).t); }
  async crea(r: [string, Registre][]) { await acaba((await this.tx('readwrite', (m) => { for (const [id, x] of r) m.add(x, id); })).t); }
  async esborraTot() { await acaba((await this.tx('readwrite', (m) => { m.clear(); })).t); }
}

export class BaseMemoria implements Base {
  r = new Map<string, Registre>();
  async registre(id: string) { return this.r.get(id); }
  async posaRegistres(r: [string, Registre][]) { for (const [id, x] of r) this.r.set(id, structuredClone(x)); }
  async crea(r: [string, Registre][]) { if (r.some(([id]) => this.r.has(id))) throw new Error('Ja hi ha un diari'); await this.posaRegistres(r); }
  async esborraTot() { this.r.clear(); }
}
