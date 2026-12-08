/**
 * High-craft 3D Playable Wizard Character for Geometry Seal.
 * Built with procedural painted CanvasTextures, sculpted organic geometry,
 * smooth vertex-normal cel-ink outlines, and expressive secondary-motion physics.
 *
 * Coordinate convention (matching GameEngine):
 *   -Z = forward (direction of travel / toward boss)
 *   +Z = back (facing the camera in both Runner & Boss Arena)
 *   -X = wizard's left (swirling cyan-gold arcane vortex, leather satchel, bent hat tip)
 *   +X = wizard's right (gnarled crystal staff, angled grimoire, wispy white beard peek)
 *   +Y = up (boot soles rest at y = 0)
 */

// ---------------------------------------------------------------------------
// Custom Geometric Rune Strokes (font-independent, razor-sharp on Canvas)
// ---------------------------------------------------------------------------
function drawRuneGlyph(ctx, idx, cx, cy, size) {
  const s = size * 0.5;
  ctx.beginPath();
  switch (idx % 16) {
    case 0: // Fehu-like
      ctx.moveTo(cx - s * 0.35, cy + s);
      ctx.lineTo(cx - s * 0.35, cy - s);
      ctx.lineTo(cx + s * 0.45, cy - s * 0.45);
      ctx.moveTo(cx - s * 0.35, cy - s * 0.2);
      ctx.lineTo(cx + s * 0.35, cy + s * 0.3);
      break;
    case 1: // Ansuz-like
      ctx.moveTo(cx - s * 0.3, cy + s);
      ctx.lineTo(cx - s * 0.3, cy - s);
      ctx.lineTo(cx + s * 0.4, cy - s * 0.35);
      ctx.moveTo(cx - s * 0.3, cy - s * 0.35);
      ctx.lineTo(cx + s * 0.4, cy + s * 0.25);
      break;
    case 2: // Algiz-like
      ctx.moveTo(cx, cy + s);
      ctx.lineTo(cx, cy - s);
      ctx.moveTo(cx - s * 0.5, cy - s * 0.7);
      ctx.lineTo(cx, cy - s * 0.05);
      ctx.lineTo(cx + s * 0.5, cy - s * 0.7);
      break;
    case 3: // Raido-like
      ctx.moveTo(cx - s * 0.35, cy + s);
      ctx.lineTo(cx - s * 0.35, cy - s);
      ctx.lineTo(cx + s * 0.38, cy - s * 0.45);
      ctx.lineTo(cx - s * 0.35, cy + s * 0.05);
      ctx.lineTo(cx + s * 0.42, cy + s);
      break;
    case 4: // Othala-like
      ctx.moveTo(cx - s * 0.42, cy + s);
      ctx.lineTo(cx + s * 0.35, cy - s * 0.2);
      ctx.lineTo(cx, cy - s);
      ctx.lineTo(cx - s * 0.35, cy - s * 0.2);
      ctx.lineTo(cx + s * 0.42, cy + s);
      break;
    case 5: // Tiwaz-like
      ctx.moveTo(cx, cy + s);
      ctx.lineTo(cx, cy - s);
      ctx.moveTo(cx - s * 0.48, cy - s * 0.4);
      ctx.lineTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.48, cy - s * 0.4);
      break;
    case 6: // Berkano-like
      ctx.moveTo(cx - s * 0.35, cy + s);
      ctx.lineTo(cx - s * 0.35, cy - s);
      ctx.lineTo(cx + s * 0.38, cy - s * 0.5);
      ctx.lineTo(cx - s * 0.35, cy);
      ctx.lineTo(cx + s * 0.38, cy + s * 0.5);
      ctx.lineTo(cx - s * 0.35, cy + s);
      break;
    case 7: // Sowilo-like
      ctx.moveTo(cx + s * 0.42, cy - s);
      ctx.lineTo(cx - s * 0.38, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.38, cy + s * 0.1);
      ctx.lineTo(cx - s * 0.42, cy + s);
      break;
    case 8: // Gebo-like
      ctx.moveTo(cx - s * 0.42, cy - s * 0.85);
      ctx.lineTo(cx + s * 0.42, cy + s * 0.85);
      ctx.moveTo(cx + s * 0.42, cy - s * 0.85);
      ctx.lineTo(cx - s * 0.42, cy + s * 0.85);
      break;
    case 9: // Ingwaz-like
      ctx.moveTo(cx, cy - s * 0.9);
      ctx.lineTo(cx + s * 0.48, cy);
      ctx.lineTo(cx, cy + s * 0.9);
      ctx.lineTo(cx - s * 0.48, cy);
      ctx.closePath();
      break;
    case 10: // Ehwaz-like
      ctx.moveTo(cx - s * 0.42, cy + s);
      ctx.lineTo(cx - s * 0.42, cy - s);
      ctx.lineTo(cx, cy - s * 0.25);
      ctx.lineTo(cx + s * 0.42, cy - s);
      ctx.lineTo(cx + s * 0.42, cy + s);
      break;
    case 11: // Thurisaz-like
      ctx.moveTo(cx - s * 0.3, cy + s);
      ctx.lineTo(cx - s * 0.3, cy - s);
      ctx.moveTo(cx - s * 0.3, cy - s * 0.45);
      ctx.lineTo(cx + s * 0.42, cy);
      ctx.lineTo(cx - s * 0.3, cy + s * 0.45);
      break;
    case 12: // Dagaz-like
      ctx.moveTo(cx - s * 0.42, cy - s * 0.85);
      ctx.lineTo(cx - s * 0.42, cy + s * 0.85);
      ctx.lineTo(cx + s * 0.42, cy - s * 0.85);
      ctx.lineTo(cx + s * 0.42, cy + s * 0.85);
      ctx.closePath();
      break;
    case 13: // Mannaz-like
      ctx.moveTo(cx - s * 0.42, cy + s);
      ctx.lineTo(cx - s * 0.42, cy - s);
      ctx.lineTo(cx + s * 0.42, cy - s * 0.15);
      ctx.moveTo(cx + s * 0.42, cy + s);
      ctx.lineTo(cx + s * 0.42, cy - s);
      ctx.lineTo(cx - s * 0.42, cy - s * 0.15);
      break;
    case 14: // Perthro-like
      ctx.moveTo(cx + s * 0.4, cy - s * 0.7);
      ctx.lineTo(cx - s * 0.35, cy - s * 0.9);
      ctx.lineTo(cx - s * 0.35, cy + s * 0.9);
      ctx.lineTo(cx + s * 0.4, cy + s * 0.7);
      ctx.moveTo(cx - s * 0.35, cy);
      ctx.lineTo(cx + s * 0.25, cy);
      break;
    default: // Laguz-like
      ctx.moveTo(cx - s * 0.25, cy + s);
      ctx.lineTo(cx - s * 0.25, cy - s);
      ctx.lineTo(cx + s * 0.45, cy - s * 0.3);
      break;
  }
  ctx.stroke();
}

