// Signed distance to the straight run and two end caps of a lens. Encode
// its inward normal in red and green. Only the bevel displaces the image.
export function lensMap(doc: Document, width: number, height: number) {
  const canvas = doc.createElement('canvas');
  const w = (canvas.width = Math.max(2, Math.min(840, Math.round(width * 2))));
  const h = (canvas.height = Math.max(2, Math.min(180, Math.round(height * 2))));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(w, h);
  const radius = Math.min(width, height) / 2;
  const bevel = Math.min(12, radius * 0.43);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) * width) / w - width / 2,
        v = ((y + 0.5) * height) / h - height / 2;
      const dx = Math.sign(u) * Math.max(0, Math.abs(u) - width / 2 + radius);
      const dy = Math.sign(v) * Math.max(0, Math.abs(v) - height / 2 + radius);
      const d = Math.hypot(dx, dy);
      const z = Math.min(1, Math.max(0, (radius - d) / bevel));
      // Peak just inside the rim, then return to a flat, undistorted centre.
      const angle = (1 - z) ** 2 * (0.72 + 3.9 * z);
      const gain = (124 * angle) / Math.max(0.1, d);
      const i = 4 * (y * w + x);
      img.data[i] = 128 - dx * gain;
      img.data[i + 1] = 128 - dy * gain;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function optics(root: HTMLElement) {
  const doc = root.ownerDocument,
    win = doc.defaultView!;
  const supports = win.CSS?.supports?.('backdrop-filter', 'url("#lens")');
  if (!supports) return () => {};
  const unique = 'glass-' + win.crypto.getRandomValues(new Uint32Array(2)).join('-');
  const defs = root.querySelector('svg.gs-defs')!;
  const nodes = ['shell', 'thumb'].map((part, i) => {
    const id = unique + '-' + part;
    const filter = defs.querySelectorAll('filter')[i];
    filter.id = id;
    const image = filter.querySelector('feImage')!;
    const map = filter.querySelector('feDisplacementMap')!;
    const area = root.querySelector<HTMLElement>('.gs-' + part)!;
    let size = '';
    return (strength: number) => {
      const w = area.offsetWidth,
        h = area.offsetHeight;
      if (!w || !h || !strength) {
        area.style.removeProperty('--gs-bend');
        return;
      }
      if (size !== w + 'x' + h) {
        const texture = lensMap(doc, w, h);
        if (!texture) return;
        size = w + 'x' + h;
        image.setAttribute('href', texture);
      }
      map.setAttribute('scale', String((i ? 0.36 : 0.215) * strength));
      area.style.setProperty('--gs-bend', 'url("#' + id + '")');
    };
  });
  return (strength: number) => nodes.forEach((update) => update(strength));
}
