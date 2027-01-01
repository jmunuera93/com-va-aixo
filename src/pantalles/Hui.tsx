import { useEffect, useState } from 'preact/hooks';
import { avui, dataLlarga, dilluns, mesDe, deMes, numMes, rang, setmana, suma, type Data } from '../nucli/dates';
import { VersioNova, type Diari, type EstatGuardat } from '../nucli/diari';
import { diesMes } from '../nucli/mes';
import { MINIM_DIES, setmanaResum } from '../nucli/resum';
import { sorpresaDe } from '../nucli/sorpresa';
import { gran, objectiu, variant, xic } from '../nucli/dibuixos';
import {
  BON_DIA, PARAULES, anotat, arxiva, compta, nouId, objectiusDe, periodeDe, plansDe, puntualFet, puntualsDe, tram,
  type Barra as Quina, type Dia, type Objectiu, type Puntual,
} from '../nucli/model';
import { Barra } from './Barra';
import { Foto } from './Foto';
import { diesDes, quanCopia } from './Copia';

type Tot = { data: Data; dia: Dia; altres: (Dia | undefined)[]; objectius: Objectiu[]; puntuals: Puntual[]; paraules: string[]; resum?: Data; vist: boolean; mesNou?: string };

/** Els textos creixen amb el que s'escriu, també on Safari encara no ho fa sol. */
const creix = (e: HTMLTextAreaElement | null) => {
  if (!e || CSS.supports('field-sizing', 'content')) return;
  e.style.height = 'auto';
  if (e.scrollHeight > e.clientHeight) e.style.height = `${e.scrollHeight + 2}px`;
};