function drawFourPointStar(ctx, cx, cy, rOuter, rInner) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCrescentMoon(ctx, cx, cy, r, angle, fillColor, strokeColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
  ctx.quadraticCurveTo(-r * 0.28, 0, Math.cos(0.35 * Math.PI) * r, Math.sin(0.35 * Math.PI) * r);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStitchSeam(ctx, x1, y1, x2, y2, count, stitchWidth, color = '#1b0f2c') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.lineWidth = 2.4;
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    ctx.beginPath();
    ctx.moveTo(px - nx * stitchWidth * 0.5, py - ny * stitchWidth * 0.5);
    ctx.lineTo(px + nx * stitchWidth * 0.5, py + ny * stitchWidth * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function makeCanvasTex(THREE, w, h, drawFn, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 7 High-Resolution Procedural Painted Textures
// ---------------------------------------------------------------------------
function createHatCrownTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#6a38aa');
    bg.addColorStop(0.45, '#592c92');
    bg.addColorStop(0.85, '#462078');
    bg.addColorStop(1.0, '#33155a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle fabric fold bands
    for (let i = 0; i < 12; i++) {
      const x = (i / 12) * w;
      const g = ctx.createLinearGradient(x, 0, x + w / 12, 0);
      g.addColorStop(0, 'rgba(20, 8, 38, 0.22)');
      g.addColorStop(0.45, 'rgba(165, 118, 240, 0.12)');
      g.addColorStop(1, 'rgba(20, 8, 38, 0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w / 12, h);
    }

    // Hand-inked patch stitch seams
    drawStitchSeam(ctx, w * 0.44, h * 0.08, w * 0.49, h * 0.42, 8, 16, '#1e0d33');
    drawStitchSeam(ctx, w * 0.24, h * 0.35, w * 0.28, h * 0.82, 9, 14, '#1e0d33');
    drawStitchSeam(ctx, w * 0.74, h * 0.28, w * 0.71, h * 0.78, 9, 14, '#1e0d33');

    // Back-centerpiece celestial embroidery (around u = 0.5 -> +Z facing camera!)
    // 1. Upper back-right gold crescent moon + starburst rays
    const mx1 = w * 0.54;
    const my1 = h * 0.38;
    ctx.save();
    ctx.strokeStyle = '#f2c95c';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 10; i++) {
      const a = -0.7 + i * 0.42;
      const r1 = 44;
      const r2 = i % 2 === 0 ? 64 : 54;
      ctx.beginPath();
      ctx.moveTo(mx1 + Math.cos(a) * r1, my1 + Math.sin(a) * r1);
      ctx.lineTo(mx1 + Math.cos(a) * r2, my1 + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
    drawCrescentMoon(ctx, mx1, my1, 34, -0.45, '#f4cf6a', '#1b0d2e');

    // 2. Teal circular celestial medallion with cyan star (lower back-right)
    const cx2 = w * 0.59;
    const cy2 = h * 0.67;
    ctx.beginPath();
    ctx.arc(cx2, cy2, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#1b8894';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ecc258';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1b0d2e';
    ctx.stroke();
    ctx.fillStyle = '#6cf7ff';
    drawFourPointStar(ctx, cx2, cy2, 22, 7);

    // 3. Secondary crescent moon on back-left (u ≈ 0.39)
    const mx2 = w * 0.40;
    const my2 = h * 0.68;
    drawCrescentMoon(ctx, mx2, my2, 26, 0.35, '#f2ca62', '#1b0d2e');
    ctx.fillStyle = '#75f6ff';
    ctx.beginPath();
    ctx.arc(mx2 + 12, my2 + 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // 4. Constellation lines & glowing cyan/gold stars across the back & sides
    const stars = [
      [0.46, 0.56, 15, '#72f8ff'],
      [0.51, 0.72, 11, '#f4d36e'],
      [0.49, 0.50, 9, '#a5f9ff'],
      [0.34, 0.52, 12, '#72f8ff'],
      [0.66, 0.50, 12, '#f4d36e'],
      [0.55, 0.22, 10, '#f4d36e'],
      [0.37, 0.36, 9, '#9bf7ff'],
      [0.20, 0.62, 13, '#f4d36e'],
      [0.82, 0.60, 13, '#72f8ff'],
      [0.12, 0.46, 10, '#72f8ff'],
      [0.88, 0.44, 10, '#f4d36e'],
    ];
    ctx.strokeStyle = 'rgba(244, 207, 106, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.40, h * 0.68);
    ctx.lineTo(w * 0.46, h * 0.56);
    ctx.lineTo(w * 0.51, h * 0.72);
    ctx.lineTo(w * 0.59, h * 0.67);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [ux, uy, sr, col] of stars) {
      ctx.fillStyle = col;
      drawFourPointStar(ctx, w * ux, h * uy, sr, sr * 0.34);
    }

    // Scattered tiny celestial dots
    for (let i = 0; i < 42; i++) {
      const px = ((i * 197 + 53) % 1000) / 1000 * w;
      const py = (0.14 + ((i * 131 + 17) % 720) / 1000) * h;
      ctx.fillStyle = i % 2 === 0 ? '#f6d87a' : '#7ef9ff';
      ctx.beginPath();
      ctx.arc(px, py, i % 3 === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createHatBrimTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 1024, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rad = ctx.createRadialGradient(cx, cy, w * 0.12, cx, cy, w * 0.5);
    rad.addColorStop(0.0, '#2d124d');
    rad.addColorStop(0.32, '#4a237d');
    rad.addColorStop(0.68, '#5f309c');
    rad.addColorStop(0.92, '#4a217a');
    rad.addColorStop(1.0, '#2a1148');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Subtle radial cloth creases
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(22, 8, 42, 0.24)' : 'rgba(176, 130, 245, 0.14)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.18, cy + Math.sin(a) * w * 0.18);
      ctx.lineTo(cx + Math.cos(a) * w * 0.48, cy + Math.sin(a) * w * 0.48);
      ctx.stroke();
    }

    // Outer double gold-and-ink rune border frame
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.462, 0, Math.PI * 2);
    ctx.strokeStyle = '#1b0d2e';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.454, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8be54';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.365, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232, 190, 84, 0.65)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Glowing gold-amber runic glyphs circling the brim (bold enough to read crisply from 3rd-person!)
    const runeCount = 26;
    const runeR = w * 0.412;
    for (let i = 0; i < runeCount; i++) {
      const a = (i / runeCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * runeR, cy + Math.sin(a) * runeR);
      ctx.rotate(a + Math.PI / 2);
      // Dark ink halo
      ctx.strokeStyle = '#180a2b';
      ctx.lineWidth = 11.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawRuneGlyph(ctx, i, 0, 0, 42);
      // Warm luminous gold glyph
      ctx.strokeStyle = '#ffe078';
      ctx.lineWidth = 6.2;
      drawRuneGlyph(ctx, i, 0, 0, 42);
      ctx.restore();
    }
  });
}

function createHatBandTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#18757d');
    bg.addColorStop(0.5, '#229fa2');
    bg.addColorStop(1.0, '#145f69');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Top & bottom gold metallic trim borders with ink edges
    for (const yBar of [0, h - 34]) {
      ctx.fillStyle = '#1a0e28';
      ctx.fillRect(0, yBar, w, 34);
      ctx.fillStyle = '#e7be55';
      ctx.fillRect(0, yBar + 6, w, 22);
      ctx.fillStyle = '#fae18d';
      ctx.fillRect(0, yBar + 9, w, 6);
    }

    // Glowing cyan-gold runes along the teal hatband
    const count = 20;
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.5) / count) * w;
      ctx.strokeStyle = '#103c45';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawRuneGlyph(ctx, i + 3, cx, h * 0.5, 92);

      ctx.strokeStyle = i % 2 === 0 ? '#79f8ff' : '#ffd86e';
      ctx.lineWidth = 5;
      drawRuneGlyph(ctx, i + 3, cx, h * 0.5, 92);
    }
  });
}

function createUpperMantleTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#154e63');
    bg.addColorStop(0.5, '#1d7580');
    bg.addColorStop(1.0, '#145b68');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft draped fold shadows
    for (let i = 0; i < 14; i++) {
      const x = (i / 14) * w;
      const g = ctx.createLinearGradient(x, 0, x + w / 14, 0);
      g.addColorStop(0, 'rgba(10, 28, 38, 0.28)');
      g.addColorStop(0.5, 'rgba(92, 225, 225, 0.12)');
      g.addColorStop(1, 'rgba(10, 28, 38, 0.28)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w / 14, h);
    }

    // Bottom ornate gold border trim
    ctx.fillStyle = '#190f26';
    ctx.fillRect(0, h - 56, w, 56);
    ctx.fillStyle = '#e5bc52';
    ctx.fillRect(0, h - 46, w, 34);
    ctx.fillStyle = '#176670';
    ctx.fillRect(0, h - 36, w, 14);
    // Tiny gold dots inside trim
    ctx.fillStyle = '#ffe38a';
    for (let i = 0; i < 36; i++) {
      ctx.beginPath();
      ctx.arc(((i + 0.5) / 36) * w, h - 29, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Symmetrical gold filigree scrollwork flanking center-back (u = 0.5)
    const cx = w * 0.5;
    ctx.save();
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#123845';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx + side * 44, h * 0.45);
      ctx.bezierCurveTo(cx + side * 120, h * 0.16, cx + side * 180, h * 0.78, cx + side * 250, h * 0.48);
      ctx.bezierCurveTo(cx + side * 305, h * 0.24, cx + side * 350, h * 0.68, cx + side * 410, h * 0.55);
      ctx.stroke();

      ctx.strokeStyle = '#f0c85c';
      ctx.lineWidth = 7.5;
      ctx.stroke();

      // Secondary spiral curl
      ctx.strokeStyle = '#f0c85c';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx + side * 145, h * 0.56, 26, 0.2, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + side * 290, h * 0.44, 22, 0.6, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();

    // Center-back celestial crescent moon & cyan orb emblem (u = 0.5)
    ctx.beginPath();
    ctx.arc(cx, h * 0.46, 54, 0, Math.PI * 2);
    ctx.fillStyle = '#134759';
    ctx.fill();
    ctx.strokeStyle = '#f2ca5f';
    ctx.lineWidth = 6;
    ctx.stroke();

    drawCrescentMoon(ctx, cx, h * 0.48, 36, Math.PI * 0.5, '#f6d46c', '#180d29');
    ctx.beginPath();
    ctx.arc(cx, h * 0.39, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#6cf8ff';
    ctx.fill();
    ctx.strokeStyle = '#180d29';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Celestial stars on shoulders
    for (const ux of [0.34, 0.66, 0.22, 0.78]) {
      ctx.fillStyle = '#f8dc7c';
      drawFourPointStar(ctx, w * ux, h * 0.28, 14, 5);
    }
  });
}

function createLowerMantleTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 256, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#4a217a');
    bg.addColorStop(0.65, '#62319c');
    bg.addColorStop(1.0, '#3e1a66');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Cross-stitch accents
    drawStitchSeam(ctx, w * 0.36, h * 0.14, w * 0.39, h * 0.62, 6, 16, '#1a0c2e');
    drawStitchSeam(ctx, w * 0.64, h * 0.14, w * 0.61, h * 0.62, 6, 16, '#1a0c2e');

    // Bottom teal & glowing gold rune trim strip
    ctx.fillStyle = '#180c29';
    ctx.fillRect(0, h - 78, w, 78);
    ctx.fillStyle = '#1d8a8e';
    ctx.fillRect(0, h - 68, w, 54);
    ctx.fillStyle = '#ecc256';
    ctx.fillRect(0, h - 72, w, 8);
    ctx.fillRect(0, h - 18, w, 8);

    const count = 24;
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.5) / count) * w;
      ctx.strokeStyle = '#0f3940';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      drawRuneGlyph(ctx, i + 5, cx, h - 41, 32);
      ctx.strokeStyle = i % 2 === 0 ? '#ffd86e' : '#7ef8ff';
      ctx.lineWidth = 3.5;
      drawRuneGlyph(ctx, i + 5, cx, h - 41, 32);
    }
  });
}

