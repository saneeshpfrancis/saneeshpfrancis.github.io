import * as THREE from 'three';

/** Main circular scale (0–360°, half-degree divisions) drawn on a canvas. */
export function makeScaleTexture(outerUnits: number) {
  const S = 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  const cx = S / 2;
  const pxPerUnit = S / 2 / outerUnits;
  const R = (u: number) => u * pxPerUnit;

  ctx.clearRect(0, 0, S, S);
  // brushed dark ring
  const grad = ctx.createRadialGradient(cx, cx, R(outerUnits * 0.62), cx, cx, R(outerUnits));
  grad.addColorStop(0, '#3a3a3c');
  grad.addColorStop(0.55, '#4a4a4d');
  grad.addColorStop(1, '#2c2c2e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cx, R(outerUnits), 0, Math.PI * 2);
  ctx.arc(cx, cx, R(outerUnits * 0.6), 0, Math.PI * 2, true);
  ctx.fill();

  ctx.translate(cx, cx);
  ctx.strokeStyle = '#f2f2f2';
  ctx.fillStyle = '#f2f2f2';
  ctx.lineCap = 'butt';

  for (let a = 0; a < 720; a++) {
    const deg = a * 0.5;
    const major = a % 20 === 0; // every 10 deg
    const mid = a % 10 === 0; // every 5 deg
    const rOut = R(outerUnits * 0.985);
    const rIn = major ? R(outerUnits * 0.9) : mid ? R(outerUnits * 0.925) : R(outerUnits * 0.95);
    ctx.save();
    ctx.rotate(deg * (Math.PI / 180));
    ctx.lineWidth = major ? 5 : mid ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(rOut, 0);
    ctx.lineTo(rIn, 0);
    ctx.stroke();
    if (major) {
      ctx.translate(R(outerUnits * 0.855), 0);
      ctx.rotate(Math.PI / 2);
      ctx.font = 'bold 42px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(deg), 0, 0);
    }
    ctx.restore();
  }

  // engraved brand text
  ctx.save();
  ctx.rotate(Math.PI * 0.78);
  ctx.font = 'bold 46px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(230,230,230,0.75)';
  ctx.textAlign = 'center';
  const label = 'SPECTROMETER';
  const rad = R(outerUnits * 0.7);
  for (let i = 0; i < label.length; i++) {
    const t = (i - (label.length - 1) / 2) * 0.062;
    ctx.save();
    ctx.rotate(t);
    ctx.translate(rad, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillText(label[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Small vernier scale plate (30 divisions) */
export function makeVernierTexture(label: string) {
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c9ced3';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8ecef';
  ctx.fillRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#20242a';
  ctx.fillStyle = '#20242a';
  for (let i = 0; i <= 30; i++) {
    const x = 40 + (i * (W - 80)) / 30;
    const major = i % 10 === 0;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 150);
    ctx.lineTo(x, major ? 92 : 116);
    ctx.stroke();
    if (major) {
      ctx.font = 'bold 30px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i), x, 78);
    }
  }
  ctx.font = 'bold 30px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, W / 2, 205);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** concentric-ring "knurled" prism table top */
export function makeTableTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5b5f63';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#8e959b';
  for (let r = 18; r < S / 2; r += 16) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ctx.strokeStyle === '#8e959b' ? '#4a4e52' : '#8e959b';
  }
  // three levelling-screw pads
  ctx.fillStyle = '#9aa1a7';
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.5;
    ctx.beginPath();
    ctx.arc(S / 2 + Math.cos(a) * S * 0.34, S / 2 + Math.sin(a) * S * 0.34, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
