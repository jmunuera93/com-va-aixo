import { useState } from 'preact/hooks';
import type { Base } from '../nucli/base';
import { avui, numMes } from '../nucli/dates';
import { creaDiari, type Diari } from '../nucli/diari';
import { objectiu, xic } from '../nucli/dibuixos';
import { objectiusInicials } from '../nucli/model';

const Sanefa = ({ mes }: { mes: number }) => <div class="sanefa" aria-hidden="true">{[0, 1, 2, 3, 4].map((k) => <span key={k} style={{ background: xic(mes, k, 0) }} />)}</div>;

export function Instalar() {
  const mes = numMes(avui());
  return (
    <main class="full">
      <Sanefa mes={mes} />
      <h1>Com va això?</h1>
      <p>Abans de començar, posa l’app en la pantalla d’inici. Ací en Safari no es pot escriure: el que apuntares no es voria després des de la icona.</p>
      <ol class="passos">
        <li><span>Obri esta pàgina en <strong>Safari</strong> i toca el botó de <strong>compartir</strong> (un quadrat amb una fletxa cap amunt). Si no el veus, toca primer els tres punts.</span></li>
        <li><span>Tria <strong>Afegir a la pantalla d’inici</strong>. En castellà, <span lang="es">«Añadir a pantalla de inicio»</span>. Si et pregunta si vols obrir-la com a app web, deixa-ho activat.</span></li>
        <li><span>Obri <strong>Com va això?</strong> des de la icona nova.</span></li>
      </ol>
    </main>
  );
}

export function PrimerUs({ base, onObert, restaura }: { base: Base; onObert: (d: Diari) => void; restaura: () => void }) {
  const mes = numMes(avui());
  const [obj, posaObj] = useState(objectiusInicials);
  const [ocupat, posaOcupat] = useState(false);
  const [error, posaError] = useState('');
  const acaba = async () => {
    if (ocupat) return;
    posaOcupat(true); posaError('');
    try {
      const diari = await creaDiari(base, obj.map((o) => ({ ...o, nom: o.nom.trim() })).filter((o) => o.nom));
      void navigator.storage?.persist?.().catch(() => {});
      onObert(diari);
    } catch { posaOcupat(false); posaError('No s’ha pogut crear el diari. Comprova que queda espai en el mòbil i torna-ho a provar.'); }
  };
  return (
    <main class="full">
      <Sanefa mes={mes} />
      <h1>Com va això?</h1>
      <p>Un diari per a tu. Tot el que apuntes queda en este iPhone. Si esborres l’app, s’esborra també el diari.</p>
      <p>Per a no perdre’l, fes una còpia de seguretat de tant en tant. L’app t’ho recordarà.</p>
      <h2 style={{ marginTop: '16px' }}>Els teus objectius</h2>
      <p>Cada dia marcaràs quins has fet. Canvia el nom del que vulgues o deixa’l en blanc si no el vols.</p>
      <div>
        {obj.map((o, i) => (
          <div class="linia" key={o.id}>
            <span aria-hidden="true" class="marcador fet" style={{ background: objectiu(mes, o.dibuix) }} />
            <input class="camp" aria-label={`Objectiu ${i + 1}`} value={o.nom} maxLength={40}
              onInput={(e) => { const nom = e.currentTarget.value; posaObj((x) => x.map((y) => (y.id === o.id ? { ...y, nom } : y))); }} />
          </div>
        ))}
      </div>
      <div class="baix">
        {error && <p role="alert" class="avis fort">{error}</p>}
        <button type="button" class="boto" disabled={ocupat} onClick={acaba}>Començar</button>
        <button type="button" class="boto vora" onClick={restaura}>Ja tinc una còpia</button>
      </div>
    </main>
  );
}
