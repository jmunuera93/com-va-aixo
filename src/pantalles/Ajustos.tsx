import { useEffect, useState } from 'preact/hooks';
import type { Base } from '../nucli/base';
import type { ConfigCopia } from '../nucli/copia';
import { avui, numMes } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { objectiu } from '../nucli/dibuixos';
import { arxiva, nouId, substituix, type Objectiu } from '../nucli/model';
import { quanCopia } from './Copia';

type Props = { base: Base; diari: Diari; tornar: () => void; copia: () => void; esborrat: () => void };

export function Ajustos(p: Props) {
  const mes = numMes(avui());
  const [part, posaPart] = useState<'inici' | 'esborrar'>('inici');
  const [c, posaC] = useState<ConfigCopia>({});
  useEffect(() => { void p.diari.copia().then(posaC); }, [p.diari]);
  const [espai, posaEspai] = useState<number>();
  useEffect(() => { void navigator.storage?.estimate?.().then((e) => posaEspai(e.usage)).catch(() => {}); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [part]);

  if (part === 'esborrar') return <Esborrar base={p.base} diari={p.diari} esborrat={p.esborrat} tornar={() => posaPart('inici')} />;
  return (
    <main class="full" style={{ gap: '36px' }}>
      <div class="dalt"><h1>Ajustos</h1><button type="button" class="enllac" onClick={p.tornar}>Tancar</button></div>
      <Objectius diari={p.diari} mes={mes} />
      <ParaulesPropies diari={p.diari} />
      <section>
        <h2>Còpia de seguretat</h2>
        <p>{quanCopia(c)}</p>
        <button type="button" class="boto vora" onClick={p.copia}>Fer o restaurar una còpia</button>
      </section>
      <section>
        <h2>El diari</h2>
        <p>Està guardat només en este iPhone. Qui tinga el mòbil desbloquejat el pot obrir.{espai ? ` L’app ocupa uns ${Math.max(1, Math.round(espai / 1e6))} MB, comptant dibuixos i fotos.` : ''}</p>
        <button type="button" class="boto vora" onClick={() => posaPart('esborrar')}>Esborrar-ho tot</button>
      </section>
      <p class="suau">Versió {__VERSIO__}</p>
    </main>
  );
}

function Objectius({ diari, mes }: { diari: Diari; mes: number }) {
  const [tots, posaTots] = useState<Objectiu[]>([]);
  const [edita, posaEdita] = useState<{ id?: string; nom: string }>();
  useEffect(() => { void diari.llista('objectius').then(posaTots); }, [diari]);
  const guarda = (o: Objectiu[]) => { diari.guardaLlista('objectius', o); posaTots(o); posaEdita(undefined); };
  const d = avui();
  const actius = tots.filter((o) => !o.arxivat).sort((a, b) => a.orde - b.orde);
  const lliure = ([0, 1, 2, 3] as const).find((n) => !actius.some((o) => o.dibuix === n));
  const vell = actius.find((o) => o.id === edita?.id);
  const nom = edita?.nom.trim() ?? '';
  return (
    <section>
      <h2>Objectius de cada dia</h2>
      <div>
        {actius.map((o) => (
          <div class="linia" key={o.id}>
            <span aria-hidden="true" class="marcador fet" style={{ background: objectiu(mes, o.dibuix) }} />
            <strong style={{ flex: 1, minWidth: 0 }}>{o.nom}</strong>
            <button type="button" class="enllac" aria-label={`Canviar ${o.nom}`} onClick={() => posaEdita({ id: o.id, nom: o.nom })}>Canviar</button>
          </div>
        ))}
      </div>
      {edita && (
        <div class="formulari">
          <label for="obj-nom" style={{ fontWeight: 600 }}>{vell ? `Canviar «${vell.nom}»` : 'Objectiu nou'}</label>
          <input id="obj-nom" class="camp" maxLength={40} value={edita.nom} onInput={(e) => posaEdita({ ...edita, nom: e.currentTarget.value })} />
          {vell ? <>
            <button type="button" class="boto" disabled={!nom || nom === vell.nom} onClick={() => guarda(substituix(tots, vell.id, nom, d))}>És un objectiu nou</button>
            <button type="button" class="boto clar" disabled={!nom || nom === vell.nom} onClick={() => guarda(tots.map((o) => (o.id === vell.id ? { ...o, nom } : o)))}>Només corregir el nom</button>
            <button type="button" class="boto clar" onClick={() => guarda(arxiva(tots, vell.id, d))}>Llevar-lo</button>
            <p class="suau">Si poses un objectiu nou o el lleves, els dies passats continuen com estaven.</p>
          </> : <button type="button" class="boto" disabled={!nom || lliure === undefined} onClick={() => guarda([...tots, { id: nouId(), nom, dibuix: lliure!, orde: lliure!, des: d }])}>Afegir</button>}
          <button type="button" class="enllac" onClick={() => posaEdita(undefined)}>Deixar-ho estar</button>
        </div>
      )}
      {!edita && lliure !== undefined && <button type="button" class="boto vora" onClick={() => posaEdita({ nom: '' })}>Afegir un objectiu</button>}
    </section>
  );
}

function ParaulesPropies({ diari }: { diari: Diari }) {
  const [paraules, posa] = useState<string[]>([]);
  useEffect(() => { void diari.llista('paraules').then(posa); }, [diari]);
  if (!paraules.length) return null;
  const lleva = (p: string) => { const n = paraules.filter((x) => x !== p); diari.guardaLlista('paraules', n); posa(n); };
  return (
    <section>
      <h2>Les teues paraules</h2>
      <div>{paraules.map((p) => <div class="linia" key={p}><strong style={{ flex: 1 }}>{p}</strong><button type="button" class="enllac" aria-label={`Llevar ${p}`} onClick={() => lleva(p)}>Llevar</button></div>)}</div>
      <p class="suau">Els dies on ja l’has triada la conserven.</p>
    </section>
  );
}

function Esborrar({ base, diari, esborrat, tornar }: { base: Base; diari: Diari; esborrat: () => void; tornar: () => void }) {
  const [text, posa] = useState('');
  const [segur, posaSegur] = useState(false);
  const [error, posaError] = useState('');
  const be = text.trim().toLocaleUpperCase('ca') === 'ESBORRAR';
  return (
    <main class="full">
      <h1>Esborrar-ho tot</h1>
      <p>S’esborrarà el diari sencer d’este mòbil: tots els dies, les fotos, els plans i els objectius. No es pot desfer. Si vols conservar-lo, fes abans una còpia.</p>
      <label for="esborrar" style={{ fontWeight: 600 }}>Escriu ESBORRAR per a continuar</label>
      <input id="esborrar" class="camp" autocomplete="off" autocapitalize="characters" value={text} onInput={(e) => { posa(e.currentTarget.value); posaSegur(false); }} />
      {error && <p role="alert" class="avis fort">{error}</p>}
      <div class="baix">
        {!segur
          ? <button type="button" class="boto perill" disabled={!be} onClick={() => posaSegur(true)}>Esborrar el diari</button>
          : <button type="button" class="boto perill" disabled={!be} onClick={async () => {
            try { await diari.buida(); await base.esborraTot(); esborrat(); } catch { posaError('No s’ha pogut esborrar. Torna-ho a provar.'); }
          }}>Sí, esborrar-ho per a sempre</button>}
        <button type="button" class="boto clar" onClick={tornar}>No, tornar arrere</button>
      </div>
    </main>
  );
}