function createRobeTexture(THREE) {
  return makeCanvasTex(THREE, 1024, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#135f69');
    bg.addColorStop(0.35, '#1d8c8f');
    bg.addColorStop(0.75, '#187c82');
    bg.addColorStop(1.0, '#115b63');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Rich vertical drapery fold shadows & highlights (7 folds matching geometry!)
    const folds = 7;
    for (let i = 0; i < folds; i++) {
      const x = (i / folds) * w;
      const fw = w / folds;
      const g = ctx.createLinearGradient(x, 0, x + fw, 0);
      g.addColorStop(0.0, 'rgba(8, 30, 38, 0.34)');
      g.addColorStop(0.32, 'rgba(92, 232, 224, 0.16)');
      g.addColorStop(0.52, 'rgba(130, 245, 235, 0.20)');
      g.addColorStop(0.82, 'rgba(8, 30, 38, 0.26)');
      g.addColorStop(1.0, 'rgba(8, 30, 38, 0.34)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, fw, h);
    }

    // Center-back vertical stitched seam (u = 0.5 -> +Z facing camera!)
    drawStitchSeam(ctx, w * 0.50, h * 0.34, w * 0.485, h * 0.78, 10, 18, '#132830');

    // Bottom ornate gold & cyan rune hem band
    ctx.fillStyle = '#180d2a';
    ctx.fillRect(0, h - 98, w, 98);
    ctx.fillStyle = '#197b82';
    ctx.fillRect(0, h - 86, w, 70);
    // Double antique gold pinstripe
    ctx.fillStyle = '#eac155';
    ctx.fillRect(0, h - 90, w, 9);
    ctx.fillRect(0, h - 22, w, 9);

    const runeCount = 26;
    for (let i = 0; i < runeCount; i++) {
      const cx = ((i + 0.5) / runeCount) * w;
      ctx.strokeStyle = '#0d363d';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawRuneGlyph(ctx, i + 1, cx, h - 51, 44);

      ctx.strokeStyle = i % 3 === 0 ? '#78f7ff' : '#ffd96e';
      ctx.lineWidth = 4.2;
      drawRuneGlyph(ctx, i + 1, cx, h - 51, 44);
    }

    // Subtle tiny gold speckles near lower skirt
    for (let i = 0; i < 28; i++) {
      const px = ((i * 173 + 29) % 1000) / 1000 * w;
      const py = h * (0.45 + ((i * 97) % 300) / 1000);
      ctx.fillStyle = 'rgba(246, 214, 114, 0.55)';
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function createSleeveTexture(THREE) {
  return makeCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, '#14606b');
    bg.addColorStop(0.55, '#1f9194');
    bg.addColorStop(1.0, '#156a73');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Draped sleeve folds
    for (let i = 0; i < 6; i++) {
      const x = (i / 6) * w;
      const g = ctx.createLinearGradient(x, 0, x + w / 6, 0);
      g.addColorStop(0, 'rgba(8, 28, 36, 0.30)');
      g.addColorStop(0.5, 'rgba(110, 238, 232, 0.16)');
      g.addColorStop(1, 'rgba(8, 28, 36, 0.30)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w / 6, h);
    }

    // Ornate rune cuff band near the bottom of the bell sleeve
    ctx.fillStyle = '#180d2a';
    ctx.fillRect(0, h - 108, w, 108);
    ctx.fillStyle = '#18757d';
    ctx.fillRect(0, h - 94, w, 76);
    ctx.fillStyle = '#ecc256';
    ctx.fillRect(0, h - 98, w, 10);
    ctx.fillRect(0, h - 24, w, 10);

    const count = 12;
    for (let i = 0; i < count; i++) {
      const cx = ((i + 0.5) / count) * w;
      ctx.strokeStyle = '#0c333a';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      drawRuneGlyph(ctx, i + 7, cx, h - 56, 46);
      ctx.strokeStyle = i % 2 === 0 ? '#ffd86e' : '#79f8ff';
      ctx.lineWidth = 4;
      drawRuneGlyph(ctx, i + 7, cx, h - 56, 46);
    }
  });
}

function createLeatherTexture(THREE) {
  return makeCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0.0, '#7c4828');
    bg.addColorStop(0.5, '#8f5531');
    bg.addColorStop(1.0, '#62351b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Organic leather mottling
    for (let i = 0; i < 160; i++) {
      const px = ((i * 193 + 19) % 512);
      const py = ((i * 127 + 43) % 512);
      const r = 6 + (i % 18);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 20, 8, 0.14)' : 'rgba(182, 124, 78, 0.11)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark edge border & saddle-stitching
    ctx.strokeStyle = '#361a0c';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = '#d4a672';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.setLineDash([]);
  });
}

function createWoodTexture(THREE) {
  return makeCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0.0, '#7d5226');
    bg.addColorStop(0.35, '#c49348');
    bg.addColorStop(0.65, '#9d6d33');
    bg.addColorStop(1.0, '#6b431e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Twisted gnarled wood grain streaks
    for (let i = 0; i < 32; i++) {
      const x0 = (i / 32) * w;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(48, 26, 10, 0.42)' : 'rgba(244, 212, 134, 0.28)';
      ctx.lineWidth = 3 + (i % 4) * 2;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 24) {
        const x = x0 + Math.sin(y * 0.025 + i * 0.7) * 18;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, true);
}

function createGrimoireCoverTexture(THREE) {
  return makeCanvasTex(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5c3829';
    ctx.fillRect(0, 0, w, h);

    // Dark ink outer frame & inner gold filigree frame
    ctx.strokeStyle = '#24120c';
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.strokeStyle = '#e4b84c';
    ctx.lineWidth = 8;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    // Embossed gold corner brackets
    ctx.fillStyle = '#e7bd52';
    ctx.strokeStyle = '#24120c';
    ctx.lineWidth = 5;
    const cs = 96;
    const corners = [
      [18, 18, 1, 1],
      [w - 18, 18, -1, 1],
      [18, h - 18, 1, -1],
      [w - 18, h - 18, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + sx * cs, cy);
      ctx.lineTo(cx + sx * cs, cy + sy * 28);
      ctx.lineTo(cx + sx * 28, cy + sy * 28);
      ctx.lineTo(cx + sx * 28, cy + sy * cs);
      ctx.lineTo(cx, cy + sy * cs);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Center diamond medallion
    const mx = w * 0.5;
    const my = h * 0.5;
    ctx.beginPath();
    ctx.moveTo(mx, my - 90);
    ctx.lineTo(mx + 74, my);
    ctx.lineTo(mx, my + 90);
    ctx.lineTo(mx - 74, my);
    ctx.closePath();
    ctx.fillStyle = '#e5b94f';
    ctx.fill();
    ctx.strokeStyle = '#24120c';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mx, my - 52);
    ctx.lineTo(mx + 42, my);
    ctx.lineTo(mx, my + 52);
    ctx.lineTo(mx - 42, my);
    ctx.closePath();
    ctx.fillStyle = '#ffcf66';
    ctx.fill();
    ctx.stroke();
  });
}

function createPagesTexture(THREE) {
  return makeCanvasTex(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8d7b0';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 7) {
      ctx.fillStyle = y % 14 === 0 ? '#b79e72' : '#d2be93';
      ctx.fillRect(0, y, w, 2.5);
    }
  });
}

// ---------------------------------------------------------------------------
// Geometry & Smooth Cel-Ink Outline Helpers
// ---------------------------------------------------------------------------

/**
 * Creates a crack-free vertex-normal-inflated BackSide outline mesh.
 * Averages normals across shared vertex positions so UV seams never split.
 */
function createOutlineMesh(THREE, mesh, thickness = 0.018, color = 0x160e24) {
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  const avgMap = new Map();
  const keyOf = (x, y, z) =>
    `${Math.round(x * 400)}_${Math.round(y * 400)}_${Math.round(z * 400)}`;

  for (let i = 0; i < pos.count; i++) {
    const k = keyOf(pos.getX(i), pos.getY(i), pos.getZ(i));
    let acc = avgMap.get(k);
    if (!acc) {
      acc = [0, 0, 0];
      avgMap.set(k, acc);
    }
    acc[0] += norm.getX(i);
    acc[1] += norm.getY(i);
    acc[2] += norm.getZ(i);
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const acc = avgMap.get(keyOf(x, y, z));
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    pos.setXYZ(
      i,
      x + (acc[0] / len) * thickness,
      y + (acc[1] / len) * thickness,
      z + (acc[2] / len) * thickness
    );
  }
  pos.needsUpdate = true;

  const outlineMat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const outMesh = new THREE.Mesh(geo, outlineMat);
  outMesh.position.copy(mesh.position);
  outMesh.rotation.copy(mesh.rotation);
  outMesh.scale.copy(mesh.scale);
  return outMesh;
}

/**
 * Smooth spline-interpolated LatheGeometry with optional radial cloth pleats
 * and phiStart = Math.PI so the UV seam is hidden on the front (-Z)
 * and u = 0.5 sits dead-center on the back (+Z) facing the camera!
 */
