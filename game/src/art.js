// LANTERN TIDE — procedural canvas art. Every fish, reed, lantern and ripple
// is drawn from code at run time; the game ships no image files at all.

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Draw one fish centred at (x,y), facing `dir` (+1 right, -1 left).
// `size` is body length in px; `swim` is a phase for the tail beat.
export function drawFish(ctx, sp, x, y, size, dir, swim, alpha = 1, silhouette = false) {
  const L = size, H = size * (sp.pattern === 'eel' ? 0.22 : 0.42);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(swim) * 0.22;
  const body = silhouette ? '#101c2c' : sp.body;
  const belly = silhouette ? '#101c2c' : sp.belly;
  const fin = silhouette ? '#0b1522' : sp.fin;

  // Tail fin, beating.
  ctx.save();
  ctx.translate(-L * 0.42, 0);
  ctx.rotate(wag);
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.34, -H * 0.85, -L * 0.4, -H * 0.95);
  ctx.quadraticCurveTo(-L * 0.26, 0, -L * 0.4, H * 0.95);
  ctx.quadraticCurveTo(-L * 0.34, H * 0.85, 0, 0);
  ctx.fill();
  ctx.restore();

  // Body: a teardrop with a rounded head.
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  if (!silhouette && sp.pattern === 'gradient') {
    grad.addColorStop(0, '#7a2a8a'); grad.addColorStop(0.45, sp.body);
    grad.addColorStop(0.8, '#f08a3a'); grad.addColorStop(1, sp.belly);
  } else {
    grad.addColorStop(0, body); grad.addColorStop(0.62, body); grad.addColorStop(1, belly);
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.34, -H * 0.55, -L * 0.05, -H * 0.5);
  ctx.quadraticCurveTo(-L * 0.42, -H * 0.34, -L * 0.46, 0);
  ctx.quadraticCurveTo(-L * 0.42, H * 0.34, -L * 0.05, H * 0.5);
  ctx.quadraticCurveTo(L * 0.34, H * 0.55, L * 0.5, 0);
  ctx.fill();

  if (!silhouette) {
    ctx.save();
    ctx.clip();
    if (sp.pattern === 'stripe' || sp.pattern === 'bars') {
      ctx.fillStyle = sp.pattern === 'bars' ? 'rgba(20,20,28,0.75)' : 'rgba(255,240,200,0.55)';
      const bars = sp.pattern === 'bars' ? 4 : 1;
      for (let i = 0; i < bars; i++) {
        const bx = L * (0.22 - i * 0.17);
        ctx.beginPath();
        ctx.moveTo(bx, -H * 0.55); ctx.lineTo(bx - L * 0.07, 0); ctx.lineTo(bx, H * 0.55);
        ctx.lineTo(bx + L * 0.07, H * 0.55); ctx.lineTo(bx + L * 0.02, 0); ctx.lineTo(bx + L * 0.07, -H * 0.55);
        ctx.fill();
      }
    }
    if (sp.pattern === 'patch') {
      ctx.fillStyle = 'rgba(255,250,240,0.8)';
      [[0.18, -0.14, 0.16], [-0.16, 0.12, 0.2], [0.02, 0.22, 0.12]].forEach(([px, py, pr]) => {
        ctx.beginPath(); ctx.ellipse(L * px, H * py, L * pr, H * pr * 0.9, 0.4, 0, Math.PI * 2); ctx.fill();
      });
    }
    if (sp.spots > 0) {
      const rnd = seededRandom(sp.id.length * 977 + sp.spots * 131);
      ctx.fillStyle = sp.pattern === 'stars' ? 'rgba(255,255,220,0.95)' : 'rgba(10,30,30,0.4)';
      for (let i = 0; i < sp.spots; i++) {
        const px = (rnd() - 0.55) * L * 0.8, py = (rnd() - 0.5) * H * 0.72;
        const r = sp.pattern === 'stars' ? 1.6 + rnd() * 2 : 2 + rnd() * (L * 0.035);
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
        if (sp.pattern === 'stars') {
          ctx.strokeStyle = 'rgba(255,255,220,0.7)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px - r * 2.2, py); ctx.lineTo(px + r * 2.2, py);
          ctx.moveTo(px, py - r * 2.2); ctx.lineTo(px, py + r * 2.2);
          ctx.stroke();
        }
      }
    }
    if (sp.pattern === 'scales') {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.4;
      for (let row = -2; row <= 2; row++) for (let col = 0; col < 6; col++) {
        ctx.beginPath();
        ctx.arc(L * (0.3 - col * 0.13), row * H * 0.19, L * 0.075, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }
    }
    if (sp.pattern === 'glow') {
      const glow = ctx.createRadialGradient(L * 0.34, -H * 0.1, 2, L * 0.34, -H * 0.1, L * 0.42);
      glow.addColorStop(0, 'rgba(255,240,170,0.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-L * 0.5, -H * 0.6, L, H * 1.2);
    }
    ctx.restore();

    // Dorsal + pectoral fins.
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.08, -H * 0.46);
    ctx.quadraticCurveTo(-L * 0.1, -H * 0.95, -L * 0.3, -H * 0.42);
    ctx.quadraticCurveTo(-L * 0.08, -H * 0.34, L * 0.08, -H * 0.46);
    ctx.fill();
    ctx.save();
    ctx.translate(L * 0.12, H * 0.24); ctx.rotate(0.5 + Math.sin(swim * 1.4) * 0.3);
    ctx.beginPath(); ctx.ellipse(-L * 0.07, 0, L * 0.11, H * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (sp.pattern === 'whisker') {
      ctx.strokeStyle = belly; ctx.lineWidth = Math.max(1.4, L * 0.016); ctx.lineCap = 'round';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(L * 0.44, H * 0.1 * s);
        ctx.quadraticCurveTo(L * 0.62, H * 0.3 * s, L * 0.58, H * 0.62 * s);
        ctx.stroke();
      });
    }
    if (sp.pattern === 'crown') {
      ctx.fillStyle = '#ffc93a';
      ctx.beginPath();
      const cx = L * 0.3, cy = -H * 0.52, cw = L * 0.16;
      ctx.moveTo(cx - cw / 2, cy); ctx.lineTo(cx - cw / 2, cy - H * 0.3);
      ctx.lineTo(cx - cw / 6, cy - H * 0.12); ctx.lineTo(cx, cy - H * 0.38);
      ctx.lineTo(cx + cw / 6, cy - H * 0.12); ctx.lineTo(cx + cw / 2, cy - H * 0.3);
      ctx.lineTo(cx + cw / 2, cy); ctx.closePath(); ctx.fill();
    }
    // Gill curve, eye, mouth.
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = Math.max(1.2, L * 0.014);
    ctx.beginPath(); ctx.arc(L * 0.26, 0, H * 0.36, -1.1, 1.1); ctx.stroke();
    const eyeR = sp.pattern === 'eye' ? H * 0.2 : H * 0.11;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.34, -H * 0.13, eyeR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202e'; ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.13, eyeR * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.38, -H * 0.18, eyeR * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.arc(L * 0.46, H * 0.06, H * 0.09, 0.4, 2.4); ctx.stroke();
  }
  ctx.restore();
}

