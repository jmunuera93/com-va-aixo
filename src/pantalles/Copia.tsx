import { useEffect, useState } from 'preact/hooks';
import type { Base } from '../nucli/base';
import { ErrorCopia, MINIM, fesCopia, nomFitxer, obriCopia, restaura, type ConfigCopia, type Contingut, type Resum } from '../nucli/copia';
import { avui, curta, distancia, numMes } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { xic } from '../nucli/dibuixos';

export const diesDes = (c: ConfigCopia) => (c.ultima ? distancia(avui(new Date(c.ultima)), avui()) : undefined);
export const quanCopia = (c: ConfigCopia) => {
  const n = diesDes(c);
  return n === undefined ? 'Encara no has fet cap còpia.' : n <= 0 ? 'L’última còpia és de hui.' : n === 1 ? 'L’última còpia és d’ahir.' : `L’última còpia és de fa ${n} dies.`;
};
const quants = (r: Resum) => (r.dies === 0 ? 'Cap dia anotat' : `${r.dies} ${r.dies === 1 ? 'dia anotat' : 'dies anotats'}${r.dies > 1 ? `, del ${curta(r.primer!)} al ${curta(r.ultim!)}` : `, el ${curta(r.primer!)}`}`);

function Camp({ id, nom, valor, canvia, veu }: { id: string; nom: string; valor: string; canvia: (v: string) => void; veu: boolean }) {
  return (
    <div>
      <label for={id} style={{ fontWeight: 600 }}>{nom}</label>
      <input id={id} class="camp" {...({ type: veu ? 'text' : 'password' } as { type: 'password' })} value={valor} autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false}
        onInput={(e) => canvia(e.currentTarget.value)} />
    </div>
  );
}

export function Copia({ base, diari, tornar, restaurat }: { base: Base; diari: Diari; tornar: () => void; restaurat: () => void }) {
  const [config, posaConfig] = useState<ConfigCopia>();
  const [canvi, posaCanvi] = useState(false);
  const [restaurant, posaRestaurant] = useState(false);
  const [veu, posaVeu] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [restaurant]);
  useEffect(() => { void diari.copia().then(posaConfig); }, [diari]);
  const guarda = (c: ConfigCopia) => { diari.guardaCopia(c); posaConfig(c); };
  if (!config) return <main class="full" aria-busy="true" />;
  if (restaurant) return <Restaura base={base} diari={diari} tornar={() => posaRestaurant(false)} fet={restaurat} />;
  return (
    <main class="full" style={{ gap: '36px' }}>
      <div class="dalt"><h1>Còpia de seguretat</h1><button type="button" class="enllac" onClick={tornar}>Tancar</button></div>
      <p>Si perds el mòbil o esborres l’app, la còpia és l’única manera de recuperar el diari. {quanCopia(config)}</p>
      {!config.contrasenya || canvi
        ? <Nova fet={(contrasenya) => { guarda({ ...config, contrasenya }); posaCanvi(false); }} tornar={canvi ? () => posaCanvi(false) : undefined} />
        : <>
          <Fer key={config.contrasenya} base={base} diari={diari} contrasenya={config.contrasenya} guardada={() => guarda({ ...config, ultima: new Date().toISOString() })} />
          <section>
            <h2>La contrasenya</h2>
            <p>Apunta-la en un lloc que no siga este mòbil. Sense ella, ningú pot obrir la còpia.</p>
            {veu && <p class="avis" style={{ fontWeight: 600, userSelect: 'text' }}>{config.contrasenya}</p>}
            <div class="dalt">
              <button type="button" class="enllac" onClick={() => posaVeu(!veu)}>{veu ? 'Amagar-la' : 'Mostrar-la'}</button>
              <button type="button" class="enllac" onClick={() => { posaVeu(false); posaCanvi(true); }}>Canviar-la</button>
            </div>
          </section>
        </>}
      <section>
        <h2>Restaurar</h2>
        <p>Recupera un diari des d’una còpia que ja tens guardada.</p>
        <button type="button" class="boto vora" onClick={() => posaRestaurant(true)}>Restaurar una còpia</button>
      </section>
    </main>
  );
}

