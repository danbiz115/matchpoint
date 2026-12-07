function viaImg(file: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); ok(im); };
    im.onerror = () => { URL.revokeObjectURL(url); bad(new Error('image')); };
    im.src = url;
  });
}

/** Phone photos are several MB; store a JPEG no larger than `max` px on its long side. */
export async function shrinkImage(file: Blob, max = 1600, quality = 0.82): Promise<Blob> {
  const src: ImageBitmap | HTMLImageElement =
    'createImageBitmap' in window ? await createImageBitmap(file).catch(() => viaImg(file)) : await viaImg(file);
  const f = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * f));
  c.height = Math.max(1, Math.round(src.height * f));
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('encode'))), 'image/jpeg', quality));
}
