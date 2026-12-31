// Formas vectoriales de los enemigos (provisionales hasta tener sprites). Dibujan mirando hacia +x.
// Firma: (ctx, enemy, color, time). `color` ya viene en blanco si el enemigo acaba de recibir daño.
// Melena de cilios en reposo alrededor de un cuerpo de radio r (sx: estirado a lo largo, para cuerpos ovalados).
// H: { count, rest, width, color }. lash: cilios que no se dibujan porque están atacando.
G.drawFringe = function (ctx, H, r, t, sx, lash) {
  ctx.strokeStyle = H.color; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.2, H.width * 0.3);
  ctx.beginPath();
  for (let i = 0; i < H.count; i++) {
    if (lash.some((c) => c.i === i)) continue;
    const a = i / H.count * Math.PI * 2, r0 = r * (sx > 1 ? 0.9 : 0.7), L = r0 + H.rest * (0.8 + 0.2 * Math.sin(i * 2.4)), m = (r0 + L) / 2;
    const b = a + 0.16 * Math.sin(t * 2.2 + i * 1.3), d = a + 0.3 * Math.sin(t * 2.2 + i * 1.3 - 0.9);
    ctx.moveTo(Math.cos(a) * r0 * sx, Math.sin(a) * r0);
    ctx.quadraticCurveTo(Math.cos(b) * m * sx, Math.sin(b) * m, Math.cos(d) * L * sx, Math.sin(d) * L);
  }
  ctx.stroke();
};

