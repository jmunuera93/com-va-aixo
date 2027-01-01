/** El guardat, separat de les pantalles. Tot queda en la base de dades de l'app en este mòbil. */
export type Registre = { v: number; valor: unknown };
/** Una foto no es modifica mai: canviar-la és guardar-ne una altra amb un id nou. */
export type Foto = ArrayBuffer;
export interface Base {
  registre(id: string): Promise<Registre | undefined>;
  posaRegistres(r: [string, Registre][]): Promise<void>;
  /** Crea el diari. Falla si ja n'hi ha un: mai trepitja el que hi havia. */
  crea(r: [string, Registre][]): Promise<void>;
  esborraTot(): Promise<void>;
  tots(): Promise<[string, Registre][]>;
  /** Canvia tots els registres en una sola operació, i lleva les fotos que no estiguen en `fotos`. Si falla, queda el d'abans. */
  substituix(r: [string, Registre][], fotos: Set<string>): Promise<void>;
  foto(id: string): Promise<Foto | undefined>;
  posaFoto(id: string, f: Foto): Promise<void>;
  esborraFoto(id: string): Promise<void>;
  idsFotos(): Promise<string[]>;
}

const NOM = 'com-va-aixo';
const VERSIO_BD = 2;
const REG = 'registres';
const FOT = 'fotos';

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
        if (e.oldVersion < 1) r.result.createObjectStore(REG);
        if (e.oldVersion < 2) r.result.createObjectStore(FOT);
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
  private async fes<T>(quins: string[], mode: IDBTransactionMode, f: (t: IDBTransaction) => () => T): Promise<T> {
    const prova = async () => {
      const t = (await this.obri()).transaction(quins, mode);
      const fi = acaba(t);
      let resultat: () => T;
      // Si una ordre falla abans de començar, cal anul·lar-ho tot: si no, es guardaria només la meitat.
      try { resultat = f(t); } catch (e) { fi.catch(() => {}); t.abort(); throw e; }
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
  registre(id: string) { return this.fes<Registre | undefined>([REG], 'readonly', (t) => { const q = t.objectStore(REG).get(id); return () => q.result; }); }
  async posaRegistres(r: [string, Registre][]) { await this.fes([REG], 'readwrite', (t) => { for (const [id, x] of r) t.objectStore(REG).put(x, id); return res; }); }
  async crea(r: [string, Registre][]) { await this.fes([REG], 'readwrite', (t) => { for (const [id, x] of r) t.objectStore(REG).add(x, id); return res; }); }
  async esborraTot() { await this.fes([REG, FOT], 'readwrite', (t) => { t.objectStore(REG).clear(); t.objectStore(FOT).clear(); return res; }); }
  tots() {
    return this.fes<[string, Registre][]>([REG], 'readonly', (t) => {
      const ids = t.objectStore(REG).getAllKeys(), x = t.objectStore(REG).getAll();
      return () => ids.result.map((id, i) => [id as string, x.result[i] as Registre]);
    });
  }
  async substituix(r: [string, Registre][], fotos: Set<string>) {
    await this.fes([REG, FOT], 'readwrite', (t) => {
      const reg = t.objectStore(REG), fot = t.objectStore(FOT);
      reg.clear();
      for (const [id, x] of r) reg.put(x, id);
      const ids = fot.getAllKeys();
      ids.onsuccess = () => { for (const id of ids.result) if (!fotos.has(id as string)) fot.delete(id); };
      return res;
    });
  }
  foto(id: string) { return this.fes<Foto | undefined>([FOT], 'readonly', (t) => { const q = t.objectStore(FOT).get(id); return () => q.result; }); }
  async posaFoto(id: string, f: Foto) { await this.fes([FOT], 'readwrite', (t) => { t.objectStore(FOT).put(f, id); return res; }); }
  async esborraFoto(id: string) { await this.fes([FOT], 'readwrite', (t) => { t.objectStore(FOT).delete(id); return res; }); }
  idsFotos() { return this.fes<string[]>([FOT], 'readonly', (t) => { const q = t.objectStore(FOT).getAllKeys(); return () => q.result as string[]; }); }
}

export class BaseMemoria implements Base {
  r = new Map<string, Registre>();
  f = new Map<string, Foto>();
  async registre(id: string) { return this.r.get(id); }
  async posaRegistres(r: [string, Registre][]) { for (const [id, x] of r) this.r.set(id, structuredClone(x)); }
  async crea(r: [string, Registre][]) { if (r.some(([id]) => this.r.has(id))) throw new Error('Ja hi ha un diari'); await this.posaRegistres(r); }
  async esborraTot() { this.r.clear(); this.f.clear(); }
  async tots() { return [...this.r].map(([id, x]) => [id, structuredClone(x)] as [string, Registre]); }
  async substituix(r: [string, Registre][], fotos: Set<string>) { this.r.clear(); await this.posaRegistres(r); for (const id of this.f.keys()) if (!fotos.has(id)) this.f.delete(id); }
  async foto(id: string) { return this.f.get(id); }
  async posaFoto(id: string, f: Foto) { this.f.set(id, f); }
  async esborraFoto(id: string) { this.f.delete(id); }
  async idsFotos() { return [...this.f.keys()]; }
}
