/** El service worker continua servint la versió acceptada fins que l'usuari toca «Actualitzar». */
let reg: ServiceWorkerRegistration | undefined;

export function registra(hiHaNova: () => void) {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const pregunta = () => sw.controller?.postMessage({ que: 'versio' });
  sw.addEventListener('message', (e) => { if (e.data?.que === 'versio' && e.data.versio !== __VERSIO__) hiHaNova(); });
  sw.addEventListener('controllerchange', pregunta);
  sw.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL, updateViaCache: 'none' }).then((r) => {
    reg = r;
    pregunta();
    // La resta de mesos es baixa quan l'app ja està en marxa.
    void sw.ready.then((x) => x.active?.postMessage({ que: 'dibuixos' }));
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void reg?.update().catch(() => {}); });
}

export async function accepta() {
  const sw = navigator.serviceWorker;
  await new Promise<void>((fet) => {
    sw.addEventListener('message', (e) => { if (e.data?.que === 'acceptada') fet(); });
    sw.controller?.postMessage({ que: 'accepta' });
    setTimeout(fet, 4000);
  });
  location.reload();
}
