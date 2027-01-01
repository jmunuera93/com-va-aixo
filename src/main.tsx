import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import './estils.css';
import { accepta, registra } from './nucli/actualitza';
import { BaseIDB, BaseMemoria, type Base } from './nucli/base';
import { avui, diaSetmana, dilluns, mesDe, type Data } from './nucli/dates';
import { ultimDia } from './nucli/mes';
import { Diari, hiHaDiari, type EstatGuardat } from './nucli/diari';
import { Ajustos } from './pantalles/Ajustos';
import { Instalar, PrimerUs } from './pantalles/Entrada';
import { Hui } from './pantalles/Hui';
import { ResumMes } from './pantalles/ResumMes';
import { Mes } from './pantalles/Mes';
import { Resum } from './pantalles/Resum';
import { Copia, Restaura } from './pantalles/Copia';
import { Pregunta, Sorpresa } from './pantalles/Sorpresa';

const base: Base = __DEMO__ ? new BaseMemoria() : new BaseIDB();
const instalada = () => __DEMO__ || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

type Estat = 'carregant' | 'instalar' | 'primer' | 'error' | Diari;

function App() {
  const [estat, posa] = useState<Estat>('carregant');
  const [data, posaData] = useState<Data>(avui);
  const [ajustos, posaAjustos] = useState(false);
  const [guardat, posaGuardat] = useState<EstatGuardat>('be');
  const [nova, posaNova] = useState(false);
  const [sorpresa, posaSorpresa] = useState<'no' | 'primera' | 'repas' | 'pregunta'>('no');
  const [copia, posaCopia] = useState(false);
  /** Els resums per vore, un darrere de l'altre: el dilluns d'una setmana o un mes ('2027-01'). */
  const [resums, posaResums] = useState<string[]>([]);
  const resum = resums[0];
  const posaResum = (x?: string) => posaResums(x ? [x] : []);
  const tancaResum = () => posaResums((x) => x.slice(1));
  /** El dia triat en la pantalla del mes, si és la que es veu. */
  const [mes, posaMes] = useState<Data>();
  const [restaura, posaRestaura] = useState(false);
  const ref = useRef(estat);
  ref.current = estat;

  /** La sorpresa ix en la primera obertura de cada dia. Si no es pot llegir el dia, «Hui» ja ho explica. */
  const tocaSorpresa = async (diari: Diari) => { try { return !(await diari.dia(avui()))?.sorpresaVista; } catch { return false; } };
  const obri = async (diari: Diari) => {
    diari.enCanviar = posaGuardat;
    const toca = await tocaSorpresa(diari);
    posaData(avui()); posaAjustos(false); posaCopia(false); posaRestaura(false); posaResum(undefined); posaMes(undefined); posaGuardat('be'); posaSorpresa(toca ? 'primera' : 'no'); posa(diari);
  };
  const comenca = () => {
    if (!instalada()) return posa('instalar');
    // Si la base no s'obri, mai es pren com si fora el primer ús.
    hiHaDiari(base).then((n) => { if (n) void obri(new Diari(base)); else posa('primer'); }, () => posa('error'));
  };

  useEffect(() => {
    comenca();
    if (!__DEMO__) registra(() => posaNova(true));
    let eraHui: Data | undefined;
    const guarda = () => { if (ref.current instanceof Diari) void ref.current.buida(); };
    const visible = () => {
      if (document.visibilityState === 'hidden') { eraHui = avui(); guarda(); }
      else if (eraHui && eraHui !== avui()) {
        // Ha canviat el dia mentre l'app estava en segon pla.
        const vell = eraHui;
        posaData((d) => (d === vell ? avui() : d));
        const diari = ref.current;
        if (diari instanceof Diari) void tocaSorpresa(diari).then((toca) => { if (toca) { posaData(avui()); posaAjustos(false); posaCopia(false); posaResum(undefined); posaMes(undefined); posaSorpresa('primera'); } });
      }
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pagehide', guarda);
    return () => { document.removeEventListener('visibilitychange', visible); window.removeEventListener('pagehide', guarda); };
  }, []);

  if (estat === 'carregant') return null;
  if (estat === 'instalar') return <Instalar />;
  if (estat === 'error') return <main class="full"><h1>No s’ha pogut obrir</h1><p>El diari no s’ha tocat. Tanca l’app del tot i torna-la a obrir.</p><button type="button" class="boto" onClick={comenca}>Tornar-ho a provar</button></main>;
  if (estat === 'primer') return restaura
    ? <Restaura base={base} tornar={() => posaRestaura(false)} fet={() => void obri(new Diari(base))} />
    : <PrimerUs base={base} onObert={obri} restaura={() => posaRestaura(true)} />;

  return (
    <>
      {__DEMO__ && <p class="avis">Açò és una prova per a tocar. Res del que poses es guarda.</p>}
      <div class="avisos">
        {guardat === 'error' && (
          <div class="avis fort" role="alert">
            <span>No s’ha pogut guardar. No tanques l’app: el que has escrit encara està ací. Potser falta espai en el mòbil.</span>
            <button type="button" class="boto clar" onClick={() => void estat.buida()}>Tornar a guardar</button>
          </div>
        )}
        {nova && guardat !== 'error' && sorpresa === 'no' && !resum && (
          <div class="avis" role="status">
            <span>Hi ha una versió nova de l’app. El diari no canvia.</span>
            <div class="fila">
              <button type="button" class="boto" onClick={async () => { if (await estat.buida()) await accepta(); }}>Actualitzar</button>
              <button type="button" class="boto vora" onClick={() => posaNova(false)}>Més tard</button>
            </div>
          </div>
        )}
      </div>
      {copia
        ? <Copia base={base} diari={estat} tornar={() => posaCopia(false)} restaurat={() => void obri(new Diari(base))} />
        : resum
        ? resum.length === 7
          ? <ResumMes key={resum} diari={estat} mes={resum} tancar={tancaResum} />
          : <Resum key={resum} diari={estat} setmana={resum} tancar={tancaResum} />
        : sorpresa === 'pregunta'
        ? <Pregunta diari={estat} data={data} tancar={() => {
            posaSorpresa('no');
            // En guardar el diumenge ve el resum de la setmana; en guardar l'últim dia del mes, el del mes.
            if (data === avui()) posaResums([...(diaSetmana(data) === 6 ? [dilluns(data)] : []), ...(data === ultimDia(data) ? [mesDe(data)] : [])]);
          }} />
        : sorpresa !== 'no'
        ? <Sorpresa key={data + sorpresa} diari={estat} data={data} repas={sorpresa === 'repas'} tancar={() => posaSorpresa('no')} />
        : ajustos
        ? <Ajustos base={base} diari={estat} tornar={() => posaAjustos(false)} copia={() => posaCopia(true)} esborrat={() => posa('primer')} />
        : mes
        ? <Mes diari={estat} dia={mes} tria={posaMes} resum={posaResum} edita={(d) => { posaData(d); posaMes(undefined); }} hui={() => { posaData(avui()); posaMes(undefined); }} />
        : <Hui diari={estat} data={data} guardat={guardat} sorpresa={() => posaSorpresa('repas')} pregunta={() => posaSorpresa('pregunta')} resum={posaResum} copia={() => posaCopia(true)} vesA={posaData} ajustos={() => posaAjustos(true)} mes={() => posaMes(data)} />}
    </>
  );
}

render(<App />, document.getElementById('app')!);
