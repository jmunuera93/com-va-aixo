import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import './estils.css';
import { accepta, registra } from './nucli/actualitza';
import { BaseIDB, BaseMemoria, type Base } from './nucli/base';
import { avui, type Data } from './nucli/dates';
import { Diari, hiHaDiari, type EstatGuardat } from './nucli/diari';
import { Ajustos } from './pantalles/Ajustos';
import { Instalar, PrimerUs } from './pantalles/Entrada';
import { Hui } from './pantalles/Hui';

const base: Base = __DEMO__ ? new BaseMemoria() : new BaseIDB();
const instalada = () => __DEMO__ || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

type Estat = 'carregant' | 'instalar' | 'primer' | 'error' | Diari;

function App() {
  const [estat, posa] = useState<Estat>('carregant');
  const [data, posaData] = useState<Data>(avui);
  const [ajustos, posaAjustos] = useState(false);
  const [guardat, posaGuardat] = useState<EstatGuardat>('be');
  const [nova, posaNova] = useState(false);
  const ref = useRef(estat);
  ref.current = estat;

  const obri = (diari: Diari) => { diari.enCanviar = posaGuardat; posaData(avui()); posaAjustos(false); posa(diari); };
  const comenca = () => {
    if (!instalada()) return posa('instalar');
    // Si la base no s'obri, mai es pren com si fora el primer ús.
    hiHaDiari(base).then((n) => (n ? obri(new Diari(base)) : posa('primer')), () => posa('error'));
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
      }
    };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pagehide', guarda);
    return () => { document.removeEventListener('visibilitychange', visible); window.removeEventListener('pagehide', guarda); };
  }, []);

  if (estat === 'carregant') return null;
  if (estat === 'instalar') return <Instalar />;
  if (estat === 'error') return <main class="full"><h1>No s’ha pogut obrir</h1><p>El diari no s’ha tocat. Tanca l’app del tot i torna-la a obrir.</p><button type="button" class="boto" onClick={comenca}>Tornar-ho a provar</button></main>;
  if (estat === 'primer') return <PrimerUs base={base} onObert={obri} />;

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
        {nova && guardat === 'be' && (
          <div class="avis" role="status">
            <span>Hi ha una versió nova de l’app. El diari no canvia.</span>
            <div class="fila">
              <button type="button" class="boto" onClick={async () => { if (await estat.buida()) await accepta(); }}>Actualitzar</button>
              <button type="button" class="boto vora" onClick={() => posaNova(false)}>Més tard</button>
            </div>
          </div>
        )}
      </div>
      {ajustos
        ? <Ajustos base={base} diari={estat} tornar={() => posaAjustos(false)} esborrat={() => posa('primer')} />
        : <Hui diari={estat} data={data} vesA={posaData} ajustos={() => posaAjustos(true)} />}
    </>
  );
}

render(<App />, document.getElementById('app')!);
