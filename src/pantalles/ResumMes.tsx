import { useEffect, useState } from 'preact/hooks';
import { MESOS, avui, deMes, diaSetmana, mesDe, nomDia, numMes, suma, type Data } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { gran, objectiu, pintura, variant, xic } from '../nucli/dibuixos';
import { diesMes, reparteix, resumMes, textFrase, textObjectiuMes, textParaula, type ResumMes as Dades } from '../nucli/mes';
import { NOMS_BARRA, TRAMS, anotat, tram, type Dia, type Puntual } from '../nucli/model';
import { MINIM_DIES, textAnim, textBons } from '../nucli/resum';
import { Marc, NoHaAnat, Planeja, cometes, marcaVist, pantallaPuntuals, type Pantalla } from './Resum';

const MAX_FOTOS = 9;
const columnes = (n: number) => (n <= 4 ? 'dos' : n <= 9 ? 'tres' : n <= 16 ? 'mur4' : n <= 20 ? 'cinc' : 'mur6');
const GIRS = [0, 90, 270, 180];

/** Un mur amb un taulell per dia, girats com en els taulells de veritat. */
const Mur = ({ n, fons }: { n: number; fons: (i: number) => string }) => {
  const c = columnes(n), k = { dos: 2, tres: 3, mur4: 4, cinc: 5, mur6: 6 }[c]!;
  return <div class={`peces ${c}`} aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} style={{ background: fons(i), transform: `rotate(${GIRS[((i % k) % 2) + (Math.floor(i / k) % 2) * 2]}deg)` }} />)}</div>;
};

function Fotos({ diari, fotos }: { diari: Diari; fotos: { id: string; dia: Data }[] }) {
  const [urls, posaUrls] = useState<string[]>([]);
  useEffect(() => {
    let viu = true;
    const fetes: string[] = [];
    void (async () => {
      for (const f of fotos) {
        const b = await diari.foto(f.id).catch(() => undefined);
        if (!viu) return;
        fetes.push(b ? URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) : '');
        posaUrls([...fetes]);
      }
    })();
    return () => { viu = false; for (const u of fetes) if (u) URL.revokeObjectURL(u); };
  }, [fotos.map((f) => f.id).join()]);
  return (
    <div class="fotos" style={{ gridTemplateColumns: `repeat(${fotos.length === 1 ? 1 : fotos.length <= 4 ? 2 : 3}, 1fr)` }}>
      {fotos.map((f, i) => (urls[i] ? <img key={f.id} src={urls[i]} alt={`La foto de ${nomDia(f.dia)}`} /> : <span key={f.id} />))}
    </div>
  );
}

