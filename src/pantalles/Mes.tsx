import { useEffect, useState } from 'preact/hooks';
import colors from '../dades/mesos.json';
import { MESOS, avui, deMes, mesDe, nomDia, numMes, diaSetmana, rang, suma, type Data } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { objectiu, pintura, variant, xic } from '../nucli/dibuixos';
import { BARRES, comptesMes, diesMes, primerDia, setmanesMes } from '../nucli/mes';
import { BON_DIA, NOMS_BARRA, TRAMS, anotat, tram, type Dia, type Objectiu } from '../nucli/model';
import { INICIALS } from '../nucli/resum';

const majuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
/** El color de la paleta que té cada dibuix d'objectiu. */
const COLOR_OBJECTIU = [4, 1, 0, 3];
const COLOR_BARRA = { energia: 3, son: 0, digestio: 1, anim: 4, estres: 2 };
const dies_ = (n: number) => `${n} ${n === 1 ? 'dia' : 'dies'}`;

type Props = { diari: Diari; dia: Data; tria: (d: Data) => void; edita: (d: Data) => void; resum: (quin: string) => void; hui: () => void };
type Carregat = { mes: string; dies: Map<Data, Dia | undefined>; objectius: Objectiu[] };

export function Mes({ diari, dia: triat, tria, edita, resum, hui }: Props) {
  const mes = mesDe(triat);
  const [c, posaC] = useState<Carregat>();
  const [error, posaError] = useState(false);
  useEffect(() => {
    let viu = true;
    const dates = setmanesMes(triat).flatMap((l) => [0, 1, 2, 3, 4, 5, 6].map((i) => suma(l, i)));
    void Promise.all([diari.dies(dates), diari.llista('objectius')])
      .then(([dies, objectius]) => { if (viu) posaC({ mes, dies: new Map(dates.map((d, i) => [d, dies[i]])), objectius }); })
      .catch(() => { if (viu) posaError(true); });
    return () => { viu = false; };
  }, [diari, mes]);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  const ara = avui();
  /** En canviar de mes, tria l'últim dia anotat; si no n'hi ha, hui o el primer del mes. */
  const vesMes = async (d: Data) => {
    const dates = diesMes(d).filter((x) => x <= ara);
    try { const dies = await diari.dies(dates); tria(dates.filter((_, i) => anotat(dies[i])).at(-1) ?? (mesDe(d) === mesDe(ara) ? ara : primerDia(d))); } catch { posaError(true); }
  };

  if (error) return <main class="full"><h1>No s’ha pogut llegir el mes</h1><p>Les dades no s’han tocat. Tanca l’app i torna-la a obrir.</p><button type="button" class="boto" onClick={hui}>Tornar a hui</button></main>;
  if (!c) return <main class="full" aria-busy="true" />;

  const m = numMes(`${c.mes}-01`), nom = MESOS[m - 1];
  const dates = diesMes(`${c.mes}-01`);
  const comptes = comptesMes(dates.map((d) => c.dies.get(d)), c.objectius);
  const paleta = colors[m - 1].colors;
  const abans = suma(primerDia(triat), -1), despres = suma(dates[dates.length - 1], 1);
  const d = c.dies.get(triat), anim = d?.barres.anim;
  const sensAnim = dates.some((x) => anotat(c.dies.get(x)) && c.dies.get(x)!.barres.anim === undefined);
  const setmanes = setmanesMes(`${c.mes}-01`).filter((l) => suma(l, 6) <= ara && [0, 1, 2, 3, 4, 5, 6].some((i) => anotat(c.dies.get(suma(l, i)))));
  const etiqueta = (x?: Dia) => (!anotat(x) ? 'sense anotar' : x!.barres.anim === undefined ? 'anotat, sense l’ànim' : `ànim ${TRAMS.anim[tram(x!.barres.anim)].toLowerCase()}`);

  return (
    <div class="mes">
      <header class="marge">
        <div class="dalt">
          <h1>{majuscula(nom)}</h1>
          <div class="fletxes">
            <button type="button" aria-label={`Anar a ${MESOS[numMes(abans) - 1]}`} onClick={() => void vesMes(abans)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg></button>
            <button type="button" aria-label={`Anar a ${MESOS[numMes(despres) - 1]}`} disabled={despres > ara} onClick={() => void vesMes(despres)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" /></svg></button>
          </div>
        </div>
        <p class="suau">{comptes.anotats ? `${dies_(comptes.anotats)} ${comptes.anotats === 1 ? 'pintat' : 'pintats'}` : 'Cap dia pintat encara'}{c.mes.slice(0, 4) === ara.slice(0, 4) ? '' : `, ${c.mes.slice(0, 4)}`}</p>
      </header>
      <main class="seccions" style={{ paddingTop: '8px' }}>
        <section>
          <div class="mosaic">
            {INICIALS.map((x) => <b key={x} aria-hidden="true">{x}</b>)}
            {dates.map((x, i) => {
              const y = c.dies.get(x), ple = anotat(y), a = y?.barres.anim;
              return (
                <button key={x} type="button" disabled={x > ara} aria-pressed={x === triat} aria-label={`${Number(x.slice(8))} ${deMes(m)}, ${x > ara ? 'encara no ha arribat' : etiqueta(y)}`}
                  class={ple && a === undefined ? 'anotat' : ''} onClick={() => tria(x)}
                  style={{ gridColumnStart: i === 0 ? diaSetmana(x) + 1 : undefined, background: a !== undefined ? xic(m, tram(a), variant(x)) : undefined }}>
                  <span>{Number(x.slice(8))}</span>
                </button>
              );
            })}
          </div>
          {sensAnim && <p class="suau marge">En fosc, els dies anotats sense l’ànim.</p>}
        </section>
        <section class="marge">
          <div class="triat" aria-live="polite">
            <div class={anotat(d) && anim === undefined ? 'anotat' : ''} aria-hidden="true" style={anim === undefined ? undefined : { background: xic(m, tram(anim), variant(triat)) }} />
            <div>
              <h2>{majuscula(nomDia(triat))}</h2>
              {d?.bonDia !== undefined && <p class="suau">Un bon dia? {d.bonDia ? BON_DIA.si : BON_DIA.no}</p>}
              <p>{d?.frase.trim() || (!anotat(d) ? (triat === ara ? 'Encara no has anotat res.' : 'Este dia no vas anotar res.') : anim === undefined ? 'Anotat, sense frase.' : `Ànim ${TRAMS.anim[tram(anim)].toLowerCase()}.`)}</p>
            </div>
          </div>
          <button type="button" class="boto vora" onClick={() => edita(triat)}>{anotat(d) ? 'Obrir este dia' : 'Omplir este dia'}</button>
        </section>
        {comptes.bons.si + comptes.bons.no > 0 && (
          <section class="marge">
            <h2>Han sigut bons dies?</h2>
            <div class="bons">
              {([['si', 4], ['no', 0]] as const).map(([q, k]) => (
                <div key={q}>
                  <span aria-hidden="true" style={{ background: xic(m, k, 1) }} />
                  <strong>{comptes.bons[q]}</strong>
                  <span class="suau">{q === 'si' ? BON_DIA.si : BON_DIA.no}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {comptes.objectius.length > 0 && (
          <section class="marge">
            <h2>Objectius</h2>
            {comptes.objectius.map((o, i) => (
              <div class="objmes" key={i}>
                <span aria-hidden="true" style={{ background: objectiu(m, o.dibuix) }} />
                <div>
                  <div class="dalt"><strong>{o.nom}</strong><span class="suau">{o.si} sí, {o.no} no</span></div>
                  <div class="fil" aria-hidden="true"><i style={{ width: `${(o.si / (o.si + o.no)) * 100}%`, background: paleta[COLOR_OBJECTIU[o.dibuix]] }} /></div>
                </div>
              </div>
            ))}
            <p class="suau">Només compten els dies anotats.</p>
          </section>
        )}
        {BARRES.some((b) => comptes.barres[b]) && (
          <section class="marge">
            <h2>Com ha anat el mes</h2>
            <div class="mitjanes">
              {BARRES.map((b) => {
                const v = comptes.barres[b];
                return (
                  <div key={b}>
                    <div class="tub" aria-hidden="true">{v && <span style={{ height: `${Math.max(3, v.mitjana)}%` }}><i style={{ background: pintura(m, COLOR_BARRA[b]) }} /></span>}</div>
                    <strong>{NOMS_BARRA[b]}</strong>
                    <span>{v ? TRAMS[b][tram(v.mitjana)] : 'Sense anotar'}</span>
                  </div>
                );
              })}
            </div>
            <p class="suau">La mitjana de cada barra en els dies que l’has anotada.</p>
          </section>
        )}
        {comptes.paraules.length > 0 && (
          <section class="marge">
            <h2>El que més has dit</h2>
            <div>{comptes.paraules.slice(0, 5).map((p) => <div class="linia baixa" key={p.nom}><strong style={{ flex: 1 }}>{p.nom}</strong><span class="suau">{dies_(p.dies)}</span></div>)}</div>
          </section>
        )}
        {comptes.anotats > 0 && (
          <section class="marge">
            {dates[dates.length - 1] <= ara
              ? <button type="button" class="boto" onClick={() => resum(c.mes)}>Resum {deMes(m)}</button>
              : <p class="suau">El resum {deMes(m)} eixirà l’últim dia del mes, quan el guardes.</p>}
          </section>
        )}
        {setmanes.length > 0 && (
          <section class="marge">
            <h2>Resums de setmana</h2>
            <div>{setmanes.map((l) => (
              <div class="linia baixa" key={l}><button type="button" class="toca" onClick={() => resum(l)}><strong>{rang(l, suma(l, 6))}</strong><span class="suau">Vore</span></button></div>
            ))}</div>
          </section>
        )}
      </main>
      <nav class="nav" aria-label="Seccions">
        <button type="button" class="boto clar" onClick={hui}>Hui</button>
        <button type="button" class="boto" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Mes</button>
      </nav>
    </div>
  );
}
