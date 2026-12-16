// Overlay de depuración (F3): FPS, pasos lógicos, entidades, cámara, ratón y rejilla del mundo.
G.Debug = class {
  constructor() {
    this.enabled = false;
    this.gridSize = 256; // igual que las celdas de la futura rejilla espacial
  }

  toggle() { this.enabled = !this.enabled; }

  // Se dibuja en espacio de mundo (con la transformación de la cámara aplicada).
  drawWorld(ctx, cam, input) {
    if (!this.enabled) return;
    const r = cam.visibleRect(0);
    const s = this.gridSize;

    ctx.save();
    ctx.lineWidth = 1 / cam.zoom;
    ctx.strokeStyle = 'rgba(80,160,255,0.15)';
    ctx.beginPath();
    for (let x = Math.floor(r.x0 / s) * s; x <= r.x1; x += s) { ctx.moveTo(x, r.y0); ctx.lineTo(x, r.y1); }
    for (let y = Math.floor(r.y0 / s) * s; y <= r.y1; y += s) { ctx.moveTo(r.x0, y); ctx.lineTo(r.x1, y); }
    ctx.stroke();

    // Ejes del origen
    ctx.strokeStyle = 'rgba(255,90,90,0.45)';
    ctx.beginPath();
    ctx.moveTo(r.x0, 0); ctx.lineTo(r.x1, 0);
    ctx.moveTo(0, r.y0); ctx.lineTo(0, r.y1);
    ctx.stroke();

    // Cruz en la posición del ratón en el mundo
    const mx = input.mouse.worldX, my = input.mouse.worldY, k = 10 / cam.zoom;
    ctx.strokeStyle = 'rgba(255,255,120,0.8)';
    ctx.beginPath();
    ctx.moveTo(mx - k, my); ctx.lineTo(mx + k, my);
    ctx.moveTo(mx, my - k); ctx.lineTo(mx, my + k);
    ctx.stroke();
    ctx.restore();
  }

  // Se dibuja en espacio de pantalla (px CSS).
  drawScreen(ctx, info) {
    if (!this.enabled) return;
    const lines = [
      `FPS ${info.fps}   UPS ${info.ups}`,
      `Entidades: ${info.entities}`,
      `Cámara: ${info.camX.toFixed(0)}, ${info.camY.toFixed(0)}   zoom ${info.zoom.toFixed(2)}`,
      `Ratón mundo: ${info.mouseX.toFixed(0)}, ${info.mouseY.toFixed(0)}   botones [${info.buttons}]`,
      `Teclas: ${info.keys || '-'}`,
      `Tiempo: ${info.time.toFixed(1)} s`,
    ];
    if (info.extra) lines.push(info.extra);
    ctx.save();
    ctx.font = '12px Consolas, monospace';
    ctx.textBaseline = 'top';
    const pad = 8, lh = 16;
    let maxW = 0;
    for (const l of lines) maxW = Math.max(maxW, ctx.measureText(l).width);
    // Arriba a la derecha (arriba a la izquierda está el HUD).
    const bx = (info.viewW || 0) - maxW - pad * 2 - 8;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, 8, maxW + pad * 2, lines.length * lh + pad * 2);
    ctx.fillStyle = '#9fffb0';
    lines.forEach((l, i) => ctx.fillText(l, bx + pad, 8 + pad + i * lh));
    ctx.restore();
  }
};
