import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { avui, dilluns, nomDia, numMes, rang, suma, type Data } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { gran, objectiu, pintura, variant, xic } from '../nucli/dibuixos';
import { TRAMS, nouId, tram, type Puntual } from '../nucli/model';
import { inicial, llista, resumSetmana, textAnim, textBons, textDies, textFet, textObjectius, type ResumSetmana } from '../nucli/resum';
import { mida } from './Sorpresa';

export type Pantalla = { dalt: string; titol: string; text?: ComponentChildren; art: ComponentChildren };
export const cometes = (t: string) => `«${t}»`;

/** Marca un resum com a vist: el dilluns de la setmana o el mes ('2027-01'). */
export const marcaVist = async (diari: Diari, quin: string) => { const v = await diari.llista('vistos'); if (!v.includes(quin)) diari.guardaLlista('vistos', [...v, quin]); };

/** El marc de tots els resums: una pantalla darrere d'una altra i, al final, què vols acabar. */
export function Marc({ nom, pantalles, final, tancar }: { nom: string; pantalles: Pantalla[]; final?: (titol: { current: HTMLHeadingElement | null }) => ComponentChildren; tancar: () => void }) {
  const [i, posaI] = useState(0);
  const titol = useRef<HTMLHeadingElement>(null);
  // Abans de pintar: si el focus arribara tard, el llevaria d'un camp on ja s'està escrivint.
  useLayoutEffect(() => { window.scrollTo(0, 0); titol.current?.focus({ preventScroll: true }); }, [i]);
  const total = pantalles.length + (final ? 1 : 0);
  const ultima = i === total - 1;
  const avant = () => (ultima ? tancar() : posaI(i + 1));
  const p = pantalles[i];
  return (
    <div class="resum">
      <header class="marge">
        <div class="progres" role="img" aria-label={`Pantalla ${i + 1} de ${total}`}>{Array.from({ length: total }, (_, k) => <span key={k} class={k <= i ? 'feta' : ''} />)}</div>
        <div class="dalt"><strong>{nom}</strong><button type="button" class="enllac" onClick={tancar}>Tancar</button></div>
      </header>
      {p ? (
        <main onClick={avant}>
          {p.art}
          <div class="lletra marge">
            <p>{p.dalt}</p>
            <h1 ref={titol} tabIndex={-1} style={{ fontSize: mida(p.titol, p.titol.length > 24 ? 34 : p.titol.length > 12 ? 44 : 64) }}>{p.titol}</h1>
            {p.text && <p>{p.text}</p>}
          </div>
        </main>
      ) : final?.(titol)}
      <nav class="nav" aria-label="Pantalles del resum">
        <button type="button" class="boto clar" disabled={i === 0} onClick={() => posaI(i - 1)}>Anterior</button>
        <button type="button" class="boto" onClick={avant}>{ultima ? 'Acabar' : 'Següent'}</button>
      </nav>
    </div>
  );
}

export const NoHaAnat = ({ tancar }: { tancar: () => void }) => <main class="full"><h1>No s’ha pogut fer el resum</h1><p>El diari està igual.</p><button type="button" class="boto" onClick={tancar}>Tancar</button></main>;

/** La pantalla de les coses de la llista: les acabades i les que queden. */
export function pantallaPuntuals({ acabats, pendents }: { acabats: { nom: string; dia: Data }[]; pendents: string[] }, mes: number, solta: string): Pantalla[] {
  const falten = pendents.length ? `${pendents.length === 1 ? 'Queda pendent' : 'Queden pendents'}: ${llista(pendents)}.` : '';
  if (!acabats.length && !falten) return [];
  return [{
    dalt: acabats.length ? 'Has acabat' : solta,
    titol: acabats.length === 1 ? acabats[0].nom : acabats.length ? `${acabats.length} coses` : pendents.length === 1 ? pendents[0] : `${pendents.length} pendents`,
    text: acabats.length === 1 ? `${textFet(acabats[0])} ${falten}` : acabats.length ? `${llista(acabats.map((x) => x.nom))}. ${falten}` : `${pendents.length === 1 ? 'Encara no està fet.' : `${llista(pendents)}.`} Continua en la llista fins que el marques o l’arxives.`,
    art: <div class="peces dos" aria-hidden="true">{[0, 1, 2, 0].map((f, n) => acabats.length ? <span key={n} style={{ background: xic(mes, 3, f) }} /> : <span key={n} class="buida" />)}</div>,
  }];
}

