export const COSTAT = 1600;

/**
 * Reduïx la foto i la torna a dibuixar en JPEG. Com que és un dibuix nou, no porta
 * la ubicació ni cap altra dada de l'original, que es queda en la galeria sense tocar.
 */
export async function reduix(fitxer: Blob): Promise<ArrayBuffer> {
  const url = URL.createObjectURL(fitxer);
  const llenc = document.createElement('canvas');
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const e = Math.min(1, COSTAT / Math.max(img.naturalWidth, img.naturalHeight));
    llenc.width = Math.max(1, Math.round(img.naturalWidth * e));
    llenc.height = Math.max(1, Math.round(img.naturalHeight * e));
    const c = llenc.getContext('2d');
    if (!c) throw new Error('Sense memòria per a la foto');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, llenc.width, llenc.height);
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, llenc.width, llenc.height);
    const b = await new Promise<Blob | null>((f) => llenc.toBlob(f, 'image/jpeg', 0.8));
    if (!b?.size) throw new Error('No s’ha pogut reduir la foto');
    return await b.arrayBuffer();
  } finally {
    URL.revokeObjectURL(url);
    llenc.width = llenc.height = 0; // iOS allibera així la memòria del llenç
  }
}