// The angler on the jetty: a small hooded figure with a lantern and a rod.
// Returns the rod tip position so the caller can draw the line from it.
export function drawAngler(ctx, x, y, t, rodAngle, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.06);
  // Legs + boots.
  ctx.strokeStyle = '#26324a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -34); ctx.lineTo(-10, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -34); ctx.lineTo(14, -2); ctx.stroke();
  ctx.strokeStyle = '#171f30'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-2, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(23, -2); ctx.stroke();
  // Coat.
  const coat = ctx.createLinearGradient(0, -92, 0, -30);
  coat.addColorStop(0, '#2e6b6b'); coat.addColorStop(1, '#1c4648');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-14, -30); ctx.quadraticCurveTo(-17, -74, -7, -90);
  ctx.lineTo(11, -90); ctx.quadraticCurveTo(19, -70, 16, -30);
  ctx.quadraticCurveTo(1, -24, -14, -30); ctx.fill();
  ctx.fillStyle = '#e8b34a'; ctx.fillRect(-13, -46, 28, 5); // sash
  // Head + wide hat.
  ctx.fillStyle = '#e8b88a'; ctx.beginPath(); ctx.arc(2, -99, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14202e'; ctx.beginPath(); ctx.arc(7, -100, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.ellipse(1, -107, 24, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, -110, 12, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6a24'; ctx.fillRect(-11, -110, 24, 4);
  // Arms reaching to the rod grip.
  const gripX = 26, gripY = -72;
  ctx.strokeStyle = '#26585a'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(8, -84); ctx.quadraticCurveTo(20, -80, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -76); ctx.quadraticCurveTo(16, -66, gripX - 6, gripY + 7); ctx.stroke();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath(); ctx.arc(gripX, gripY, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 6, gripY + 7, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from grip to tip, bending with rodAngle.
  const gx = x + 26, gy = y - 72;
  const rodLen = 190;
  const tipX = gx + Math.cos(rodAngle) * rodLen;
  const tipY = gy + Math.sin(rodAngle) * rodLen;
  const bend = Math.sin(t) * 2;
  ctx.strokeStyle = '#6b4a26'; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = i / 5, b = (i + 1) / 5;
    ctx.lineWidth = 4.4 - i * 0.75;
    ctx.beginPath();
    ctx.moveTo(gx + (tipX - gx) * a, gy + (tipY - gy) * a + Math.sin(a * Math.PI) * bend * a);
    ctx.lineTo(gx + (tipX - gx) * b, gy + (tipY - gy) * b + Math.sin(b * Math.PI) * bend * b);
    ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.arc(gx + 4, gy + 9, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5c14'; ctx.beginPath(); ctx.arc(gx + 4, gy + 9, 3, 0, Math.PI * 2); ctx.fill();
  return { tipX, tipY, gripX: gx, gripY: gy };
}

export function drawLantern(ctx, x, y, t, scale = 1) {
  const flicker = 0.9 + Math.sin(t * 9 + x) * 0.06 + Math.sin(t * 23 + y) * 0.04;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 90 * scale);
  glow.addColorStop(0, `rgba(255,190,90,${0.5 * flicker})`);
  glow.addColorStop(0.4, `rgba(255,160,70,${0.18 * flicker})`);
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 90 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = '#3a2a18'; ctx.fillRect(-9, -16, 18, 4); ctx.fillRect(-9, 12, 18, 4);
  const flame = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
  flame.addColorStop(0, '#fff6d8'); flame.addColorStop(0.5, '#ffcf6e'); flame.addColorStop(1, 'rgba(255,140,50,0.25)');
  ctx.fillStyle = flame; roundRect(ctx, -7, -12, 14, 24, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,24,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-7, -12); ctx.lineTo(-7, 12); ctx.moveTo(7, -12); ctx.lineTo(7, 12); ctx.stroke();
  ctx.restore();
}

export function drawReeds(ctx, x, baseY, h, t, seed, color = '#1c4a3a') {
  const rnd = seededRandom(seed);
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const rx = x + (rnd() - 0.5) * 46;
    const rh = h * (0.65 + rnd() * 0.55);
    const sway = Math.sin(t * 1.3 + rx * 0.05) * 5;
    ctx.lineWidth = 2.4 + rnd() * 1.6;
    ctx.beginPath();
    ctx.moveTo(rx, baseY);
    ctx.quadraticCurveTo(rx + sway * 0.4, baseY - rh * 0.6, rx + sway, baseY - rh);
    ctx.stroke();
    if (rnd() < 0.4) { // cattail head
      ctx.fillStyle = '#5a3d22';
      ctx.beginPath(); ctx.ellipse(rx + sway, baseY - rh + 7, 3.4, 9, sway * 0.02, 0, Math.PI * 2); ctx.fill();
    }
  }
}
