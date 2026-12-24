// Formas vectoriales de los jefes y sus partes (se añaden a G.EnemyShapes). Frente = +x.
Object.assign(G.EnemyShapes, {
  // Leviatán: algo entre una manta y un insecto (radio ~300).
  leviatan(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#1c0f2a'; ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.45, r * 0.05, -r * 1.0);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.8, -r * 0.95, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.7, 0, -r * 0.95, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.4, r * 0.8, r * 0.05, r * 1.0);
    ctx.quadraticCurveTo(r * 0.5, r * 0.45, r * 0.95, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Costillas
    ctx.strokeStyle = 'rgba(192,74,255,0.35)'; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(r * 0.55, i * r * 0.05);
      ctx.quadraticCurveTo(0, i * r * 0.28, -r * 0.8, i * r * 0.17); ctx.stroke();
    }
    // Cola
    ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 1.15, Math.sin(t * 2) * r * 0.1, -r * 1.35, 0); ctx.stroke();
  },

  // Behemot: más corpulento, con tres lóbulos.
  behemot(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#2a140e'; ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, k = (i % 4 === 0 ? 1.0 : 0.82) * (i === 0 ? 1.05 : 1);
      const x = Math.cos(a) * r * k, y = Math.sin(a) * r * k * 0.95;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,122,58,0.35)'; ctx.lineWidth = 4;
    for (const [x, y] of [[r * 0.59, 0], [-r * 0.24, -r * 0.53], [-r * 0.24, r * 0.53]]) { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(-r * 1.2 - Math.sin(t * 3) * 10, 0); ctx.stroke();
  },

  // Placa de blindaje (hexágono).
  placa(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#241833'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(r * 0.6, 0); ctx.moveTo(-r * 0.3, -r * 0.5); ctx.lineTo(r * 0.3, r * 0.5); ctx.stroke();
  },

  // Caparazón: roca irregular.
  caparazon(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2b2438'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, k = i % 3 ? 1 : 0.9; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(0, r * 0.1); ctx.lineTo(r * 0.2, r * 0.55); ctx.moveTo(0, r * 0.1); ctx.lineTo(r * 0.55, -r * 0.35); ctx.stroke();
  },

  // Núcleo: orbe que late; se ilumina cuando está expuesto.
  nucleo(ctx, e, col, t) {
    const r = e.radius, open = e.open, k = 0.5 + 0.5 * Math.sin(t * (open ? 10 : 3));
    ctx.fillStyle = open ? '#fff0b8' : '#3a1020';
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r * (0.85 + 0.1 * k), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = open ? '#ffb040' : col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
    if (!open) {   // cerrado: cubierto por una malla de líneas
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-r, i * r * 0.35); ctx.lineTo(r, i * r * 0.35); ctx.stroke(); }
    }
  },

  // Progenitora: masa orgánica enorme con venas y lóbulos (radio 560-700).
  progenitora(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#1a0a1c'; ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2, k = 0.88 + 0.12 * Math.sin(a * 5 + t * 0.6) + (i % 2 ? 0 : 0.04);
      const x = Math.cos(a) * r * k, y = Math.sin(a) * r * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.5, Math.sin(a + 0.5) * r * 0.5, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
    ctx.fillStyle = col; ctx.globalAlpha = 0.15 + 0.1 * Math.sin(t * 2);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  },
});