function buildPleatedLathe(THREE, profile, opts = {}) {
  const {
    radialSegs = 48,
    samples = 24,
    pleatCount = 0,
    pleatAmp = 0,
    hemWaveAmp = 0,
    hemWaveFreq = 0,
    scaleX = 1,
    scaleZ = 1,
    phiStart = Math.PI,
  } = opts;

  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const geo = new THREE.LatheGeometry(curve.getPoints(samples), radialSegs, phiStart, Math.PI * 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const v = uv.getY(i); // 0 = bottom, 1 = top
    const angle = Math.atan2(x, z);

    // Cloth pleats deepen toward bottom hem (v -> 0)
    if (pleatCount > 0 && pleatAmp > 0) {
      const weight = Math.pow(1 - v, 1.3);
      const ripple = 1 + Math.sin(angle * pleatCount + 0.4) * pleatAmp * weight;
      x *= ripple;
      z *= ripple;
    }

    // Optional scalloped/notched lower hem undulation
    if (hemWaveAmp > 0 && hemWaveFreq > 0) {
      const hemWeight = Math.pow(1 - v, 2.2);
      y += Math.sin(angle * hemWaveFreq) * hemWaveAmp * hemWeight;
    }

    pos.setXYZ(i, x * scaleX, y, z * scaleZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth tapered TubeGeometry along a CatmullRomCurve3.
 */
function buildTaperedTube(THREE, points, r0, r1, tubular = 32, radial = 18, powExp = 0.85) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const center = curve.getPointAt(t);
    const r = THREE.MathUtils.lerp(r0, r1, Math.pow(t, powExp));
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Custom sculpted solid Wide Wizard Hat Brim with organic waviness and
 * 3 authentic V-shaped weathered notches carved into the edge!
 */
function buildWizardHatBrimGeometry(THREE) {
  const segs = 96;
  const rings = 8;
  const innerR = 0.30;
  const baseOuterR = 0.86;

  // 3 weathered notches matching the reference artwork (in radians around Y, atan2(z, x))
  // Back-left (+Z, -X -> ~2.18 rad), Right-back (+Z, +X -> ~0.48 rad), Front-left (-Z, -X -> ~3.85 rad)
  const notches = [
    { angle: 2.16, width: 0.145, depth: 0.21 },
    { angle: 0.44, width: 0.155, depth: 0.22 },
    { angle: 3.92, width: 0.12, depth: 0.13 },
  ];

  const angDist = (a, b) => {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  };

  const sampleBrim = (theta, t) => {
    // Oval slightly wider side-to-side (X)
    const ovalX = 1.07;
    const ovalZ = 0.96;
    let notchCut = 0;
    for (const n of notches) {
      const d = angDist(theta, n.angle);
      if (d < n.width) {
        const k = 1 - d / n.width;
        notchCut = Math.max(notchCut, n.depth * k * k);
      }
    }
    const outerR = baseOuterR - notchCut;
    const r = THREE.MathUtils.lerp(innerR, outerR, t);
    const x = Math.cos(theta) * r * ovalX;
    const z = Math.sin(theta) * r * ovalZ;

    // Organic wavy brim profile: gently droops down toward outer rim, curls up slightly on right (+X)
    const droop = -0.14 * Math.pow(t, 1.45);
    const tiltUpRight = Math.cos(theta) * 0.12 * t;
    const wave = Math.sin(theta * 2.0 + 0.5) * 0.042 * t * t + Math.sin(theta * 3.0 - 0.8) * 0.022 * t * t;
    const yMid = droop + tiltUpRight + wave;
    const halfThick = THREE.MathUtils.lerp(0.030, 0.015, t);
    return { x, z, yTop: yMid + halfThick, yBot: yMid - halfThick, r };
  };

  const positions = [];
  const uvs = [];
  const indices = [];

  // 1. Top surface vertices: (rings + 1) * (segs + 1)
  const topOffset = 0;
  for (let rIdx = 0; rIdx <= rings; rIdx++) {
    const t = rIdx / rings;
    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const p = sampleBrim(theta, t);
      positions.push(p.x, p.yTop, p.z);
      const uvR = (p.r / baseOuterR) * 0.485;
      uvs.push(0.5 + Math.cos(theta) * uvR, 0.5 - Math.sin(theta) * uvR);
    }
  }

  for (let rIdx = 0; rIdx < rings; rIdx++) {
    for (let s = 0; s < segs; s++) {
      const a = topOffset + rIdx * (segs + 1) + s;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // 2. Bottom surface vertices
  const botOffset = positions.length / 3;
  for (let rIdx = 0; rIdx <= rings; rIdx++) {
    const t = rIdx / rings;
    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const p = sampleBrim(theta, t);
      positions.push(p.x, p.yBot, p.z);
      const uvR = (p.r / baseOuterR) * 0.485;
      uvs.push(0.5 + Math.cos(theta) * uvR, 0.5 - Math.sin(theta) * uvR);
    }
  }

  for (let rIdx = 0; rIdx < rings; rIdx++) {
    for (let s = 0; s < segs; s++) {
      const a = botOffset + rIdx * (segs + 1) + s;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // 3. Outer rim wall stitching top outer ring to bottom outer ring
  const rimOffset = positions.length / 3;
  for (let s = 0; s <= segs; s++) {
    const theta = (s / segs) * Math.PI * 2;
    const p = sampleBrim(theta, 1.0);
    positions.push(p.x, p.yTop, p.z);
    uvs.push(0.5 + Math.cos(theta) * 0.49, 0.5 - Math.sin(theta) * 0.49);
    positions.push(p.x, p.yBot, p.z);
    uvs.push(0.5 + Math.cos(theta) * 0.49, 0.5 - Math.sin(theta) * 0.49);
  }
  for (let s = 0; s < segs; s++) {
    const t0 = rimOffset + s * 2;
    const b0 = t0 + 1;
    const t1 = t0 + 2;
    const b1 = t0 + 3;
    indices.push(t0, t1, b0, t1, b1, b0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Main Character Builder
// ---------------------------------------------------------------------------
export function createPlayerWizard(THREE, RoundedBoxGeometry, toonMap) {
  const root = new THREE.Group();

  // ---- Textures ----
  const hatCrownTex = createHatCrownTexture(THREE);
  const hatBrimTex = createHatBrimTexture(THREE);
  const hatBandTex = createHatBandTexture(THREE);
  const upperMantleTex = createUpperMantleTexture(THREE);
  const lowerMantleTex = createLowerMantleTexture(THREE);
  const robeTex = createRobeTexture(THREE);
  const sleeveTex = createSleeveTexture(THREE);
  const leatherTex = createLeatherTexture(THREE);
  const woodTex = createWoodTexture(THREE);
  const grimoireTex = createGrimoireCoverTexture(THREE);
  const pagesTex = createPagesTexture(THREE);

  // ---- Materials ----
  const toon = (color, extra = {}) =>
    new THREE.MeshToonMaterial({ color, gradientMap: toonMap, ...extra });

  const hatCrownMat = toon(0xffffff, { map: hatCrownTex, side: THREE.DoubleSide });
  const hatBrimMat = toon(0xffffff, { map: hatBrimTex, side: THREE.DoubleSide });
  const hatBandMat = toon(0xffffff, { map: hatBandTex });
  const upperMantleMat = toon(0xffffff, { map: upperMantleTex, side: THREE.DoubleSide });
  const lowerMantleMat = toon(0xffffff, { map: lowerMantleTex, side: THREE.DoubleSide });
  const robeMat = toon(0xffffff, { map: robeTex, side: THREE.DoubleSide });
  const underRobeMat = toon(0x5c2c94, { side: THREE.DoubleSide });
  const underRobeEdgeMat = toon(0x7c45ba);
  const sleeveMat = toon(0xffffff, { map: sleeveTex, side: THREE.DoubleSide });
  const sleeveInsideMat = toon(0x231138, { side: THREE.DoubleSide });
  const leatherMat = toon(0xffffff, { map: leatherTex });
  const leatherDarkMat = toon(0x522c17);
  const trousersMat = toon(0x7d5837);
  const bootMat = toon(0x59341d);
  const bootCuffMat = toon(0x3f2312);
  const bootSoleMat = toon(0x27150b);
  const skinMat = toon(0xf3cbb0);
  const whiteBeardMat = toon(0xe9edf5);
  const woodMat = toon(0xffffff, { map: woodTex });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x353b4a, metalness: 0.65, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bc54, metalness: 0.55, roughness: 0.32 });
  const grimoireCoverMat = toon(0xffffff, { map: grimoireTex });
  const grimoirePagesMat = toon(0xffffff, { map: pagesTex });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdffbff,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  // Selective HDR emissive glow materials (calibrated so cyan & gold keep rich hue without blowing out!)
  const cyanGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.24, 1.48, 1.66),
    toneMapped: false,
  });
  const cyanSoftMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.22, 1.18, 1.32),
    transparent: true,
    opacity: 0.46,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.36, 1.04, 0.28),
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const purplePotionMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.15, 0.28, 1.48),
    toneMapped: false,
  });
  const cyanPotionMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.20, 1.32, 1.42),
    toneMapped: false,
  });
  const lanternFlameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.48, 1.04, 0.24),
    toneMapped: false,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const shade = (m) => {
    m.castShadow = true;
    return m;
  };
  const addWithOutline = (parent, mesh, thickness = 0.018) => {
    parent.add(mesh);
    if (thickness > 0) {
      parent.add(createOutlineMesh(THREE, mesh, thickness, 0x160e24));
    }
    return mesh;
  };

  // Root animated body container
  const body = new THREE.Group();
  root.add(body);

  // =========================================================================
  // 1. BAGGY TROUSERS & STURDY CUFFED LEATHER BOOTS (y = 0 at soles)
  // =========================================================================
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.21, 0.56, 0);

    // Baggy gathered tan trouser
    const trouser = shade(
      new THREE.Mesh(
        buildPleatedLathe(THREE, [
          [0.105, -0.25],
          [0.145, -0.17],
          [0.142, -0.05],
          [0.125, 0.08],
        ], { radialSegs: 24, samples: 12 }),
        trousersMat
      )
    );
    addWithOutline(leg, trouser, 0.014);

    // Sturdy boot shaft
    const bootShaft = shade(
      new THREE.Mesh(
        buildPleatedLathe(THREE, [
          [0.095, -0.50],
          [0.098, -0.40],
          [0.108, -0.30],
          [0.118, -0.23],
        ], { radialSegs: 24, samples: 12 }),
        bootMat
      )
    );
    addWithOutline(leg, bootShaft, 0.014);

    // Folded boot cuff
    const cuff = shade(new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.032, 10, 28), bootCuffMat));
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(1, 1, 1.35);
    cuff.position.y = -0.235;
    addWithOutline(leg, cuff, 0.012);

    // Rounded leather foot + dark thick sole
    const foot = shade(new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 16), bootMat));
    foot.scale.set(1.02, 0.58, 1.48);
    foot.position.set(side * 0.015, -0.505, -0.055);
    foot.rotation.y = -side * 0.18;
    addWithOutline(leg, foot, 0.013);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.032, 20), bootSoleMat);
    sole.scale.set(1.02, 1, 1.46);
    sole.position.set(side * 0.015, -0.544, -0.052);
    sole.rotation.y = -side * 0.18;
    leg.add(sole);

    return leg;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // =========================================================================
  // 2. PLEATED TEAL WIZARD ROBE & NOTCHED PURPLE UNDER-ROBE
  // =========================================================================
  const underRobe = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.57, 0.34],
        [0.54, 0.44],
        [0.46, 0.62],
        [0.37, 0.84],
      ], {
        radialSegs: 48,
        samples: 18,
        pleatCount: 7,
        pleatAmp: 0.055,
        hemWaveAmp: 0.036,
        hemWaveFreq: 5,
        scaleX: 1.08,
        scaleZ: 0.96,
      }),
      underRobeMat
    )
  );
  addWithOutline(body, underRobe, 0.019);

  // Bright purple under-robe rim accent
  const underRim = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.018, 8, 48), underRobeEdgeMat);
  underRim.rotation.x = Math.PI / 2;
  underRim.scale.set(1.08, 0.96, 1);
  underRim.position.y = 0.355;
  body.add(underRim);

  // Main outer pleated teal wizard robe
  const robe = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.555, 0.44],
        [0.515, 0.56],
        [0.445, 0.72],
        [0.375, 0.88],
        [0.365, 1.02],
        [0.370, 1.18],
        [0.335, 1.32],
        [0.245, 1.42],
        [0.140, 1.48],
      ], {
        radialSegs: 52,
        samples: 26,
        pleatCount: 7,
        pleatAmp: 0.062,
        hemWaveAmp: 0.022,
        hemWaveFreq: 7,
        scaleX: 1.08,
        scaleZ: 0.96,
      }),
      robeMat
    )
  );
  addWithOutline(body, robe, 0.020);

  // =========================================================================
  // 3. TWO-TIERED ORNATE SHOULDER MANTLE & CROSS-BODY STRAP
  // =========================================================================
  const mantleGroup = new THREE.Group();
  mantleGroup.position.set(0, 1.43, 0);
  body.add(mantleGroup);

  // Lower jagged/notched royal purple mantle tier
  const lowerMantle = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.545, -0.34],
        [0.515, -0.25],
        [0.455, -0.15],
        [0.365, -0.06],
        [0.240, 0.01],
      ], {
        radialSegs: 52,
        samples: 18,
        pleatCount: 8,
        pleatAmp: 0.048,
        hemWaveAmp: 0.042,
        hemWaveFreq: 6,
        scaleX: 1.16,
        scaleZ: 0.98,
      }),
      lowerMantleMat
    )
  );
  addWithOutline(mantleGroup, lowerMantle, 0.018);

  // Upper celestial teal-indigo mantle tier
  const upperMantle = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.505, -0.24],
        [0.465, -0.16],
        [0.400, -0.08],
        [0.305, -0.01],
        [0.205, 0.04],
      ], {
        radialSegs: 52,
        samples: 18,
        pleatCount: 6,
        pleatAmp: 0.032,
        hemWaveAmp: 0.020,
        hemWaveFreq: 4,
        scaleX: 1.14,
        scaleZ: 0.98,
      }),
      upperMantleMat
    )
  );
  addWithOutline(mantleGroup, upperMantle, 0.016);

  // Raised 3D gold crescent & glowing cyan gem ornament on center-back of upper mantle
  const backCrescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.014, 10, 24, Math.PI * 1.25),
    goldMat
  );
  backCrescent.position.set(0, -0.125, 0.425);
  backCrescent.rotation.set(0.32, 0, Math.PI * 0.88);
  mantleGroup.add(backCrescent);

  const backMantleGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), cyanGlowMat);
  backMantleGem.scale.set(0.85, 1.1, 0.55);
  backMantleGem.position.set(0, -0.11, 0.432);
  mantleGroup.add(backMantleGem);

  // Dark-framed diamond violet/cyan pendant glimpsed on the mid-back below the cross-body strap
  const backPendantFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), ironMat);
  backPendantFrame.scale.set(0.82, 1.22, 0.35);
  backPendantFrame.position.set(0.02, 1.07, 0.365);
  body.add(backPendantFrame);
  const backPendantGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), cyanPotionMat);
  backPendantGem.scale.set(0.8, 1.15, 0.45);
  backPendantGem.position.set(0.02, 1.07, 0.378);
  body.add(backPendantGem);

  // Diagonal stitched leather cross-body strap (right shoulder -> left hip satchel)
  const strapPts = [
    new THREE.Vector3(0.28, 1.44, -0.05),
    new THREE.Vector3(0.24, 1.38, 0.31),
    new THREE.Vector3(0.08, 1.21, 0.43),
    new THREE.Vector3(-0.11, 1.04, 0.41),
    new THREE.Vector3(-0.27, 0.88, 0.34),
  ];
  const crossStrap = shade(
    new THREE.Mesh(buildTaperedTube(THREE, strapPts, 0.044, 0.044, 32, 10, 1.0), leatherMat)
  );
  crossStrap.scale.set(1.0, 1.0, 0.98);
  addWithOutline(body, crossStrap, 0.011);

  // =========================================================================
  // 4. CHUNKY LEATHER BELT & 5-PIECE ANIMATED BACK DIORAMA
  // =========================================================================
  const beltY = 0.88;
  const belt = shade(new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.052, 12, 48), leatherMat));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.96, 1.18);
  belt.position.y = beltY;
  addWithOutline(body, belt, 0.014);

  // Front brass buckle
  const frontBuckle = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.11, 0.05, 3, 0.018), goldMat);
  frontBuckle.position.set(0, beltY, -0.405);
  body.add(frontBuckle);

  // 6 sculpted leather belt loops around the back & sides
  const loopAngles = [-0.95, -0.52, -0.18, 0.14, 0.48, 0.92];
  for (const a of loopAngles) {
    const lx = Math.sin(a) * 0.415 * 1.06;
    const lz = Math.cos(a) * 0.395 * 0.96;
    const loop = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.13, 0.055, 2, 0.012), leatherDarkMat);
    loop.position.set(lx, beltY, lz);
    loop.rotation.y = a;
    body.add(loop);
  }

  // --- Prop 1: Weathered Leather Satchel (left hip: -X, +Z) ---
  const satchel = new THREE.Group();
  satchel.position.set(-0.34, 0.82, 0.29);
  satchel.rotation.set(0.10, -0.52, 0.12);
  const bagBody = shade(new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.24, 0.14, 4, 0.048), leatherMat));
  bagBody.position.y = -0.12;
  const bagFlap = shade(new THREE.Mesh(new RoundedBoxGeometry(0.295, 0.13, 0.155, 4, 0.04), leatherDarkMat));
  bagFlap.position.set(0, -0.05, 0.008);
  const bagStrap = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.19, 0.165, 2, 0.015), leatherDarkMat);
  bagStrap.position.set(0, -0.10, 0.008);
  const bagBuckle = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.062, 0.032, 3, 0.012), goldMat);
  bagBuckle.position.set(0, -0.12, 0.086);
  addWithOutline(satchel, bagBody, 0.013);
  satchel.add(bagFlap, bagStrap, bagBuckle);
  body.add(satchel);

  // --- Helper for Glowing Alchemical Potion Flasks ---
  const makePotionFlask = (liquidMat, x, y, z, rotZ, scale = 1.0) => {
    const flask = new THREE.Group();
    flask.position.set(x, y, z);
    flask.rotation.z = rotZ;
    flask.scale.setScalar(scale);

    // Leather harness ring at top
    const harness = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.010, 8, 18), leatherDarkMat);
    harness.position.y = -0.01;
    flask.add(harness);

    // Cork stopper
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.020, 0.042, 12), trousersMat);
    cork.position.y = -0.042;
    flask.add(cork);

    // Glass neck + lip
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.052, 14), glassMat);
    neck.position.y = -0.072;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.008, 8, 18), glassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -0.052;
    flask.add(neck, lip);

    // Glowing HDR potion elixir core
    const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), liquidMat);
    liquid.scale.set(1.0, 0.92, 0.92);
    liquid.position.y = -0.168;
    flask.add(liquid);

    // Translucent glossy outer glass bulb + dark ink rim
    const glassBulb = new THREE.Mesh(new THREE.SphereGeometry(0.092, 22, 18), glassMat);
    glassBulb.position.y = -0.162;
    flask.add(glassBulb);
    flask.add(createOutlineMesh(THREE, glassBulb, 0.011, 0x160e24));

    // Specular white glass highlight droplet
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), glintMat);
    glint.scale.set(0.7, 1.3, 0.5);
    glint.position.set(-0.036, -0.132, 0.078);
    flask.add(glint);

    return flask;
  };

  // --- Prop 2: Glowing Cyan Mana Potion Flask (back-left) ---
  const cyanPotion = makePotionFlask(cyanPotionMat, -0.145, 0.84, 0.405, -0.12, 1.05);
  body.add(cyanPotion);

  // --- Prop 3: Glowing Violet Arcane Potion Flask (back-center) ---
  const purplePotion = makePotionFlask(purplePotionMat, 0.015, 0.84, 0.425, 0.05, 0.96);
  body.add(purplePotion);

  // --- Prop 4: Hanging Iron Medieval Lantern (back-right) ---
  const lantern = new THREE.Group();
  lantern.position.set(0.165, 0.83, 0.395);

  const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 16), ironMat);
  lRing.position.y = -0.025;
  const lCap = shade(new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.068, 4), ironMat));
  lCap.rotation.y = Math.PI / 4;
  lCap.position.y = -0.088;
  const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.115), ironMat);
  lBase.position.y = -0.258;
  // 4 wrought-iron corner struts
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), ironMat);
    strut.position.set(sx * 0.044, -0.185, sz * 0.044);
    lantern.add(strut);
  }
  // Warm flickering HDR candle flame glass core
  const lanternFlame = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.122, 0.074), lanternFlameMat);
  lanternFlame.position.y = -0.185;
  lantern.add(lRing, lCap, lBase, lanternFlame);
  lantern.add(createOutlineMesh(THREE, lCap, 0.010, 0x160e24));
  body.add(lantern);

  // --- Prop 5: Bound Leather & Gold Grimoire (right hip, angled toward camera so gold clasp shines!) ---
  const grimoire = new THREE.Group();
  grimoire.position.set(0.375, 0.83, 0.275);
  grimoire.rotation.set(0.10, 0.32, 0.40);
  grimoire.scale.setScalar(1.12);

  const bookPages = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.315, 0.088), grimoirePagesMat);
  bookPages.position.set(0.008, -0.15, 0);
  const bookBack = shade(new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.345, 0.020), grimoireCoverMat));
  bookBack.position.set(0, -0.15, 0.050);
  const bookFront = shade(new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.345, 0.020), grimoireCoverMat));
  bookFront.position.set(0, -0.15, -0.050);
  const bookSpine = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.348, 12, 1, false, Math.PI, Math.PI), leatherDarkMat));
  bookSpine.position.set(-0.132, -0.15, 0);

  // 4 sculpted 3D gold corner brackets on the camera-facing cover (+Z)
  for (const [cx, cy] of [[-0.105, -0.01], [0.105, -0.01], [-0.105, -0.29], [0.105, -0.29]]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.028), goldMat);
    corner.position.set(cx, cy, 0.054);
    grimoire.add(corner);
  }
  // Raised gold diamond clasp + amber gem on cover center
  const bookClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), goldMat);
  bookClasp.scale.set(0.95, 1.25, 0.32);
  bookClasp.position.set(0, -0.15, 0.064);
  const bookGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), lanternFlameMat);
  bookGem.scale.set(0.9, 1.15, 0.45);
  bookGem.position.set(0, -0.15, 0.072);

  addWithOutline(grimoire, bookBack, 0.012);
  grimoire.add(bookPages, bookFront, bookSpine, bookClasp, bookGem);
  body.add(grimoire);

  // =========================================================================
  // 5. HEAD, WISPY WHITE BEARD & ICONIC WIDE-BRIMMED CELESTIAL WIZARD HAT
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  body.add(headGroup);

  // Hidden head core
  const head = shade(new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), skinMat));
  headGroup.add(head);

  // Wispy white wizard beard & hair tufts peeking out under the right (and subtly left) brim!
  const makeBeardTuft = (x, y, z, rx, ry, rz, sx, sy, sz) => {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 8), whiteBeardMat);
    tuft.position.set(x, y, z);
    tuft.rotation.set(rx, ry, rz);
    tuft.scale.set(sx, sy, sz);
    headGroup.add(tuft);
  };
  makeBeardTuft(0.24, -0.05, 0.05, 0.2, 0, -2.15, 0.9, 1.1, 0.7);
  makeBeardTuft(0.22, -0.10, 0.11, 0.35, 0, -2.35, 0.75, 0.95, 0.65);
  makeBeardTuft(-0.22, -0.07, 0.07, 0.25, 0, 2.25, 0.7, 0.85, 0.6);

  // Hat assembly (slightly tilted for expressive silhouette matching reference!)
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.10, 0.01);
  hatGroup.rotation.set(0.11, 0, 0.07);
  headGroup.add(hatGroup);

  // Sculpted wavy, notched wide brim
  const hatBrim = shade(new THREE.Mesh(buildWizardHatBrimGeometry(THREE), hatBrimMat));
  addWithOutline(hatGroup, hatBrim, 0.018);

  // Teal & gold runic hatband
  const hatBand = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.345, 0.00],
        [0.328, 0.07],
        [0.305, 0.14],
      ], { radialSegs: 44, samples: 10, scaleX: 1.03, scaleZ: 0.98 }),
      hatBandMat
    )
  );
  hatGroup.add(hatBand);

  // Raised gold trim rings bordering the hatband
  const bandRingBot = new THREE.Mesh(new THREE.TorusGeometry(0.342, 0.013, 8, 44), goldMat);
  bandRingBot.rotation.x = Math.PI / 2;
  bandRingBot.scale.set(1.03, 0.98, 1);
  bandRingBot.position.y = 0.01;
  const bandRingTop = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.013, 8, 44), goldMat);
  bandRingTop.rotation.x = Math.PI / 2;
  bandRingTop.scale.set(1.03, 0.98, 1);
  bandRingTop.position.y = 0.135;
  hatGroup.add(bandRingBot, bandRingTop);

  // Sculpted crinkled purple hat crown (lower/mid cone)
  const hatCrown = shade(
    new THREE.Mesh(
      buildPleatedLathe(THREE, [
        [0.312, 0.12],
        [0.295, 0.24],
        [0.265, 0.36],
        [0.240, 0.46],
        [0.205, 0.56],
        [0.165, 0.65],
      ], {
        radialSegs: 44,
        samples: 20,
        pleatCount: 5,
        pleatAmp: 0.025,
        scaleX: 1.02,
        scaleZ: 0.98,
      }),
      hatCrownMat
    )
  );
  addWithOutline(hatGroup, hatCrown, 0.018);

  // Animated drooping curved pointed hat tip curving strongly LEFT (-X) & slightly BACK (+Z)
  const hatTip = new THREE.Group();
  hatTip.position.set(-0.02, 0.61, 0.0);
  hatGroup.add(hatTip);

  const tipCurvePts = [
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.07, 0.14, 0.02),
    new THREE.Vector3(-0.24, 0.21, 0.06),
    new THREE.Vector3(-0.42, 0.11, 0.10),
    new THREE.Vector3(-0.52, -0.08, 0.12),
    new THREE.Vector3(-0.56, -0.20, 0.13),
  ];
  const tipMesh = shade(
    new THREE.Mesh(buildTaperedTube(THREE, tipCurvePts, 0.175, 0.014, 32, 18, 0.92), hatCrownMat)
  );
  addWithOutline(hatTip, tipMesh, 0.016);

  // =========================================================================
  // 6. WIDE BELL SLEEVES, SCULPTED HANDS, SWIRLING MAGIC VORTEX & CRYSTAL STAFF
  // =========================================================================
  const buildBellSleeve = (side) => {
    const sleeveGroup = new THREE.Group();
    // Wide billowing draped bell sleeve
    const sleeveMesh = shade(
      new THREE.Mesh(
        buildPleatedLathe(THREE, [
          [0.225, -0.36],
          [0.205, -0.27],
          [0.172, -0.17],
          [0.155, -0.07],
          [0.138, 0.02],
        ], {
          radialSegs: 32,
          samples: 14,
          pleatCount: 5,
          pleatAmp: 0.045,
          scaleX: 1.0,
          scaleZ: 1.08,
        }),
        sleeveMat
      )
    );
    addWithOutline(sleeveGroup, sleeveMesh, 0.016);

    // Dark purple inner sleeve opening
    const innerCap = new THREE.Mesh(new THREE.CircleGeometry(0.215, 24), sleeveInsideMat);
    innerCap.rotation.x = Math.PI / 2;
    innerCap.position.y = -0.355;
    sleeveGroup.add(innerCap);

    // Sculpted hand emerging from the bell sleeve
    const hand = new THREE.Group();
    hand.position.set(0, -0.39, -0.01);
    const palm = shade(new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), skinMat));
    palm.scale.set(1.05, 0.85, 0.92);
    hand.add(palm);
    hand.add(createOutlineMesh(THREE, palm, 0.010, 0x160e24));

    // Expressive little fingers
    if (side < 0) {
      // Left hand: splayed fingers conjuring the arcane orb!
      for (let i = 0; i < 4; i++) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.052, 4, 8), skinMat);
        const spread = (i - 1.5) * 0.28;
        finger.position.set(-0.045, -0.042 + Math.abs(i - 1.5) * 0.008, spread * 0.09);
        finger.rotation.set(spread * 0.5, 0, -0.85 - i * 0.12);
        hand.add(finger);
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.042, 4, 8), skinMat);
      thumb.position.set(-0.025, 0.025, -0.05);
      thumb.rotation.set(-0.4, 0, -1.25);
      hand.add(thumb);
    } else {
      // Right hand: curled fingers gripping the gnarled staff!
      for (let i = 0; i < 4; i++) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.045, 4, 8), skinMat);
        finger.position.set(0.038, -0.02 + (i - 1.5) * 0.024, -0.022);
        finger.rotation.set(0, 0, Math.PI * 0.42);
        hand.add(finger);
      }
    }

    sleeveGroup.add(hand);
    return { sleeveGroup, hand };
  };

  // --- LEFT ARM: Outstretched conjuring swirling Cyan & Gold Arcane Energy Vortex ---
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.24, 0.02);
  const leftBuilt = buildBellSleeve(-1);
  leftBuilt.sleeveGroup.rotation.set(0.16, 0.1, -0.78);
  leftArm.add(leftBuilt.sleeveGroup);

  const magicOrbGroup = new THREE.Group();
  magicOrbGroup.position.set(-0.56, -0.14, -0.06);
  leftArm.add(magicOrbGroup);

  // Inner radiant cyan core + translucent turquoise aura shell
  const orbCore = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), cyanGlowMat);
  const orbAura = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 16), cyanSoftMat);
  magicOrbGroup.add(orbCore, orbAura);

  // 3 intertwined swirling cyan & gold energy ribbons curving organically around the hand
  const makeSwirlRibbon = (radius, turns, tiltX, tiltY, zSpread, mat, rStart = 0.026) => {
    const pts = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * Math.PI * 2 * turns;
      const r = radius * (0.68 + 0.52 * Math.sin(t * Math.PI));
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * zSpread));
    }
    const ribbon = new THREE.Mesh(buildTaperedTube(THREE, pts, rStart, 0.005, 28, 8, 0.8), mat);
    ribbon.rotation.set(tiltX, tiltY, 0);
    return ribbon;
  };

  const swirlCyan1 = makeSwirlRibbon(0.255, 1.2, 0.28, 0.25, 0.14, cyanSoftMat, 0.028);
  const swirlGold1 = makeSwirlRibbon(0.295, 1.25, -0.25, -0.35, 0.16, goldGlowMat, 0.018);
  const swirlGold2 = makeSwirlRibbon(0.23, 1.05, 0.65, 0.4, 0.12, goldGlowMat, 0.015);
  // Delicate wispy gold magic tendril curling up toward the hat brim (like the reference art!)
  const wispTail = new THREE.Mesh(
    buildTaperedTube(THREE, [
      new THREE.Vector3(0.05, 0.18, 0.0),
      new THREE.Vector3(0.18, 0.30, 0.04),
      new THREE.Vector3(0.32, 0.26, 0.08),
      new THREE.Vector3(0.42, 0.36, 0.10),
    ], 0.016, 0.004, 18, 6, 0.8),
    goldGlowMat
  );
  magicOrbGroup.add(swirlCyan1, swirlGold1, swirlGold2, wispTail);

  // 6 orbiting arcane spark motes
  const orbSparks = [];
  for (let i = 0; i < 6; i++) {
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.024, 0),
      i % 2 === 0 ? cyanGlowMat : goldGlowMat
    );
    const a = (i / 6) * Math.PI * 2;
    spark.position.set(Math.cos(a) * 0.29, Math.sin(a) * 0.29, ((i % 3) - 1) * 0.07);
    magicOrbGroup.add(spark);
    orbSparks.push({ mesh: spark, angle: a, rad: 0.24 + (i % 3) * 0.045, speed: 2.8 + (i % 2) * 1.4 });
  }

  body.add(leftArm);

  // --- RIGHT ARM: Gripping Tall Gnarled Twisted Golden-Wood Crystal Staff ---
  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.24, 0.0);
  const rightBuilt = buildBellSleeve(1);
  rightBuilt.sleeveGroup.rotation.set(0.24, -0.1, 0.56);
  rightArm.add(rightBuilt.sleeveGroup);

  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.26, -0.34, -0.12);
  staffGroup.rotation.set(-0.08, 0.0, -0.05);
  rightArm.add(staffGroup);

  // Main tall gnarled twisted wood shaft (from near ground level to high above hat!)
  const shaftPts = [
    new THREE.Vector3(-0.03, -0.84, 0.02),
    new THREE.Vector3(0.01, -0.42, -0.01),
    new THREE.Vector3(0.00, 0.0, 0.00),
    new THREE.Vector3(0.03, 0.45, 0.01),
    new THREE.Vector3(-0.01, 0.86, -0.01),
    new THREE.Vector3(0.01, 1.18, 0.00),
  ];
  const staffShaft = shade(
    new THREE.Mesh(buildTaperedTube(THREE, shaftPts, 0.034, 0.048, 36, 14, 1.0), woodMat)
  );
  addWithOutline(staffGroup, staffShaft, 0.011);

  // Spiraling gnarled vine-ridge wrapping organically up the wooden shaft
  const vinePts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const y = THREE.MathUtils.lerp(-0.72, 1.16, t);
    const a = t * Math.PI * 5.2;
    const r = THREE.MathUtils.lerp(0.032, 0.052, t);
    vinePts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const staffVine = shade(
    new THREE.Mesh(buildTaperedTube(THREE, vinePts, 0.016, 0.022, 40, 10, 1.0), woodMat)
  );
  staffGroup.add(staffVine);

  // Sculpted flame-like intertwined wooden crown cradling the glowing cyan crystal!
  const branchA = shade(
    new THREE.Mesh(
      buildTaperedTube(THREE, [
        new THREE.Vector3(-0.02, 1.12, 0.0),
        new THREE.Vector3(-0.14, 1.28, 0.04),
        new THREE.Vector3(-0.15, 1.48, -0.01),
        new THREE.Vector3(-0.05, 1.66, 0.01),
        new THREE.Vector3(-0.09, 1.78, 0.0),
      ], 0.042, 0.009, 24, 10, 0.8),
      woodMat
    )
  );
  const branchB = shade(
    new THREE.Mesh(
      buildTaperedTube(THREE, [
        new THREE.Vector3(0.02, 1.12, 0.0),
        new THREE.Vector3(0.15, 1.28, -0.04),
        new THREE.Vector3(0.17, 1.49, 0.02),
        new THREE.Vector3(0.08, 1.72, 0.0),
        new THREE.Vector3(0.04, 1.92, -0.01),
      ], 0.044, 0.008, 26, 10, 0.8),
      woodMat
    )
  );
  const branchC = shade(
    new THREE.Mesh(
      buildTaperedTube(THREE, [
        new THREE.Vector3(0.0, 1.14, 0.02),
        new THREE.Vector3(0.06, 1.32, 0.11),
        new THREE.Vector3(0.16, 1.52, 0.08),
        new THREE.Vector3(0.21, 1.69, 0.02),
      ], 0.032, 0.008, 20, 10, 0.85),
      woodMat
    )
  );
  addWithOutline(staffGroup, branchA, 0.011);
  addWithOutline(staffGroup, branchB, 0.011);
  addWithOutline(staffGroup, branchC, 0.010);

  // Radiant faceted glowing cyan crystal floating inside the wooden crown
  const staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), cyanGlowMat);
  staffCrystal.scale.set(0.72, 1.85, 0.72);
  staffCrystal.position.set(0.01, 1.48, 0.0);
  staffGroup.add(staffCrystal);

  // Subtle glowing aura halo around the staff crystal
  const staffHalo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.013, 10, 40), cyanSoftMat);
  staffHalo.position.set(0.01, 1.48, 0.0);
  staffHalo.rotation.x = Math.PI / 3;
  staffGroup.add(staffHalo);

  body.add(rightArm);

  // Scale hero cleanly so the wide-brimmed wizard & tall crystal staff command the scene!
  root.scale.setScalar(0.72);

  // Ground drop shadow
  const shadowGeo = new THREE.CircleGeometry(0.52, 40);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x13192a,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;

  return {
    root,
    body,
    headGroup,
    hatGroup,
    hatTip,
    mantleGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    staffGroup,
    staffCrystal,
    staffHalo,
    magicOrbGroup,
    swirlCyan1,
    swirlGold1,
    swirlGold2,
    orbSparks,
    beltProps: {
      satchel,
      cyanPotion,
      purplePotion,
      lantern,
      lanternFlame,
      grimoire,
    },
    shadow,
  };
}