function Nova({ fet, tornar }: { fet: (c: string) => void; tornar?: () => void }) {
  const [a, posaA] = useState('');
  const [b, posaB] = useState('');
  const [veu, posaVeu] = useState(false);
  const curt = a.length < MINIM;
  return (
    <section>
      <h2>Tria una contrasenya</h2>
      <p>La còpia ix del mòbil i per això va tancada amb contrasenya. Posa’n una de {MINIM} caràcters o més: quatre paraules soltes van bé. Si l’oblides, la còpia no es pot obrir.</p>
      {tornar && <p>Les còpies que ja tens continuen obrint-se amb la contrasenya d’abans.</p>}
      <form style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onSubmit={(e) => { e.preventDefault(); if (!curt && a === b) fet(a); }}>
        <Camp id="c1" nom="Contrasenya" valor={a} canvia={posaA} veu={veu} />
        <Camp id="c2" nom="Repetix-la" valor={b} canvia={posaB} veu={veu} />
        <div class="dalt">
          <span class="suau" role="status">{a && curt ? `Falten ${MINIM - a.length} caràcters` : b && !a.startsWith(b) ? 'No coincidixen' : ''}</span>
          <button type="button" class="enllac" onClick={() => posaVeu(!veu)}>{veu ? 'Amagar' : 'Mostrar'}</button>
        </div>
        <button class="boto" disabled={curt || a !== b}>Continuar</button>
        {tornar && <button type="button" class="boto clar" onClick={tornar}>Deixar-ho estar</button>}
      </form>
    </section>
  );
}

/** El fitxer es prepara abans, perquè iOS només obri el menú de compartir just després d'un toc. */
function Fer({ base, diari, contrasenya, guardada }: { base: Base; diari: Diari; contrasenya: string; guardada: () => void }) {
  const [f, posaF] = useState<{ fitxer: File; resum: Resum }>();
  const [estat, posaEstat] = useState<'llest' | 'pregunta' | 'feta' | 'no'>('llest');
  const [error, posaError] = useState('');
  const prepara = async () => {
    posaError('');
    try {
      if (!(await diari.buida())) throw new Error();
      const { fitxer, resum } = await fesCopia(base, contrasenya);
      // Abans d'oferir-la, es comprova que es pot tornar a obrir.
      await obriCopia(fitxer, contrasenya);
      posaF({ fitxer: new File([fitxer], nomFitxer(avui()), { type: fitxer.type }), resum });
    } catch { posaError('No s’ha pogut preparar la còpia. El diari està igual. Torna-ho a provar.'); }
  };
  useEffect(() => { void prepara(); }, []);
  const comparteix = async () => {
    if (!f) return;
    if (navigator.canShare?.({ files: [f.fitxer] })) {
      try { await navigator.share({ files: [f.fitxer] }); posaEstat('pregunta'); return; }
      catch (e) { if ((e as DOMException).name === 'AbortError') { posaEstat('no'); return; } }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f.fitxer); a.download = f.fitxer.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    posaEstat('pregunta');
  };
  return (
    <section>
      <h2>Fer una còpia</h2>
      {error ? <><p role="alert" class="avis fort">{error}</p><button type="button" class="boto" onClick={() => void prepara()}>Tornar-ho a provar</button></>
        : estat === 'pregunta' ? <>
          <p role="status" style={{ fontWeight: 600 }}>L’has pogut guardar?</p>
          <button type="button" class="boto" onClick={() => { guardada(); posaEstat('feta'); }}>Sí, ja està guardada</button>
          <button type="button" class="boto clar" onClick={() => posaEstat('no')}>No</button>
        </> : <>
          <p>{f ? `${quants(f.resum)}. Tria «Guardar en Arxius» i una carpeta d’iCloud Drive: així la còpia no es perd amb el mòbil.` : 'Preparant la còpia…'}</p>
          <button type="button" class="boto" disabled={!f} onClick={comparteix}>Guardar la còpia</button>
          {estat === 'feta' && <p role="status" style={{ fontWeight: 600 }}>Còpia feta. T’avisaré d’ací a una setmana.</p>}
          {estat === 'no' && <p role="status">No s’ha guardat cap còpia. Pots tornar-ho a provar.</p>}
        </>}
    </section>
  );
}