type Props = { diari: Diari; data: Data; guardat: EstatGuardat; vesA: (d: Data) => void; ajustos: () => void; sorpresa: () => void; pregunta: () => void; copia: () => void; resum: (quin: string) => void; mes: () => void };
const hora = (iso: string) => { const d = new Date(iso); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function Hui({ diari, data, guardat, vesA, ajustos, sorpresa, pregunta, copia, resum, mes: vesMes }: Props) {
  const [falta, posaFalta] = useState('');
  const [desat, posaDesat] = useState(false);
  useEffect(() => { void diari.copia().then((c) => { const n = diesDes(c); posaFalta(n === undefined || n > 7 ? quanCopia(c) : ''); }).catch(() => {}); }, [diari]);
  useEffect(() => { posaDesat(false); }, [data]);
  const [tot, posaTot] = useState<Tot>();
  const [error, posaError] = useState('');
  useEffect(() => {
    let viu = true;
    posaError('');
    void Promise.all([diari.diaOBuit(data), diari.setmana(data), diari.llista('objectius'), diari.llista('puntuals'), diari.llista('paraules'), diari.setmana(setmanaResum(data, avui())), diari.llista('vistos')])
      .then(async ([dia, altres, objectius, puntuals, paraules, resumits, vistos]) => {
        // El mes passat, si encara no se n'ha vist el resum i hi ha prou dies.
        const passat = suma(`${mesDe(avui())}-01`, -1);
        const mesNou = data === avui() && !vistos.includes(mesDe(passat)) && (await diari.dies(diesMes(passat))).filter((d) => anotat(d)).length >= MINIM_DIES ? mesDe(passat) : undefined;
        if (!viu) return;
        const l = setmanaResum(data, avui());
        posaTot({ data, dia, altres, objectius, puntuals, paraules, resum: l === dilluns(data) || resumits.some((d) => anotat(d)) ? l : undefined, vist: vistos.includes(l), mesNou });
      })
      .catch((e) => { if (viu) posaError(e instanceof VersioNova ? e.message : 'Les dades no s’han tocat. Tanca l’app i torna-la a obrir.'); });
    window.scrollTo(0, 0);
    return () => { viu = false; };
  }, [diari, data]);

  if (error) return <main class="full"><h1>No s’ha pogut llegir este dia</h1><p>{error}</p><button type="button" class="boto" onClick={() => vesA(avui())}>Tornar a hui</button></main>;
  if (!tot || tot.data !== data) return <main class="full" aria-busy="true" />;

  const { dia, puntuals } = tot;
  const mes = numMes(data);
  const esHui = data === avui();
  const mateixaSetmana = dilluns(data) === dilluns(avui());
  const canvia = (f: (d: Dia) => Partial<Dia>) => posaTot((t) => {
    if (!t) return t;
    const nou = { ...t.dia, ...f(t.dia), modificat: new Date().toISOString() };
    diari.guardaDia(nou);
    return { ...t, dia: nou };
  });
  /** Tot ja es guarda sol; açò ho confirma i, si encara no està contestada, porta a la pregunta rara. */
  const desa = async () => {
    if (!(await diari.buida())) return;
    if (dia.respostaPregunta.trim()) posaDesat(true); else pregunta();
  };
  const canviaPuntuals = (nous: Puntual[]) => { diari.guardaLlista('puntuals', nous); posaTot((t) => t && { ...t, puntuals: nous }); };
  const barra = (quina: Quina, color: number) => (
    <Barra quina={quina} valor={dia.barres[quina]} mes={mes} color={color}
      canvia={(v) => canvia((d) => { const barres = { ...d.barres }; if (v === undefined) delete barres[quina]; else barres[quina] = v; return { barres }; })} />
  );
  const dies = setmana(data).map((x, i) => (x === data ? dia : tot.altres[i]));
  const anim = dia.barres.anim;
  const k = anim === undefined ? undefined : tram(anim);
  const l = tot.resum && (tot.resum !== dilluns(data) || dies.some((d) => anotat(d))) ? tot.resum : undefined;

  return (
    <>
      <header>
        {k === undefined
          ? <div class="quadre buit" style={{ paddingTop: 'env(safe-area-inset-top)' }}><span>Ací es pintarà el quadre quan anotes l’ànim</span></div>
          : <div class="quadre" role="img" aria-label="El quadre del dia" style={{ background: gran(mes, k) }} />}
        <div class="cap marge">
          <h1>{dataLlarga(data)}</h1>
        </div>
      </header>
      <main class="seccions">
        {tot.mesNou && esHui && (
          <section class="marge">
            <div class="avis">
              <strong>El resum {deMes(numMes(`${tot.mesNou}-01`))} ja està</strong>
              <button type="button" class="boto" style={{ marginTop: '12px' }} onClick={() => resum(tot.mesNou!)}>Vore el resum del mes</button>
            </div>
          </section>
        )}
        {l && esHui && !tot.vist && l !== dilluns(data) && (
          <section class="marge">
            <div class="avis">
              <strong>El resum de la setmana ja està</strong>
              <span class="suau" style={{ display: 'block' }}>{rang(l, suma(l, 6))}</span>
              <button type="button" class="boto" style={{ marginTop: '12px' }} onClick={() => resum(l)}>Vore el resum</button>
            </div>
          </section>
        )}
        <section>
          <h2 class="marge">{esHui ? 'Què has fet hui?' : 'Què vas fer?'}</h2>
          <div class="taulells">
            {objectiusDe(tot.objectius, data, dia).map((o) => (
              <button key={o.id} type="button" aria-pressed={!!dia.objectius[o.id]}
                onClick={() => canvia((d) => { const x = { ...d.objectius }; if (x[o.id]) delete x[o.id]; else x[o.id] = true; return { objectius: x }; })}>
                <span class="peca"><span style={{ background: objectiu(mes, o.dibuix) }} /></span>
                <span class="nom"><strong>{o.nom}</strong><span class="suau">{compta(dies, o.id)} de 7 {mateixaSetmana ? 'esta setmana' : 'eixa setmana'}</span></span>
              </button>
            ))}
          </div>
          <Plans data={data} dia={dia} puntuals={puntuals} mes={mes} canviaDia={canvia} canvia={canviaPuntuals} />
        </section>
        <section class="marge">
          <h2>El cos</h2>
          <p class="suau">Toca a l’altura que vulgues, o agafa la marca i mou-la.</p>
          <div class="barres">{barra('energia', 3)}{barra('son', 0)}{barra('digestio', 1)}</div>
        </section>
        <section class="marge">
          <h2>La ment</h2>
          <div class="barres">
            {barra('anim', k ?? 2)}{barra('estres', 4)}
            <div class="columna">
              <div class="miniquadre" aria-hidden="true" style={k === undefined ? undefined : { background: gran(mes, k) }} />
              <span class="suau">El quadre de dalt canvia amb el teu ànim</span>
            </div>
          </div>
          <Paraules triades={dia.paraules} propies={tot.paraules}
            canvia={(paraules) => canvia(() => ({ paraules }))}
            afig={(p) => { const nous = [...tot.paraules, p]; diari.guardaLlista('paraules', nous); posaTot((t) => t && { ...t, paraules: nous }); }} />
          <label for="perque" style={{ fontWeight: 600, marginTop: '8px' }}>I això per què?</label>
          <textarea ref={(e) => creix(e)} id="perque" class="camp" placeholder="Escriu-ho tal com et vinga" value={dia.perQue} onInput={(e) => { const perQue = e.currentTarget.value; canvia(() => ({ perQue })); }} />
          <label for="text" style={{ fontWeight: 600, marginTop: '8px' }}>Conta’m algo</label>
          <textarea ref={(e) => creix(e)} id="text" class="camp" placeholder="Si et ve de gust" value={dia.text} onInput={(e) => { const text = e.currentTarget.value; canvia(() => ({ text })); }} />
        </section>
        <Foto key={data} diari={diari} data={data} id={dia.fotoId} canviat={(d) => posaTot((t) => (t && t.data === d.data ? { ...t, dia: { ...t.dia, fotoId: d.fotoId, modificat: d.modificat } } : t))} />
        <section class="marge">
          <h2 id="bondia">{esHui ? BON_DIA.pregunta : 'Va ser un bon dia?'}</h2>
          <div class="sino" role="group" aria-labelledby="bondia">
            {([true, false] as const).map((v) => (
              <button key={String(v)} type="button" aria-pressed={dia.bonDia === v} onClick={() => canvia((d) => ({ bonDia: d.bonDia === v ? undefined : v }))}>{v ? BON_DIA.si : BON_DIA.no}</button>
            ))}
          </div>
        </section>
        <section class="marge">
          <h2><label for="frase">El dia en una frase</label></h2>
          <textarea ref={(e) => creix(e)} id="frase" class="frase" rows={1} placeholder="Posa-li títol al dia" value={dia.frase} enterkeyhint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
            onInput={(e) => { const frase = e.currentTarget.value.replace(/\n/g, ' '); canvia(() => ({ frase })); }} />
        </section>
        <section class="marge">
          <button type="button" class="boto" disabled={!anotat(dia)} onClick={desa}>Guardar el dia</button>
          <p class="guardat" role="status">
            {guardat === 'error' ? <strong>Encara no s’ha guardat</strong>
              : guardat === 'guardant' ? <strong>Guardant…</strong>
              : anotat(dia) ? <><strong>{desat ? 'Dia guardat en este iPhone' : 'Guardat en este iPhone'}</strong><span class="suau">L’últim canvi, {avui(new Date(dia.modificat)) === avui() ? '' : 'un altre dia, '}a les {hora(dia.modificat)}. El que apuntes es guarda sol, encara que tanques l’app.</span></>
              : <span class="suau">El que apuntes es guarda sol en este iPhone.</span>}
          </p>
          <div>
            {l && (
              <div class="linia">
                <button type="button" class="toca" onClick={() => resum(l)}>
                  <span class="cap2"><span class="suau">Resum de la setmana</span><strong>{rang(l, suma(l, 6))}</strong></span>
                  <span class="suau">Vore</span>
                </button>
              </div>
            )}
            <div class="linia">
              <button type="button" class="toca" onClick={sorpresa}>
                <span class="cap2"><span class="suau">{esHui ? 'La sorpresa de hui' : 'La sorpresa del dia'}</span><strong>{sorpresaDe(data).paraula.text}</strong></span>
                <span class="suau">Tornar-la a vore</span>
              </button>
            </div>
            {dia.respostaPregunta.trim() && (
              <div class="linia">
                <button type="button" class="toca" onClick={pregunta}>
                  <span class="cap2"><span class="suau">{sorpresaDe(data).pregunta}</span><strong>{dia.respostaPregunta}</strong></span>
                  <span class="suau">Canviar</span>
                </button>
              </div>
            )}
          </div>
          {falta && anotat(dia) && (
            <div class="avis">
              <span>{falta} Si perds el mòbil, és l’única manera de recuperar el diari.</span>
              <button type="button" class="enllac" onClick={copia}>Fer una còpia</button>
            </div>
          )}
        </section>
      </main>
      <nav class="nav" aria-label="Seccions">
        <button type="button" class="boto clar" onClick={() => vesA(suma(data, -1))}>Dia d’abans</button>
        <button type="button" class="boto clar" disabled={data >= avui()} onClick={() => vesA(suma(data, 1))}>Dia de després</button>
        <button type="button" class={`boto ${esHui ? '' : 'clar'}`} aria-current={esHui ? 'page' : undefined} onClick={() => (esHui ? window.scrollTo({ top: 0, behavior: 'smooth' }) : vesA(avui()))}>Hui</button>
        <button type="button" class="boto clar" onClick={vesMes}>Mes</button>
        <button type="button" class="boto vora ample" onClick={ajustos}>Ajustos</button>
      </nav>
    </>
  );
}

function Paraules({ triades, propies, canvia, afig }: { triades: string[]; propies: string[]; canvia: (p: string[]) => void; afig: (p: string) => void }) {
  const [nova, posaNova] = useState<string>();
  const totes = [...new Set([...PARAULES, ...propies, ...triades])];
  const acaba = () => {
    const p = (nova ?? '').trim();
    posaNova(undefined);
    if (!p) return;
    const ja = totes.find((x) => x.toLocaleLowerCase('ca') === p.toLocaleLowerCase('ca'));
    const nom = ja ?? p[0].toLocaleUpperCase('ca') + p.slice(1);
    if (!ja) afig(nom);
    if (!triades.includes(nom)) canvia([...triades, nom]);
  };
  return (
    <>
      <div class="paraules" role="group" aria-label="Amb quines paraules?" style={{ marginTop: '8px' }}>
        {totes.map((p) => {
          const on = triades.includes(p);
          return <button key={p} type="button" aria-pressed={on} onClick={() => canvia(on ? triades.filter((x) => x !== p) : [...triades, p])}>{p}</button>;
        })}
        {nova === undefined && <button type="button" class="mes" onClick={() => posaNova('')}>Una altra</button>}
      </div>
      {nova !== undefined && (
        <form class="fila" onSubmit={(e) => { e.preventDefault(); acaba(); }}>
          <input class="camp" aria-label="Una paraula teua" placeholder="Una paraula teua" maxLength={24} value={nova} ref={(e) => { if (e && !e.dataset.vist) { e.dataset.vist = '1'; e.focus(); } }} onInput={(e) => posaNova(e.currentTarget.value)} />
          <button class="boto" style={{ width: 'auto' }}>Afegir</button>
        </form>
      )}
    </>
  );
}

type Esborrany = { id?: string; tipus: Puntual['tipus']; nom: string; quan: string };
type PropsPlans = { data: Data; dia: Dia; puntuals: Puntual[]; mes: number; canviaDia: (f: (d: Dia) => Partial<Dia>) => void; canvia: (p: Puntual[]) => void };

function Plans({ data, dia, puntuals, mes, canviaDia, canvia }: PropsPlans) {
  const [edita, posaEdita] = useState(false);
  const [esb, posaEsb] = useState<Esborrany>();
  const files = [...plansDe(puntuals, data, dia), ...puntualsDe(puntuals, data)];
  const ara = avui();

  const etiqueta = (p: Puntual) => {
    if (p.tipus === 'pla') return p.quan || 'Cada dia';
    if (p.periode! < periodeDe(p.tipus, data)) return p.tipus === 'setmana' ? 'D’una setmana anterior' : 'D’un mes anterior';
    if (p.tipus === 'setmana') return dilluns(data) === dilluns(ara) ? 'Esta setmana' : 'Eixa setmana';
    return mesDe(data) === mesDe(ara) ? 'Este mes' : 'Eixe mes';
  };
  const toca = (p: Puntual, on: boolean) => {
    if (p.tipus === 'pla') canviaDia((d) => { const x = { ...d.plans }; if (on) delete x[p.id]; else x[p.id] = true; return { plans: x }; });
    else canvia(puntuals.map((x) => { if (x.id !== p.id) return x; const { fet: _, ...r } = x; return on ? r : { ...r, fet: data }; }));
  };
  const guarda = () => {
    if (!esb) return;
    const nom = esb.nom.trim(), quan = esb.quan.trim() || undefined;
    if (!nom) return;
    if (esb.id) canvia(puntuals.map((p) => (p.id === esb.id ? { ...p, nom, ...(p.tipus === 'pla' ? { quan } : {}) } : p)));
    else canvia([...puntuals, esb.tipus === 'pla'
      ? { id: nouId(), tipus: 'pla', nom, quan, des: data }
      : { id: nouId(), tipus: esb.tipus, nom, periode: periodeDe(esb.tipus, data), des: data }]);
    posaEsb(undefined);
  };

  return (
    <div class="marge" style={{ paddingTop: '6px' }}>
      {files.map((p) => {
        const on = p.tipus === 'pla' ? !!dia.plans[p.id] : puntualFet(p, data);
        const text = <span class="cap2"><span class="suau">{etiqueta(p)}</span><strong>{p.nom}</strong></span>;
        return (
          <div class="linia" key={p.id}>
            {edita ? <>
              <div class="toca">{text}</div>
              <button type="button" class="enllac" aria-label={`Canviar ${p.nom}`} onClick={() => posaEsb({ id: p.id, tipus: p.tipus, nom: p.nom, quan: p.quan ?? '' })}>Canviar</button>
              <button type="button" class="enllac" aria-label={`Arxivar ${p.nom}`} onClick={() => canvia(arxiva(puntuals, p.id, data))}>Arxivar</button>
            </> : (
              <button type="button" class="toca" aria-pressed={on} onClick={() => toca(p, on)}>
                {text}
                <span aria-hidden="true" class={`marcador ${on ? 'fet' : ''}`} style={on ? { background: xic(mes, { pla: 0, setmana: 1, mes: 3 }[p.tipus], variant(data)) } : undefined} />
              </button>
            )}
          </div>
        );
      })}
      {esb ? (
        <form class="formulari" onSubmit={(e) => { e.preventDefault(); guarda(); }}>
          {!esb.id && (
            <div class="tries" role="group" aria-label="Quina classe de pla?">
              {([['pla', 'Cada dia'], ['setmana', 'Setmana'], ['mes', 'Mes']] as const).map(([t, n]) => <button key={t} type="button" aria-pressed={esb.tipus === t} onClick={() => posaEsb({ ...esb, tipus: t })}>{n}</button>)}
            </div>
          )}
          <label for="pla-nom" style={{ fontWeight: 600 }}>Què vols fer?</label>
          <input id="pla-nom" class="camp" maxLength={80} value={esb.nom} placeholder={{ pla: 'Sense pantalles', setmana: 'Acabar el llibre', mes: 'Fer la taula' }[esb.tipus]} onInput={(e) => posaEsb({ ...esb, nom: e.currentTarget.value })} />
          {esb.tipus === 'pla' && <>
            <label for="pla-quan" style={{ fontWeight: 600 }}>Quan?</label>
            <input id="pla-quan" class="camp" maxLength={40} value={esb.quan} placeholder="Després de sopar" onInput={(e) => posaEsb({ ...esb, quan: e.currentTarget.value })} />
          </>}
          <button class="boto" disabled={!esb.nom.trim()}>Guardar</button>
          <button type="button" class="boto clar" onClick={() => posaEsb(undefined)}>Deixar-ho estar</button>
        </form>
      ) : (
        <div class="linia" style={{ justifyContent: 'space-between' }}>
          <button type="button" class="enllac" onClick={() => { posaEdita(false); posaEsb({ tipus: 'pla', nom: '', quan: '' }); }}>Afegir un pla</button>
          {files.length > 0 && <button type="button" class="enllac" onClick={() => posaEdita(!edita)}>{edita ? 'Fet' : 'Canviar'}</button>}
        </div>
      )}
    </div>
  );
}
