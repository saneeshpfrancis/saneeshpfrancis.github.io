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
    const rOut = R(outerUnits * (major ? 0.91 : mid ? 0.885 : a % 2 ? 0.845 : 0.865));
    const rIn = R(8);
    ctx.save();
    ctx.rotate(Math.PI / 2 - deg * (Math.PI / 180));
    ctx.lineWidth = major ? 5 : mid ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(rOut, 0);
    ctx.lineTo(rIn, 0);
    ctx.stroke();
    if (major) {
      ctx.translate(R(outerUnits * 0.95), 0);
      ctx.rotate(Math.PI / 2);
      ctx.font = 'bold 35px Helvetica, Arial, sans-serif';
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
  // Crop the ring's planar UVs to x = 5..9, y = -1..3 in local units.
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d9c39e';
  ctx.fillRect(0, 0, 512, 512);
  ctx.setTransform(128, 0, 0, 128, -640, 384);
  ctx.fillStyle = ctx.strokeStyle = '#20242a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Thirty vernier intervals span 29 half-degree main intervals.
  for (let i = 0; i <= 30; i++) {
    ctx.save();
    ctx.rotate(-i * (29 / 60) * Math.PI / 180);
    ctx.lineWidth = i % 5 === 0 ? 0.022 : 0.012;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(i % 5 === 0 ? 7.5 : 7.68, 0);
    ctx.stroke();
    if (i % 10 === 0) {
      ctx.translate(7.28, 0);
      ctx.rotate(-Math.PI / 2);
      ctx.font = 'bold 0.25px Arial';
      ctx.fillText(String(i), 0, 0);
    }
    ctx.restore();
  }
  ctx.rotate(-7.25 * Math.PI / 180);
  ctx.translate(6.65, 0);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold 0.26px Arial';
  ctx.fillText(label, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.repeat.set(4, 4);
  tex.offset.set(-3.25, -1.75);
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