export function Restaura({ base, diari, tornar, fet }: { base: Base; diari?: Diari; tornar: () => void; fet: () => void }) {
  const [fitxer, posaFitxer] = useState<File>();
  const [contrasenya, posaContrasenya] = useState('');
  const [veu, posaVeu] = useState(false);
  const [ocupat, posaOcupat] = useState(false);
  const [error, posaError] = useState('');
  const [c, posaC] = useState<Contingut>();
  const comprova = async () => {
    if (!fitxer || ocupat) return;
    posaOcupat(true); posaError('');
    try { posaC(await obriCopia(fitxer, contrasenya)); }
    catch (e) { posaError(e instanceof ErrorCopia ? e.message : 'No s’ha pogut llegir el fitxer.'); }
    posaOcupat(false);
  };
  const aplica = async () => {
    if (!c || ocupat) return;
    posaOcupat(true); posaError('');
    try {
      await diari?.buida();
      await restaura(base, c, { contrasenya, ultima: c.resum.creat });
      diari?.oblida();
      void navigator.storage?.persist?.().catch(() => {});
      fet();
    } catch { posaOcupat(false); posaError('No s’ha pogut restaurar. El diari d’abans està igual.'); }
  };
  if (c) return (
    <main class="full">
      <h1>La còpia està bé</h1>
      <p><strong>{quants(c.resum)}.</strong> Feta el {curta(avui(new Date(c.resum.creat)))}.</p>
      {diari && <div class="avis"><strong>Substituirà el diari que tens ara en este mòbil.</strong> El que hages apuntat després d’esta còpia es perdrà.</div>}
      {error && <p role="alert" class="avis fort">{error}</p>}
      <div class="baix">
        <button type="button" class="boto" disabled={ocupat} onClick={aplica}>{ocupat ? 'Restaurant…' : diari ? 'Substituir el diari' : 'Restaurar el diari'}</button>
        <button type="button" class="boto clar" disabled={ocupat} onClick={tornar}>Deixar-ho estar</button>
      </div>
    </main>
  );
  return (
    <main class="full">
      <h1>Restaurar una còpia</h1>
      <p>Tria el fitxer, que acaba en «.cva», i posa la contrasenya de la còpia. Fins que no ho confirmes, no canviarà res.</p>
      <label class="boto vora fitxer">{fitxer ? fitxer.name : 'Triar el fitxer'}
        <input type="file" aria-label="Fitxer de la còpia" onChange={(e) => { posaFitxer(e.currentTarget.files?.[0]); posaError(''); }} /></label>
      <form style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} onSubmit={(e) => { e.preventDefault(); void comprova(); }}>
        <Camp id="r1" nom="Contrasenya de la còpia" valor={contrasenya} canvia={posaContrasenya} veu={veu} />
        <button type="button" class="enllac" onClick={() => posaVeu(!veu)}>{veu ? 'Amagar' : 'Mostrar'}</button>
        {error && <p role="alert" class="avis fort">{error}</p>}
        <button class="boto" disabled={!fitxer || !contrasenya || ocupat}>{ocupat ? 'Comprovant…' : 'Comprovar la còpia'}</button>
        <button type="button" class="boto clar" onClick={tornar}>Deixar-ho estar</button>
      </form>
      <div class="sanefa" aria-hidden="true" style={{ marginTop: 'auto' }}>{[0, 1, 2, 3, 4].map((k) => <span key={k} style={{ background: xic(numMes(avui()), k, 1) }} />)}</div>
    </main>
  );
}