G.EnemyShapes = {
  strain(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd6f6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r * 0.7, -r * 0.8); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(-r * 0.7, r * 0.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff0fb';
    ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
  },

  espina(ctx, e, col) {
    const r = e.radius;
    G.EnemyShapes._star(ctx, 7, r * 1.35, r * 0.8, col);
    ctx.fillStyle = '#5a2a10';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffe0a0';
    ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
  },

  cardo(ctx, e, col, t) {
    const r = e.radius;
    ctx.save(); ctx.rotate(t * 0.8);
    G.EnemyShapes._star(ctx, 10, r * 1.3, r * 0.85, col);
    ctx.restore();
    ctx.fillStyle = '#21451a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4ff4a';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.15, 0, Math.PI * 2); ctx.fill();
    }
  },

  // Hidra y Superhidra: melena de cilios (def.cilia; los que están atacando los dibuja la habilidad) y def.heads cabezas.
  hidra(ctx, e, col, t) {
    const r = e.radius, H = e.def.cilia, heads = e.def.heads || 3;
    if (H) G.drawFringe(ctx, H, r, t, 1, (e.ab2 && e.ab2.lash) || []);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd0de';
    ctx.lineWidth = 1.5;
    // Cuerpo
    ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 0.9, r * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // "Cabezas" en abanico
    for (let h = 0; h < heads; h++) {
      const a = (h - (heads - 1) / 2) * (heads > 3 ? 0.45 : 0.6);
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.18); ctx.lineTo(r * 1.25, 0); ctx.lineTo(r * 0.4, r * 0.18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff0f4';
      ctx.beginPath(); ctx.arc(r * 1.05, 0, r * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.restore();
    }
    ctx.fillStyle = '#4a1022';
    ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  },

  vortice(ctx, e, col, t) {
    const r = e.radius;
    const w = e.def && e.def.weapon;
    if (w && w.twin) {   // cañones gemelos (no giran con el remolino)
      ctx.fillStyle = col;
      for (const side of [-1, 1]) ctx.fillRect(r * 0.2, (w.gap || 6) * side - 2.5, r, 5);
    }
    ctx.save(); ctx.rotate(t * 2.5);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.7, -1.2, 1.2); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#2a1648';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  },

  lumen(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r * 1.2, 0); ctx.lineTo(0, -r); ctx.lineTo(-r * 0.9, 0); ctx.lineTo(0, r);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a0a30';
    ctx.beginPath(); ctx.ellipse(r * 0.2, 0, r * 0.6, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffd6f4';
    ctx.beginPath(); ctx.arc(r * 0.45, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  },

  marcador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd0d0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#300808';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.markOn ? '#ff2020' : '#ff9090';
    ctx.beginPath(); ctx.arc(r * 0.2, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(r * 0.4, -1, r * 0.9, 2);
  },

  arpon(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd8c8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(r * 0.5, -r * 0.35); ctx.lineTo(-r * 0.9, -r * 0.7);
    ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r * 0.9, r * 0.7); ctx.lineTo(r * 0.5, r * 0.35);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#401408';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
    const charging = e.ab.state === 'charge';
    ctx.fillStyle = charging ? '#ff3020' : '#ffb090';
    ctx.beginPath(); ctx.arc(r * 0.9, 0, r * (charging ? 0.22 : 0.14), 0, Math.PI * 2); ctx.fill();
  },

  sembrador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3010';
    for (const y of [-0.35, 0.35]) {
      ctx.beginPath(); ctx.arc(-r * 0.3, y * r, r * 0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff4c0';
    ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  },

  parasito(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      for (const k of [-0.4, 0.2]) {
        ctx.beginPath(); ctx.moveTo(k * r, s * r * 0.6); ctx.lineTo(k * r - r * 0.3, s * r * 1.4); ctx.stroke();
      }
    }
    ctx.fillStyle = '#203000';
    ctx.beginPath(); ctx.arc(r * 0.6, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  },

  egida(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#e0efff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, -1, 1); ctx.stroke();
  },

  medula(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = col;
    const k = 1 + 0.08 * Math.sin(t * 5);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.75 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.15, -r * 0.5, r * 0.3, r);
    ctx.fillRect(-r * 0.5, -r * 0.15, r, r * 0.3);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); ctx.stroke();
    }
  },

  acechador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r * 0.2, -r * 0.5); ctx.lineTo(-r, -r * 1.2); ctx.lineTo(-r * 0.6, 0);
    ctx.lineTo(-r, r * 1.2); ctx.lineTo(-r * 0.2, r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.5); ctx.lineTo(r * 0.9, -r * 0.9); ctx.moveTo(-r * 0.2, r * 0.5); ctx.lineTo(r * 0.9, r * 0.9); ctx.stroke();
  },

  // Macro-acechador: hoja ancha con el vientre abierto, donde lleva a sus crías.
  macroAcechador(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#1a1030'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 1.5, 0); ctx.lineTo(r * 0.3, -r * 0.45); ctx.lineTo(-r * 0.2, -r * 1.3); ctx.lineTo(-r * 0.5, -r * 0.6);
    ctx.lineTo(-r * 1.3, -r * 0.9); ctx.lineTo(-r * 0.8, 0); ctx.lineTo(-r * 1.3, r * 0.9); ctx.lineTo(-r * 0.5, r * 0.6);
    ctx.lineTo(-r * 0.2, r * 1.3); ctx.lineTo(r * 0.3, r * 0.45);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    for (let i = 0; i < 4; i++) {   // crías en el vientre
      const s = i % 2 ? 1 : -1, x = r * (0.15 - (i >> 1) * 0.5);
      ctx.beginPath(); ctx.arc(x, s * r * 0.22, r * (0.13 + 0.03 * Math.sin(t * 6 + i)), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(r * 0.85, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
  },

  // Cirial: tallo cónico con espinas, como la planta. Al incubar se hincha y brillan las esporas que lleva dentro.
  cirial(ctx, e, col, t) {
    const r = e.radius, c = e.cir, still = c && c.state !== 'chase', last = c && c.gen >= e.def.sow.sizes.length;
    const k = 1 + (still ? 0.14 : 0.05) * Math.sin(t * (still ? 12 : 4) + e.x * 0.01);
    ctx.strokeStyle = last ? '#ff6a3a' : '#b98a1c';
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {   // espinas a los lados, más cortas hacia la punta
      const x = r * (-0.6 + i * 0.4), w = r * (0.85 - i * 0.13) * k;
      ctx.moveTo(x, -w * 0.7); ctx.lineTo(x - r * 0.2, -w * 1.35);
      ctx.moveTo(x, w * 0.7); ctx.lineTo(x - r * 0.2, w * 1.35);
    }
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r * 1.5, 0);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.55 * k, -r * 0.5, -r * 0.85 * k);
    ctx.quadraticCurveTo(-r * 1.35, 0, -r * 0.5, r * 0.85 * k);
    ctx.quadraticCurveTo(r * 0.3, r * 0.55 * k, r * 1.5, 0);
    ctx.fill();
    ctx.fillStyle = still ? '#d4ff4a' : 'rgba(120,70,0,0.6)';
    const n = last ? 0 : 5;         // la última generación no lleva esporas: solo el núcleo explosivo
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(-r * 0.35 + Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, r * 0.15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = last ? '#ff5a2a' : '#fff2b0';
    ctx.beginPath(); ctx.arc(-r * 0.35, 0, r * (last ? 0.36 : 0.2), 0, Math.PI * 2); ctx.fill();
  },

  // Nodriza: cuerpo ovalado con placas y 2 aberturas laterales (brillan al generar).
  matriz(ctx, e, col, t) {
    const r = e.radius, open = e.ab && e.ab.openT > 0;
    if (e.def.fringe) G.drawFringe(ctx, e.def.fringe, r, t, 1.25, []);
    ctx.fillStyle = '#2a1036';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.6, r * 0.28, r * 0.16, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = open ? '#ffd0ff' : '#5a2070';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0, s * r * 0.8, r * 0.3, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = e.awake === false ? '#4a3050' : '#ff9cff';
    ctx.beginPath(); ctx.arc(r * 0.55, 0, r * (0.16 + 0.03 * Math.sin(t * 4)), 0, Math.PI * 2); ctx.fill();
  },

  // Torreta de una nodriza: base circular y cañón hacia delante.
  torreta(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2b1d12'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(0, -r * 0.2, r * 1.5, r * 0.4);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  },

  // Legionario: caza humano visto en un espejo oscuro (alas en flecha y dos cañones).
  legionario(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2a1520'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r * 0.2, -r * 0.55); ctx.lineTo(-r * 1.1, -r * 1.15); ctx.lineTo(-r * 0.7, 0);
    ctx.lineTo(-r * 1.1, r * 1.15); ctx.lineTo(-r * 0.2, r * 0.55); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    for (const s of [-1, 1]) ctx.fillRect(r * 0.2, s * r * 0.42 - 1.5, r * 1.1, 3);
    ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
  },

  // Vant hostil de un legionario.
  dron(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2a1520'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r, -r * 0.9); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, r * 0.9); ctx.closePath();
    ctx.fill(); ctx.stroke();
  },

  // Diana del campo de tiro.
  diana(ctx, e, col) {
    const r = e.radius;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    for (const k of [1, 0.62, 0.25]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
  },

  blob(ctx, e, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
  },

  _star(ctx, n, ro, ri, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const rr = i % 2 === 0 ? ro : ri;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  },
};