export function Resum({ diari, setmana: l, tancar }: { diari: Diari; setmana: Data; tancar: () => void }) {
  const [r, posaR] = useState<ResumSetmana>();
  const [puntuals, posaPuntuals] = useState<Puntual[]>([]);
  const [error, posaError] = useState(false);
  useEffect(() => {
    void Promise.all([diari.setmana(l), diari.setmana(suma(l, -7)), diari.llista('objectius'), diari.llista('puntuals')]).then(([dies, abans, o, p]) => {
      posaPuntuals(p);
      posaR(resumSetmana(l, dies, abans, o, p));
      return marcaVist(diari, l);
    }).catch(() => posaError(true));
  }, [diari, l]);

  if (error) return <NoHaAnat tancar={tancar} />;
  if (!r) return <main class="full" aria-busy="true" />;

  const mes = numMes(suma(l, 3));
  const seguent = suma(l, 7);
  const pantalles: Pantalla[] = [{
    dalt: 'La teua setmana', titol: rang(l, suma(l, 6)), text: `${textDies(r)}${r.dies.some((d) => d.anotat && d.anim === undefined) ? ' En fosc, els dies anotats sense l’ànim.' : ''}`,
    art: (
      <div class="peces tres" role="img" aria-label={`Dies anotats: ${llista(r.dies.filter((d) => d.anotat).map((d) => nomDia(d.data))) || 'cap'}`}>
        {r.dies.map((d) => d.anim !== undefined
          ? <span key={d.data} style={{ background: xic(numMes(d.data), tram(d.anim), variant(d.data)) }} />
          : <span key={d.data} class={d.anotat ? 'anotat' : 'buida'}>{inicial(d.data)}</span>)}
      </div>
    ),
  }];
  if (r.bons.si + r.bons.no) pantalles.push({
    dalt: 'Ha sigut un bon dia?', ...textBons(r.bons),
    art: (
      <div class="peces tres" role="img" aria-label={r.dies.map((d) => `${nomDia(d.data)}: ${d.bonDia === undefined ? 'sense contestar' : d.bonDia ? 'sí' : 'no'}`).join(', ')}>
        {r.dies.map((d) => <span key={d.data} class={d.bonDia === undefined ? 'buida' : 'resposta'} style={d.bonDia === undefined ? undefined : { background: xic(mes, d.bonDia ? 4 : 0, variant(d.data)) }}><b>{inicial(d.data)}{d.bonDia === undefined ? '' : d.bonDia ? ', sí' : ', no'}</b></span>)}
      </div>
    ),
  });
  if (r.prou && r.objectius.length) pantalles.push({
    dalt: 'El que més has fet', ...textObjectius(r),
    art: (
      <div class="peces set" aria-hidden="true">
        {r.dies.map((d) => <b key={d.data}>{inicial(d.data)}</b>)}
        {r.objectius.map((o, n) => o.fets.map((fet, k) => <span key={`${n}-${k}`} class={fet ? '' : 'buida'} style={fet ? { background: objectiu(mes, o.dibuix) } : undefined} />))}
      </div>
    ),
  });
  pantalles.push(...pantallaPuntuals(r, mes, 'El teu objectiu de la setmana'));
  if (r.anim) pantalles.push({
    dalt: 'El teu ànim', ...textAnim(r.anim, TRAMS.anim),
    art: (
      <div class="setbarres" role="img" aria-label={r.dies.map((d) => `${nomDia(d.data)}: ${d.anim === undefined ? 'sense anotar' : TRAMS.anim[tram(d.anim)].toLowerCase()}`).join(', ')}>
        {r.dies.map((d) => (
          <div key={d.data}>
            <div class="tub">{d.anim !== undefined && <span style={{ height: `${Math.max(3, d.anim)}%` }}><i style={{ background: pintura(mes, tram(d.anim)) }} /></span>}</div>
            <b>{inicial(d.data)}</b>
          </div>
        ))}
      </div>
    ),
  });
  if (r.millors.length && r.millors.length < 4) {
    const m = r.millors[0], sol = r.millors.length === 1;
    const noms = llista(r.millors.map((x) => nomDia(x.data)));
    pantalles.push({
      dalt: sol ? 'El dia amb millor ànim' : 'Els dies amb millor ànim', titol: noms[0].toUpperCase() + noms.slice(1),
      text: sol && (m.frase || m.perQue) ? <>{m.frase && <>El dia en una frase: {cometes(m.frase)}<br /></>}{m.perQue && <>I això per què? {cometes(m.perQue)}</>}</> : undefined,
      art: <div class="quadre" aria-hidden="true" style={{ background: gran(numMes(m.data), tram(m.anim)) }} />,
    });
  }
  const ara = dilluns(avui());
  const planeja = seguent === ara || seguent === suma(ara, 7);
  return (
    <Marc nom="Resum de la setmana" pantalles={pantalles} tancar={tancar}
      final={planeja ? (titol) => (
        <Planeja titol={titol} mes={mes} tipus="setmana" periode={seguent} des={seguent} dalt="Setmana nova" pregunta={seguent === ara ? 'Què vols acabar esta setmana?' : 'Què vols acabar la setmana que ve?'}
          puntuals={puntuals} canvia={(n) => { diari.guardaLlista('puntuals', n); posaPuntuals(n); }} />
      ) : undefined} />
  );
}

