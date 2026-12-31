import { useEffect, useRef } from 'preact/hooks';
import { NOMS_BARRA, TRAMS, tram, type Barra as Quina } from '../nucli/model';
import { pintura } from '../nucli/dibuixos';

const ALT = 240;
const SOL = 18; // a zero encara es veu un poc de pintura: 0 no és el mateix que «sense anotar»
const UTIL = ALT - SOL;
const MANTINDRE = 180; // ms amb el dit quiet per a poder arrossegar des de qualsevol punt
const TOC = 9; // px que es pot moure el dit i continuar sent un toc

const limita = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export const altura = (v: number) => (1 - v / 100) * UTIL;
export const valorDe = (y: number) => limita(100 - (y / UTIL) * 100);

// Quan la pàgina encara es mou per inèrcia, tocar serveix per a parar-la, no per a anotar.
let ultimMoviment = -1e9;
if (typeof window !== 'undefined') window.addEventListener('scroll', () => { ultimMoviment = performance.now(); }, { passive: true });

type Props = { quina: Quina; valor?: number; mes: number; color: number; canvia: (v: number | undefined) => void };

/**
 * Tres gestos la mouen: tocar a l'altura volguda, agafar la marca de la ratlla,
 * o mantindre el dit un instant i arrossegar. Qualsevol altre moviment és desplaçar la pàgina.
 */
export function Barra({ quina, valor, mes, color, canvia }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const ara = useRef({ valor, canvia });
  ara.current = { valor, canvia };

  useEffect(() => {
    const e = el.current!;
    const y = (clientY: number) => clientY - e.getBoundingClientRect().top;
    const posa = (v: number) => { if (v !== ara.current.valor) ara.current.canvia(v); };
    let estat: 'res' | 'dubte' | 'arrossega' = 'res';
    let x0 = 0, y0 = 0, desfas = 0;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const agafa = (d: number) => { estat = 'arrossega'; desfas = d; e.classList.add('agafada'); };
    const solta = () => { clearTimeout(espera); estat = 'res'; e.classList.remove('agafada'); };

    const inici = (t: TouchEvent) => {
      if (t.touches.length > 1) return solta();
      const { clientX, clientY } = t.touches[0];
      x0 = clientX; y0 = clientY;
      if (performance.now() - ultimMoviment < 120) return;
      const v = ara.current.valor;
      const r = e.getBoundingClientRect();
      const dy = v === undefined ? Infinity : y(clientY) - altura(v);
      // La marca: una zona de 44 × 44 al voltant del mig de la ratlla.
      if (Math.abs(dy) <= 22 && Math.abs(clientX - (r.left + r.width / 2)) <= 22) return agafa(dy);
      estat = 'dubte';
      espera = setTimeout(() => { if (estat === 'dubte') { agafa(0); posa(valorDe(y(y0))); } }, MANTINDRE);
    };
    const mou = (t: TouchEvent) => {
      const { clientX, clientY } = t.touches[0];
      if (estat === 'arrossega') { if (t.cancelable) t.preventDefault(); posa(valorDe(y(clientY) - desfas)); }
      else if (estat === 'dubte' && Math.hypot(clientX - x0, clientY - y0) > TOC) solta();
    };
    const fi = (t: TouchEvent) => {
      if (estat === 'dubte') posa(valorDe(y(y0)));
      if (estat !== 'res' && t.cancelable) t.preventDefault();
      solta();
    };
    const menu = (m: Event) => m.preventDefault();

    // Ratolí, per a l'ordinador
    const baixa = (p: PointerEvent) => {
      if (p.pointerType === 'touch' || p.button !== 0) return;
      e.setPointerCapture(p.pointerId); agafa(0); posa(valorDe(y(p.clientY)));
    };
    const passa = (p: PointerEvent) => { if (p.pointerType !== 'touch' && estat === 'arrossega') posa(valorDe(y(p.clientY))); };
    const puja = (p: PointerEvent) => { if (p.pointerType !== 'touch') solta(); };

    e.addEventListener('touchstart', inici, { passive: true });
    e.addEventListener('touchmove', mou, { passive: false });
    e.addEventListener('touchend', fi, { passive: false });
    e.addEventListener('touchcancel', solta);
    e.addEventListener('contextmenu', menu);
    e.addEventListener('pointerdown', baixa);
    e.addEventListener('pointermove', passa);
    e.addEventListener('pointerup', puja);
    e.addEventListener('pointercancel', puja);
    return () => {
      clearTimeout(espera);
      e.removeEventListener('touchstart', inici); e.removeEventListener('touchmove', mou); e.removeEventListener('touchend', fi);
      e.removeEventListener('touchcancel', solta); e.removeEventListener('contextmenu', menu);
      e.removeEventListener('pointerdown', baixa); e.removeEventListener('pointermove', passa);
      e.removeEventListener('pointerup', puja); e.removeEventListener('pointercancel', puja);
    };
  }, []);

  const tecla = (k: KeyboardEvent) => {
    const v = valor ?? 50;
    const nou = ({ ArrowUp: v + 5, ArrowRight: v + 5, ArrowDown: v - 5, ArrowLeft: v - 5, PageUp: v + 20, PageDown: v - 20, Home: 0, End: 100 } as Record<string, number>)[k.key];
    if (nou !== undefined) { k.preventDefault(); canvia(valor === undefined && k.key.startsWith('Arrow') ? 50 : limita(nou)); }
    else if ((k.key === 'Delete' || k.key === 'Backspace') && valor !== undefined) { k.preventDefault(); canvia(undefined); }
  };

  const nom = NOMS_BARRA[quina];
  const paraula = valor === undefined ? 'Sense anotar' : TRAMS[quina][tram(valor)];
  return (
    <div class="columna">
      <div ref={el} class="barra" data-barra={quina} role="slider" tabIndex={0} aria-label={nom} aria-orientation="vertical"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor} aria-valuetext={paraula} onKeyDown={tecla}>
        {valor !== undefined && (
          <div class="nivell" style={{ transform: `translateY(${altura(valor)}px)` }}>
            <span class="pintura" style={{ background: pintura(mes, color) }} />
            <span class="ratlla" />
            <span class="agafador" />
          </div>
        )}
      </div>
      <div class="peu">
        <strong>{nom}</strong>
        <span class="suau">{paraula}</span>
        {valor !== undefined && <button type="button" class="buidar" aria-label={`Buidar ${nom.toLowerCase()}`} onClick={() => canvia(undefined)}>Buidar</button>}
      </div>
    </div>
  );
}