// ---------------------------------------------------------------------------
// Pose Reset
// ---------------------------------------------------------------------------
export function resetPlayerWizardPose(rig) {
  if (!rig) return;
  rig.root.scale.setScalar(0.72);
  rig.body.position.set(0, 0, 0);
  rig.body.rotation.set(0, 0, 0);
  rig.body.scale.set(1, 1, 1);
  rig.headGroup.position.set(0, 1.54, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  if (rig.hatGroup) {
    rig.hatGroup.position.set(0, 0.10, 0.01);
    rig.hatGroup.rotation.set(0.11, 0, 0.07);
  }
  rig.hatTip.rotation.set(0, 0, 0);
  rig.mantleGroup.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(0, 0, 0);
  rig.rightArm.rotation.set(0, 0, 0);
  rig.staffGroup.position.set(0.26, -0.34, -0.12);
  rig.staffGroup.rotation.set(-0.08, 0.0, -0.05);
  rig.staffCrystal.scale.set(0.72, 1.85, 0.72);
  rig.staffHalo.scale.setScalar(1.0);
  rig.magicOrbGroup.scale.setScalar(1.0);
  rig.magicOrbGroup.visible = true;
  if (rig.beltProps) {
    rig.beltProps.satchel.rotation.set(0.10, -0.52, 0.12);
    rig.beltProps.cyanPotion.rotation.set(0, 0, -0.12);
    rig.beltProps.purplePotion.rotation.set(0, 0, 0.05);
    rig.beltProps.lantern.rotation.set(0, 0, 0);
    rig.beltProps.grimoire.rotation.set(0.10, 0.32, 0.40);
    if (rig.beltProps.lanternFlame && rig.beltProps.lanternFlame.material) {
      rig.beltProps.lanternFlame.material.color.setRGB(1.48, 1.04, 0.24);
    }
  }
  if (rig.shadow) {
    rig.shadow.scale.setScalar(1.0);
    if (rig.shadow.material) rig.shadow.material.opacity = 0.36;
  }
}

// ---------------------------------------------------------------------------
// Expressive Secondary-Motion & Mode-Aware Animation System
// ---------------------------------------------------------------------------
function updateArcaneAndProps(rig, elapsed, dt, opts) {
  const { castPulse = 0, strideFreq = 12, energyBoost = 0, airLift = 0 } = opts;

  // 1. Staff crystal & halo spin + cast flare
  rig.staffCrystal.rotation.y += dt * (2.6 + castPulse * 11 + energyBoost * 6);
  const cs = 1.0 + castPulse * 0.28 + energyBoost * 0.14;
  rig.staffCrystal.scale.set(0.72 * cs, 1.85 * (1 + castPulse * 0.22 + energyBoost * 0.1), 0.72 * cs);
  rig.staffHalo.rotation.z += dt * (3.0 + castPulse * 12 + energyBoost * 5);
  rig.staffHalo.rotation.y += dt * 1.4;
  rig.staffHalo.scale.setScalar(1.0 + castPulse * 0.42 + energyBoost * 0.2);

  // 2. Left-hand swirling cyan-gold arcane energy vortex
  const swirlSpin = 1.0 + castPulse * 3.5 + energyBoost * 2.2;
  rig.swirlCyan1.rotation.z += dt * 2.6 * swirlSpin;
  rig.swirlGold1.rotation.z -= dt * 3.2 * swirlSpin;
  rig.swirlGold1.rotation.x = -0.25 + Math.sin(elapsed * 3.4) * 0.22;
  rig.swirlGold2.rotation.y += dt * 2.9 * swirlSpin;
  rig.magicOrbGroup.scale.setScalar(1.0 + Math.sin(elapsed * 5.2) * 0.06 + castPulse * 0.35 + energyBoost * 0.28);

  for (const sp of rig.orbSparks) {
    sp.angle += dt * sp.speed * swirlSpin;
    sp.mesh.position.set(
      Math.cos(sp.angle) * sp.rad,
      Math.sin(sp.angle) * sp.rad,
      Math.sin(sp.angle * 1.7) * 0.09
    );
    sp.mesh.rotation.y += dt * 5;
  }

  // 3. Hat tip & layered mantle flutter
  rig.hatTip.rotation.z = Math.sin(elapsed * (strideFreq * 0.65)) * 0.075 - airLift * 0.22;
  rig.hatTip.rotation.x = -0.06 - airLift * 0.25 - Math.sin(elapsed * (strideFreq * 0.72)) * 0.06;
  rig.mantleGroup.rotation.x = -0.05 - airLift * 0.38 - Math.sin(elapsed * strideFreq * 0.8) * 0.045;

  // 4. Belt diorama secondary pendulum physics (satchel, 2 potions, flickering lantern, grimoire)
  const bp = rig.beltProps;
  const sway = Math.sin(elapsed * strideFreq);
  const swayAlt = Math.cos(elapsed * (strideFreq * 0.92));

  bp.satchel.rotation.x = 0.10 + airLift * 0.28 + Math.abs(sway) * 0.08;
  bp.cyanPotion.rotation.z = -0.12 + sway * 0.16;
  bp.cyanPotion.rotation.x = airLift * 0.32 + Math.abs(sway) * 0.10;
  bp.purplePotion.rotation.z = 0.05 - swayAlt * 0.15;
  bp.purplePotion.rotation.x = airLift * 0.30 + Math.abs(swayAlt) * 0.10;
  bp.lantern.rotation.z = Math.sin(elapsed * (strideFreq * 0.78) + 0.8) * 0.18;
  bp.lantern.rotation.x = airLift * 0.35 + Math.abs(sway) * 0.12;
  bp.grimoire.rotation.x = 0.12 + airLift * 0.22 + Math.abs(swayAlt) * 0.07;

  // Subtle warm candle flicker inside the hanging lantern
  const flicker = 0.92 + Math.sin(elapsed * 21.0) * 0.08 + Math.sin(elapsed * 37.0) * 0.05;
  bp.lanternFlame.material.color.setRGB(1.68 * flicker, 1.24 * flicker, 0.34 * flicker);
}

export function animatePlayerWizard(rig, mode, state, dt) {
  if (!rig) return;
  const elapsed = state.elapsed || 0;

  if (mode === 'runner') {
    const { strafeLean = 0, grounded = true, slowing = false, castPulse = 0 } = state;
    const strideFreq = slowing ? 8.5 : 14.5;
    const strideAmp = slowing ? 0.32 : 0.52;
    const airLift = grounded ? 0 : 0.32;

    rig.body.rotation.z = strafeLean;
    rig.headGroup.rotation.z = strafeLean * 0.48;

    if (grounded) {
      const swing = Math.sin(elapsed * strideFreq) * strideAmp;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.body.position.y = Math.abs(Math.cos(elapsed * strideFreq)) * 0.052;
      rig.body.rotation.y = Math.sin(elapsed * strideFreq) * 0.055;
      rig.leftArm.rotation.x = -swing * 0.35 - castPulse * 0.28;
      rig.leftArm.rotation.z = 0.04 * Math.sin(elapsed * strideFreq);
    } else {
      rig.leftLeg.rotation.x *= 0.82;
      rig.rightLeg.rotation.x *= 0.82;
      rig.body.position.y *= 0.82;
      rig.body.rotation.y *= 0.85;
      rig.leftArm.rotation.x = -0.25 - castPulse * 0.25;
      rig.leftArm.rotation.z = -0.18;
    }

    rig.rightArm.rotation.x = -0.06 * Math.sin(elapsed * strideFreq) - castPulse * 0.55;
    rig.rightArm.rotation.z = -castPulse * 0.10;

    updateArcaneAndProps(rig, elapsed, dt, { castPulse, strideFreq, airLift });
    return;
  }

  if (mode === 'boss_fight') {
    const { strafeLean = 0, moving = false, castPulse = 0 } = state;
    rig.body.rotation.z = strafeLean;
    rig.headGroup.rotation.z = strafeLean * 0.42;

    if (moving) {
      const swing = Math.sin(elapsed * 14) * 0.46;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.body.position.y = Math.abs(Math.cos(elapsed * 14)) * 0.045;
      rig.body.rotation.y = Math.sin(elapsed * 14) * 0.045;
      rig.leftArm.rotation.x = -swing * 0.32 - castPulse * 0.25;
    } else {
      rig.leftLeg.rotation.x *= 0.82;
      rig.rightLeg.rotation.x *= 0.82;
      rig.body.position.y = Math.sin(elapsed * 3.5) * 0.022;
      rig.body.rotation.y *= 0.85;
      rig.leftArm.rotation.x = -0.10 - castPulse * 0.25;
    }

    rig.leftArm.rotation.z = 0;
    rig.rightArm.rotation.x = -0.14 - castPulse * 0.54;
    rig.rightArm.rotation.z = -castPulse * 0.08;

    updateArcaneAndProps(rig, elapsed, dt, { castPulse, strideFreq: moving ? 13 : 5 });
    return;
  }

  if (mode === 'celebration') {
    const t = state.t || 0;
    rig.body.rotation.set(0, 0, 0);
    rig.body.position.y = 0;
    rig.headGroup.rotation.z = Math.sin(t * 7) * 0.08;
    rig.leftArm.rotation.x = -1.65;
    rig.leftArm.rotation.z = -0.35;
    rig.rightArm.rotation.x = -1.55;
    rig.rightArm.rotation.z = 0.25;
    rig.leftLeg.rotation.x = Math.sin(t * 7) * 0.26;
    rig.rightLeg.rotation.x = -Math.sin(t * 7) * 0.26;
    updateArcaneAndProps(rig, elapsed, dt, { strideFreq: 14, energyBoost: 1.0, airLift: 0.45 });
    return;
  }

  if (mode === 'boss_transition') {
    rig.body.rotation.z = 0;
    rig.leftArm.rotation.x = -1.35;
    rig.leftArm.rotation.z = -0.25;
    rig.rightArm.rotation.x = -1.45;
    rig.rightArm.rotation.z = 0.18;
    updateArcaneAndProps(rig, elapsed, dt, { strideFreq: 12, energyBoost: 1.1, airLift: 0.5 });
    return;
  }

  if (mode === 'boss_seal_prompt') {
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
    rig.body.rotation.z *= 0.85;
    rig.leftArm.rotation.x = -0.45;
    rig.leftArm.rotation.z = -0.12;
    rig.rightArm.rotation.x = -0.95;
    rig.rightArm.rotation.z = 0.05;
    updateArcaneAndProps(rig, elapsed, dt, { strideFreq: 6, energyBoost: 0.5 });
    return;
  }

  if (mode === 'boss_sealing_anim') {
    rig.body.rotation.set(0, 0, 0);
    rig.leftArm.rotation.x = -1.65;
    rig.leftArm.rotation.z = -0.32;
    rig.rightArm.rotation.x = -1.58;
    rig.rightArm.rotation.z = 0.22;
    updateArcaneAndProps(rig, elapsed, dt, { strideFreq: 14, energyBoost: 1.25, airLift: 0.4 });
    return;
  }

  if (mode === 'death') {
    const t = state.t || 0;
    const smooth = (a, b, x) => {
      const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const jolt = Math.sin(Math.min(1, t / 0.34) * Math.PI);
    const fall = smooth(0.28, 0.92, t);
    const bounce = t > 0.90 && t < 1.22 ? Math.sin(((t - 0.90) / 0.32) * Math.PI) * 0.055 : 0;

    rig.body.rotation.y = smooth(0.0, 0.85, t) * 0.58;
    rig.body.rotation.x = -0.36 * jolt * (1 - fall) + fall * 1.26 - bounce * 0.8;
    rig.body.rotation.z = 0.24 * fall;
    rig.body.position.y = 0.14 * jolt * (1 - fall) - 0.32 * fall + bounce;

    rig.headGroup.rotation.x = -0.42 * jolt * (1 - fall) + 0.22 * fall;
    rig.headGroup.rotation.z = -0.25 * fall;
    if (rig.hatGroup) {
      rig.hatGroup.position.y = 0.10 + 0.14 * jolt * (1 - fall) + 0.02 * fall;
      rig.hatGroup.rotation.set(0.11 + 0.32 * fall, 0, 0.07 + 0.28 * fall);
    }
    rig.hatTip.rotation.x = -0.35 * jolt + 0.45 * fall;
    rig.hatTip.rotation.z = -0.22 * fall;
    rig.mantleGroup.rotation.x = -0.38 * jolt * (1 - fall) + 0.18 * fall;

    rig.leftLeg.rotation.x = -0.78 * fall + 0.25 * jolt * (1 - fall);
    rig.rightLeg.rotation.x = -0.48 * fall - 0.20 * jolt * (1 - fall);

    rig.leftArm.rotation.x = -0.85 * jolt * (1 - fall) - 1.15 * fall;
    rig.leftArm.rotation.z = -0.72 * jolt * (1 - fall) - 0.55 * fall;
    rig.rightArm.rotation.x = -0.75 * jolt * (1 - fall) - 0.95 * fall;
    rig.rightArm.rotation.z = 0.68 * jolt * (1 - fall) + 0.82 * fall;
    rig.staffGroup.rotation.set(-0.08 + 0.35 * fall, 0, -0.05 + 0.55 * fall);

    const fade = Math.max(0, 1 - smooth(0.08, 0.78, t));
    const flare = 1 + jolt * 0.55;
    const orbScale = Math.max(0.001, fade * flare);
    rig.magicOrbGroup.scale.setScalar(orbScale);
    rig.magicOrbGroup.visible = fade > 0.01;
    rig.swirlCyan1.rotation.z += dt * 9 * fade;
    rig.swirlGold1.rotation.z -= dt * 11 * fade;

    const crysFade = 0.25 + 0.75 * fade;
    rig.staffCrystal.scale.set(0.72 * crysFade, 1.85 * crysFade, 0.72 * crysFade);
    rig.staffCrystal.rotation.y += dt * (2.6 + 10 * fade);
    rig.staffHalo.scale.setScalar(Math.max(0.01, fade));
    rig.staffHalo.rotation.z += dt * 8 * fade;

    if (rig.beltProps && rig.beltProps.lanternFlame && rig.beltProps.lanternFlame.material) {
      const ember = 0.25 + 0.75 * fade;
      rig.beltProps.lanternFlame.material.color.setRGB(1.48 * ember, 0.85 * ember, 0.20 * ember);
    }
  }
}
