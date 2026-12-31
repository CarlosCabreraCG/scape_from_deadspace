// Asil (DISENO.md 5): nave orgánica y luminosa, aliada del jugador desde el nivel 10.
// Se invoca con C, tiene un enfriamiento de 90 s y solo permanece `duration` s en el mapa, pero arrasa: ondas destructivas
// en área y varios rayos continuos a la vez (G.data.allyKinds.asil, G.MissionAlly.fireAsil). Además, este control se encarga de:
//   · Domo protector: 5 s sobre el jugador (absorbe 150 de daño), una vez por invocación; se activa solo cuando el
//     casco baja del 50 %.
//   · Señuelo: el 30 % de los enemigos cercanos la toman como objetivo (Enemy.target, G.AI.targetOf).
//   · Si su vida llega a 0, se retira y se aplica el enfriamiento completo (no muere).
// Modos (los pone el guion con el paso `asil`): 'normal' (invocable), 'always' (siempre presente, sin enfriamiento ni
// tiempo límite; misión 12) y 'locked' (no se puede invocar; misión 16).
G.data = G.data || {};
// alwaysPower: parte de su daño cuando el guion la deja siempre presente (si no, ganaría sola las misiones 12 y 17).
G.data.asil = { cooldown: 90, duration: 8, alwaysPower: 0.12, decoyFrac: 0.3, domeHp: 150, domeTime: 5, domeAt: 0.5 };

G.AsilControl = class {
  constructor() {
    this.unlocked = false;   // la invocación se desbloquea con la misión D3 (flags.asil)
    this.mode = 'normal';
    this.cd = 0;
    this.t = 0;              // tiempo restante en el mapa
    this.ally = null;
    this.domeUsed = false;
    this.decoyT = 0;
  }

  get present() { return !!(this.ally && this.ally.alive); }
  get canSummon() { return this.unlocked && this.mode === 'normal' && !this.present && this.cd <= 0; }

  // force: lo usa el guion (siempre presente / tutorial) y se salta el enfriamiento.
  summon(game, force = false) {
    const p = game.player, A = G.data.asil;
    if (!p.alive || this.present) return false;
    if (!force && !this.canSummon) return false;
    const a = Math.random() * Math.PI * 2;
    const x = p.x + Math.cos(a) * 320, y = p.y + Math.sin(a) * 320;
    this.ally = game.addAlly({ id: 'asil', kind: 'asil', label: 'Asil', x, y, angle: a + Math.PI });
    this.t = A.duration; this.domeUsed = false;
    for (const e of game.enemies) e.decoy = 0;
    game.particles.emit(x, y, 0, 0, 0.8, 120, '#f0f4ff', 'ring', 0);
    game.particles.burst(x, y, 16, 60, 260, 0.6, 3, '#9fffb0', 'spark');
    G.Audio.play('chime');
    game.toast(this.mode === 'always' ? 'Asil está contigo' : 'Asil responde a tu llamada', '#d8ffe8');
    return true;
  }

  // Se va (fin del tiempo o herida). Aplica el enfriamiento completo salvo en modo siempre presente / guion.
  retire(game, msg, byDamage = false) {
    const a = this.ally;
    if (!a) return;
    a.leave(game, msg);
    this.ally = null;
    this.cd = this.mode === 'normal' ? G.data.asil.cooldown : 0;
    for (const e of game.enemies) if (e.target === a) e.target = null;
    for (const e of game.enemies) e.decoy = 0;
  }

  dismiss(game) { if (this.ally) { this.ally.leave(game, null); this.ally = null; } }

  update(dt, game) {
    const p = game.player, A = G.data.asil;
    if (this.cd > 0) this.cd -= dt;
    if (game.input.pressed(G.Keys.code('asil')) && game.state === 'playing') {
      if (this.canSummon) this.summon(game);
      else if (this.unlocked && this.mode === 'locked') game.toast('Asil no puede ayudarte aquí', '#ff8a6a');
      else if (this.unlocked && this.cd > 0 && !this.present) game.toast(`Asil se recupera: ${Math.ceil(this.cd)} s`, '#9fb3d9');
    }
    // Siempre presente: vuelve sola si hace falta.
    if (this.mode === 'always' && !this.present && p.alive) this.summon(game, true);

    const a = this.ally;
    if (!a) return;
    if (!a.alive) { this.ally = null; if (this.mode === 'normal') this.cd = A.cooldown; return; }   // lo retiró el guion u otro motivo
    if (this.mode === 'normal') {
      this.t -= dt;
      if (this.t <= 0) { this.retire(game, 'Asil se marcha'); return; }
    }
    // Domo protector (una vez por invocación)
    if (!this.domeUsed && p.alive && p.hull < p.hullMax * A.domeAt) {
      this.domeUsed = true;
      p.dome = { hp: A.domeHp, t: A.domeTime };
      game.toast('Asil protege tu nave con un domo', '#9fffb0');
      game.particles.emit(p.x, p.y, 0, 0, 0.6, 80, '#9fffb0', 'ring', 0);
    }
    // Señuelo: un 30 % de los enemigos cercanos la persigue a ella.
    this.decoyT -= dt;
    if (this.decoyT <= 0) {
      this.decoyT = 1.5;
      for (const e of game.enemies) {
        if (!e.alive || e.decoy !== 0 || e.ghost || e.parent || e.owner) continue;
        if (G.vec.dist(e.x, e.y, p.x, p.y) > 1600) continue;
        e.decoy = Math.random() < A.decoyFrac ? 2 : 1;
        if (e.decoy === 2 && !e.target) e.target = a;
      }
    }
  }
};