export function ResumMes({ diari, mes: quin, tancar }: { diari: Diari; mes: string; tancar: () => void }) {
  const primer = `${quin}-01`, dates = diesMes(primer);
  const [r, posaR] = useState<Dades>();
  const [dies, posaDies] = useState<(Dia | undefined)[]>([]);
  const [puntuals, posaPuntuals] = useState<Puntual[]>([]);
  const [error, posaError] = useState(false);
  useEffect(() => {
    void Promise.all([diari.dies(dates), diari.dies(diesMes(suma(primer, -1))), diari.llista('objectius'), diari.llista('puntuals')]).then(([d, abans, o, p]) => {
      posaDies(d); posaPuntuals(p); posaR(resumMes(primer, d, abans, o, p));
      return marcaVist(diari, quin);
    }).catch(() => posaError(true));
  }, [diari, quin]);
  if (error) return <NoHaAnat tancar={tancar} />;
  if (!r) return <main class="full" aria-busy="true" />;

  const m = numMes(primer), nom = MESOS[m - 1];
  const fosc = dies.some((d) => anotat(d) && d!.barres.anim === undefined);
  const pantalles: Pantalla[] = [{
    dalt: 'El teu mes', titol: nom[0].toUpperCase() + nom.slice(1),
    text: `${r.anotats === dates.length ? `Has anotat els ${r.anotats} dies.` : `Has anotat ${r.anotats} dels ${dates.length} dies.`}${r.prou ? '' : ' Amb tan pocs dies no es poden traure conclusions.'}${fosc ? ' En fosc, els dies anotats sense l’ànim.' : ''}`,
    art: (
      <div class="peces set" aria-hidden="true">
        {dates.map((d, i) => {
          const a = dies[i]?.barres.anim;
          return <span key={d} class={a !== undefined ? '' : anotat(dies[i]) ? 'anotat' : 'buida'} style={{ gridColumnStart: i ? undefined : diaSetmana(d) + 1, background: a === undefined ? undefined : xic(m, tram(a), variant(d)) }} />;
        })}
      </div>
    ),
  }];
  if (r.bons.si + r.bons.no) pantalles.push({
    dalt: 'Han sigut bons dies?', ...textBons(r.bons),
    art: <Mur n={r.bons.si + r.bons.no} fons={(i) => xic(m, i < r.bons.si ? 4 : 0, i % 3)} />,
  });
  if (r.prou && r.objectius.length) pantalles.push({
    dalt: 'El que més has fet', ...textObjectiuMes(r),
    art: r.primers.length === 1 ? <Mur n={r.primers[0].si} fons={() => objectiu(m, r.primers[0].dibuix)} />
      : <div class="peces dos" aria-hidden="true">{(r.primers.length ? r.primers : r.resta).map((o) => <span key={o.id} class={r.primers.length ? '' : 'buida'} style={r.primers.length ? { background: objectiu(m, o.dibuix) } : undefined} />)}</div>,
  });
  pantalles.push(...pantallaPuntuals(r, m, 'El teu objectiu del mes'));
  if (r.prou && r.paraules.length) pantalles.push({
    dalt: 'El que més has dit', ...textParaula(r.paraules),
    art: <Mur n={r.paraules[0].dies} fons={(i) => xic(m, [3, 1, 4, 0, 2][i % 5], i % 3)} />,
  });
  const cos = (['energia', 'son', 'digestio'] as const).flatMap((b) => { const v = r.barres[b]; return v && v.dies >= MINIM_DIES ? [{ b, v: v.mitjana }] : []; });
  if (cos.length) pantalles.push({
    dalt: 'De mitjana', titol: 'El cos', text: 'La mitjana dels dies que ho has anotat.',
    art: (
      <div class="trio" aria-hidden="true">
        {cos.map((x) => <div key={x.b}><div class="tub"><span style={{ height: `${Math.max(3, x.v)}%` }}><i style={{ background: pintura(m, { energia: 3, son: 0, digestio: 1 }[x.b]) }} /></span></div><strong>{NOMS_BARRA[x.b]}</strong><span class="suau">{TRAMS[x.b][tram(x.v)]}</span></div>)}
      </div>
    ),
  });
  const anim = r.barres.anim;
  if (anim && anim.dies >= MINIM_DIES) {
    const vell = r.abans?.comptes.barres.anim;
    pantalles.push({
      dalt: 'El teu ànim', ...textAnim({ ...anim, abans: vell && vell.dies >= MINIM_DIES ? vell.mitjana : undefined }, TRAMS.anim, { de: 'Del mes anterior', que: 'que el mes anterior' }),
      art: <div class="quadre" aria-hidden="true" style={{ background: gran(m, tram(anim.mitjana)) }} />,
    });
  }
  if (r.fotos.length) pantalles.push({
    dalt: `Les fotos ${deMes(m)}`, titol: r.fotos.length === 1 ? '1 foto' : `${r.fotos.length} fotos`,
    text: r.fotos.length > MAX_FOTOS ? `Ací en tens ${MAX_FOTOS}.` : undefined,
    art: <Fotos diari={diari} fotos={reparteix(r.fotos, MAX_FOTOS)} />,
  });
  if (r.frase) {
    const a = dies[dates.indexOf(r.frase.dia)]?.barres.anim;
    pantalles.push({
      dalt: `Una frase ${deMes(m)}`, titol: cometes(r.frase.text), text: textFrase(r.frase),
      art: a === undefined ? <div class="peces cinc" aria-hidden="true">{[0, 1, 2, 3, 4].map((k) => <span key={k} style={{ background: xic(m, k, 1) }} />)}</div> : <div class="quadre" aria-hidden="true" style={{ background: gran(m, tram(a)) }} />,
    });
  }
  const seguent = suma(dates[dates.length - 1], 1), ara = mesDe(avui());
  const actual = mesDe(seguent) === ara;
  const planeja = actual || quin === ara;
  return (
    <Marc nom={`Resum ${deMes(m)}`} pantalles={pantalles} tancar={tancar}
      final={planeja ? (titol) => (
        <Planeja titol={titol} mes={numMes(seguent)} tipus="mes" periode={mesDe(seguent)} des={seguent} dalt="Mes nou" pregunta={actual ? 'Què vols fer este mes?' : 'Què vols fer el mes que ve?'}
          puntuals={puntuals} canvia={(n) => { diari.guardaLlista('puntuals', n); posaPuntuals(n); }} />
      ) : undefined} />
  );
}
