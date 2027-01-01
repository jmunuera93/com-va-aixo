/** El guardat, separat de les pantalles. Tot queda en la base de dades de l'app en este mòbil. */
export type Registre = { v: number; valor: unknown };
export interface Base {
  registre(id: string): Promise<Registre | undefined>;
  posaRegistres(r: [string, Registre][]): Promise<void>;
  /** Crea el diari. Falla si ja n'hi ha un: mai trepitja el que hi havia. */
  crea(r: [string, Registre][]): Promise<void>;
  esborraTot(): Promise<void>;
  tots(): Promise<[string, Registre][]>;
  /** Canvia tot el contingut en una sola operació. Si falla, queda el d'abans. */
  substituix(r: [string, Registre][]): Promise<void>;
}

const NOM = 'com-va-aixo';
const VERSIO_BD = 1;
const MAG = 'registres';

const acaba = (t: IDBTransaction) => new Promise<void>((be, mal) => {
  t.oncomplete = () => be();
  t.onabort = t.onerror = () => mal(t.error ?? new Error('No s’ha pogut guardar'));
});

const res = () => undefined;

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
  /** Fa una operació. Si iOS ha perdut la connexió, l'obri de nou i ho torna a provar una volta. */
  private async fes<T>(mode: IDBTransactionMode, f: (m: IDBObjectStore) => () => T): Promise<T> {
    const prova = async () => {
      const t = (await this.obri()).transaction(MAG, mode);
      const fi = acaba(t);
      let resultat: () => T;
      // Si una ordre falla abans de començar, cal anul·lar-ho tot: si no, es guardaria només la meitat.
      try { resultat = f(t.objectStore(MAG)); } catch (e) { fi.catch(() => {}); t.abort(); throw e; }
      await fi;
      return resultat();
    };
    try { return await prova(); } catch (e) {
      if (['ConstraintError', 'QuotaExceededError', 'DataCloneError'].includes((e as DOMException)?.name)) throw e;
      const vella = this.bd;
      this.bd = undefined;
      void vella?.then((b) => b.close()).catch(() => {});
      return prova();
    }
  }
  registre(id: string) { return this.fes<Registre | undefined>('readonly', (m) => { const q = m.get(id); return () => q.result; }); }
  async posaRegistres(r: [string, Registre][]) { await this.fes('readwrite', (m) => { for (const [id, x] of r) m.put(x, id); return res; }); }
  async crea(r: [string, Registre][]) { await this.fes('readwrite', (m) => { for (const [id, x] of r) m.add(x, id); return res; }); }
  async esborraTot() { await this.fes('readwrite', (m) => { m.clear(); return res; }); }
  tots() {
    return this.fes<[string, Registre][]>('readonly', (m) => {
      const ids = m.getAllKeys(), x = m.getAll();
      return () => ids.result.map((id, i) => [id as string, x.result[i] as Registre]);
    });
  }
  async substituix(r: [string, Registre][]) { await this.fes('readwrite', (m) => { m.clear(); for (const [id, x] of r) m.put(x, id); return res; }); }
}

export class BaseMemoria implements Base {
  r = new Map<string, Registre>();
  async registre(id: string) { return this.r.get(id); }
  async posaRegistres(r: [string, Registre][]) { for (const [id, x] of r) this.r.set(id, structuredClone(x)); }
  async crea(r: [string, Registre][]) { if (r.some(([id]) => this.r.has(id))) throw new Error('Ja hi ha un diari'); await this.posaRegistres(r); }
  async esborraTot() { this.r.clear(); }
  async tots() { return [...this.r].map(([id, x]) => [id, structuredClone(x)] as [string, Registre]); }
  async substituix(r: [string, Registre][]) { this.r.clear(); await this.posaRegistres(r); }
}