type PropsPlaneja = { titol: { current: HTMLHeadingElement | null }; mes: number; tipus: 'setmana' | 'mes'; periode: string; des: Data; dalt: string; pregunta: string; puntuals: Puntual[]; canvia: (p: Puntual[]) => void };
export function Planeja({ titol, mes, tipus, periode, des, dalt, pregunta, puntuals, canvia }: PropsPlaneja) {
  const [nom, posaNom] = useState('');
  const meus = puntuals.filter((p) => p.tipus === tipus && p.periode === periode && !p.arxivat);
  const afig = () => {
    if (!nom.trim()) return;
    canvia([...puntuals, { id: nouId(), tipus, nom: nom.trim(), periode, des }]);
    posaNom('');
  };
  return (
    <main>
      <div class="peces cinc" aria-hidden="true">{[3, 1, 4, 0, 2, 4, 0, 3, 2, 1, 1, 3, 2, 4, 0].map((k, n) => <span key={n} style={{ background: xic(mes, k, n % 3) }} />)}</div>
      <div class="lletra marge">
        <p>{dalt}</p>
        <h1 ref={titol} tabIndex={-1} style={{ fontSize: '2rem' }}>{pregunta}</h1>
        {meus.length > 0 && <div>{meus.map((p) => <div class="linia" key={p.id}><strong>{p.nom}</strong></div>)}</div>}
        <form class="fila" onSubmit={(e) => { e.preventDefault(); afig(); }}>
          <input class="camp" aria-label={tipus === 'mes' ? 'Un objectiu per al mes' : 'Un objectiu per a la setmana'} placeholder={tipus === 'mes' ? 'Fer la taula' : 'Acabar el llibre'} maxLength={80} value={nom} onInput={(e) => posaNom(e.currentTarget.value)} />
          <button class="boto" style={{ width: 'auto' }} disabled={!nom.trim()}>Afegir</button>
        </form>
        <p class="suau">Si no vols posar res, toca «Acabar».</p>
      </div>
    </main>
  );
}
