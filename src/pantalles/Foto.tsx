import { useEffect, useState } from 'preact/hooks';
import type { Data } from '../nucli/dates';
import type { Diari } from '../nucli/diari';
import { reduix } from '../nucli/foto';
import type { Dia } from '../nucli/model';

/** La foto del dia. `canviat` rep el dia ja guardat, encara que mentrestant s'haja canviat de pantalla. */
export function Foto({ diari, data, id, canviat }: { diari: Diari; data: Data; id?: string; canviat: (d: Dia) => void }) {
  const [url, posaUrl] = useState<string>();
  const [estat, posaEstat] = useState<'' | 'preparant' | 'segur'>('');
  const [error, posaError] = useState('');
  useEffect(() => {
    let viu = true, u = '';
    posaUrl(undefined);
    if (id) void diari.foto(id).then((f) => {
      if (!viu) return;
      if (!f) return posaError('No s’ha trobat la foto d’este dia.');
      u = URL.createObjectURL(new Blob([f], { type: 'image/jpeg' }));
      posaUrl(u);
    }).catch(() => { if (viu) posaError('No s’ha pogut llegir la foto. Tanca l’app i torna-la a obrir.'); });
    return () => { viu = false; if (u) URL.revokeObjectURL(u); };
  }, [diari, id]);

  const tria = async (e: { currentTarget: HTMLInputElement }) => {
    const camp = e.currentTarget, f = camp.files?.[0];
    if (!f) return;
    posaEstat('preparant'); posaError('');
    let foto: ArrayBuffer | undefined;
    try { foto = await reduix(f); } catch { posaError('No s’ha pogut obrir eixa foto. Prova amb una altra. El text del dia està guardat.'); }
    if (foto) try { canviat(await diari.posaFoto(data, foto)); } catch { posaError('No s’ha pogut guardar la foto. Potser falta espai en el mòbil. El text del dia no es perd.'); }
    camp.value = '';
    posaEstat('');
  };
  const lleva = async () => {
    posaError('');
    try { canviat(await diari.llevaFoto(data)); } catch { posaError('No s’ha pogut llevar la foto.'); }
    posaEstat('');
  };

  return (
    <section class="marge">
      <h2>La foto del dia</h2>
      {id && url && <img class="foto" src={url} alt="La foto del dia" />}
      {error && <p role="alert" class="avis fort">{error}</p>}
      {estat === 'segur' ? <>
        <p role="status">S’esborrarà del diari. L’original de la galeria no es toca.</p>
        <div class="fila">
          <button type="button" class="boto perill" onClick={lleva}>Sí, llevar-la</button>
          <button type="button" class="boto clar" onClick={() => posaEstat('')}>No</button>
        </div>
      </> : <>
        <label class={`boto ${id ? 'clar' : 'vora'} fitxer`}>{estat === 'preparant' ? 'Preparant la foto…' : id ? 'Canviar la foto' : 'Afegir una foto'}
          <input type="file" accept="image/*" aria-label={id ? 'Canviar la foto' : 'Afegir una foto'} disabled={estat === 'preparant'} onChange={tria} /></label>
        {id && estat === '' && <button type="button" class="enllac" style={{ alignSelf: 'flex-start' }} onClick={() => posaEstat('segur')}>Llevar la foto</button>}
      </>}
    </section>
  );
}
