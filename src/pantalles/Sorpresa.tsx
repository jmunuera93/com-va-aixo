import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { dataLlarga, numMes, type Data } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { franja, xic } from '../nucli/dibuixos';
import type { Dia } from '../nucli/model';
import { sorpresaDe } from '../nucli/sorpresa';

const MUR = [4, 0, 3, 1, 2, 4, 3, 4, 0, 0, 3, 1, 4, 1, 3, 2, 0, 4, 3, 4, 1, 0, 3, 2, 1, 4, 0];
/** Fa el títol més menut si porta una paraula molt llarga, perquè no es talle. */
export const mida = (t: string, max: number) => `${Math.min(max, 290 / (Math.max(...t.split(/\s+/).map((x) => x.length)) * 0.6)) / 17}rem`;

const Mur = ({ mes, children }: { mes: number; children: ComponentChildren }) => (
  <div class="sorpresa">
    <div class="mur" aria-hidden="true">{MUR.map((k, n) => <span key={n} style={{ background: xic(mes, k, (n * 2 + (n >> 1)) % 3) }} />)}</div>
    <main>{children}</main>
  </div>
);

type PropsTargeta = { mes: number; art: number; classe: string; num?: string; cap: string; max: number; boto: string; onBoto: () => void; children?: ComponentChildren };
function Targeta({ mes, art, classe, num, cap, max, boto, onBoto, children }: PropsTargeta) {
  const titol = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { window.scrollTo(0, 0); titol.current?.focus({ preventScroll: true }); }, [cap]);
  return (
    <section class="targeta">
      <div class="franja" aria-hidden="true" style={{ background: franja(mes, art) }} />
      <div class="dins">
        <div class="dalt suau"><span>{classe}</span><span>{num}</span></div>
        <h1 ref={titol} tabIndex={-1} style={{ fontSize: mida(cap, max) }}>{cap}</h1>
        {children}
        <button type="button" class="boto" onClick={onBoto}>{boto}</button>
      </div>
    </section>
  );
}

const llig = (diari: Diari, data: Data, tancar: () => void) => {
  const [dia, posaDia] = useState<Dia>();
  useEffect(() => { void diari.diaOBuit(data).then(posaDia, () => tancar()); }, [diari, data]);
  const canvia = (x: Partial<Dia>) => { if (!dia) return; const nou = { ...dia, ...x }; posaDia(nou); diari.guardaDia(nou); };
  return [dia, canvia] as const;
};

/** En obrir: la paraula i la curiositat. `repas`: s'ha obert des del dia, no en la primera obertura. */
export function Sorpresa({ diari, data, repas, tancar }: { diari: Diari; data: Data; repas: boolean; tancar: () => void }) {
  const mes = numMes(data);
  const s = sorpresaDe(data);
  const [pas, posaPas] = useState(repas ? 1 : 0);
  const [dia, canvia] = llig(diari, data, tancar);
  if (!dia) return <main class="full" aria-busy="true" />;
  const acaba = async () => { if (!dia.sorpresaVista) canvia({ sorpresaVista: true }); await diari.buida(); tancar(); };
  return (
    <Mur mes={mes}>
      {pas === 0 ? (
        <button type="button" class="targeta tancada" onClick={() => posaPas(1)}>
          <span>{dataLlarga(data)}</span>
          <strong>Com va això?</strong>
          <span class="toca">Toca per a vore la sorpresa</span>
        </button>
      ) : pas === 1 ? (
        <Targeta mes={mes} art={3} classe="Paraula sense traducció" num="1 de 2" cap={s.paraula.text} max={50} boto="Següent" onBoto={() => posaPas(2)}>
          <p><span class="suau">En {s.paraula.llengua}</span><br />{s.paraula.significat}.</p>
        </Targeta>
      ) : (
        <Targeta mes={mes} art={1} classe="Curiositat" num="2 de 2" cap={s.curiositat.titol} max={36} boto={repas ? 'Tornar al dia' : 'Omplir el dia'} onBoto={acaba}>
          <p>{s.curiositat.text}</p>
        </Targeta>
      )}
    </Mur>
  );
}

/** En guardar el dia: la pregunta rara. Contestar és opcional. */
export function Pregunta({ diari, data, tancar }: { diari: Diari; data: Data; tancar: () => void }) {
  const mes = numMes(data);
  const [dia, canvia] = llig(diari, data, tancar);
  if (!dia) return <main class="full" aria-busy="true" />;
  return (
    <Mur mes={mes}>
      <Targeta mes={mes} art={4} classe="El dia ja està guardat. Última pregunta:" cap={sorpresaDe(data).pregunta} max={34}
        boto={dia.respostaPregunta.trim() ? 'Guardar la resposta' : 'Hui no conteste'} onBoto={async () => { await diari.buida(); tancar(); }}>
        <textarea class="camp" aria-label="La teua resposta" placeholder="La teua resposta" value={dia.respostaPregunta} onInput={(e) => canvia({ respostaPregunta: e.currentTarget.value })} />
      </Targeta>
    </Mur>
  );
}
