// Progreso del jugador entre misiones (DISENO.md 2.4 y 2.7): créditos, naves, mejoras, misiones
// completadas, fragmentos de plano, códice y opciones. Toda operación que cambia algo se guarda al momento.
// No dibuja nada: lo usan el hangar (G.Screens) y la aplicación (G.App).
G.Progress = class {
  constructor(storage) {
    this.storage = storage || G.Save.memoryStorage();
    this.data = G.Save.load(this.storage);
  }

  save() { return G.Save.write(this.storage, this.data); }

  newGame() {
    this.data = G.data.newSave();
    this.save();
  }

  get credits() { return this.data.credits; }

  // ---------- Naves ----------
  owns(id) { return this.data.ships.includes(id); }

  // null si la nave está desbloqueada; si no, el motivo en texto.
  tokenCount() { return (this.data.tokens || []).length; }

  shipLock(id) {
    const u = G.data.ships[id].unlock;
    // Nave de las fichas coleccionables (G.data.world.tokenReward): se abre al tener todas.
    if (G.data.world.tokenReward === id && this.tokenCount() < G.data.tokenTotal()) return `Fichas coleccionables: ${this.tokenCount()}/${G.data.tokenTotal()}`;
    if (!u) return null;
    if (u.mission && !this.isDone(u.mission)) {
      const m = G.data.missionById(u.mission);
      return `Completa la misión ${m.label}: ${m.title}`;
    }
    if (u.fragments) {
      const n = this.data.fragments[id] || 0;
      if (n < u.fragments) return `Fragmentos de plano: ${n}/${u.fragments}`;
    }
    return null;
  }

  // owned · buyable (desbloqueada, sin comprar) · locked
  shipState(id) {
    if (this.owns(id)) return 'owned';
    return this.shipLock(id) ? 'locked' : 'buyable';
  }

  canBuyShip(id) {
    return this.shipState(id) === 'buyable' && this.credits >= G.data.ships[id].price;
  }

  buyShip(id) {
    if (!this.canBuyShip(id)) return false;
    this.data.credits -= G.data.ships[id].price;
    this.data.ships.push(id);
    this.save();
    return true;
  }

  equip(id) {
    if (!this.owns(id)) return false;
    this.data.currentShip = id;
    this.save();
    return true;
  }

  // ---------- Mejoras ----------
  upgradesOf(id) {
    return Object.assign({ weapons: 0, hull: 0, engines: 0, systems: 0 }, this.data.upgrades[id]);
  }

  // Coste del siguiente nivel, o null si la línea está al máximo.
  upgradeCost(id, line) {
    const lvl = this.upgradesOf(id)[line];
    if (lvl >= G.data.upgrades.maxLevel) return null;
    return G.data.upgradeCost(id, lvl + 1);
  }

  canUpgrade(id, line) {
    const c = this.upgradeCost(id, line);
    return this.owns(id) && c !== null && this.credits >= c;
  }

  buyUpgrade(id, line) {
    if (!this.canUpgrade(id, line)) return false;
    this.data.credits -= this.upgradeCost(id, line);
    const u = this.upgradesOf(id);
    u[line]++;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }

  // ---------- Vants ----------
  get vd() {
    const v = this.data.vants = this.data.vants || {};
    v.owned = v.owned || {}; v.equip = v.equip || {};
    return v;
  }
  vantsUnlocked() { return this.isDone(G.data.vants.unlockMission); }
  vantLevels(type) { return Object.assign({ count: 0, power: 0 }, this.vd.owned[type]); }
  ownsVant(type) { return !!this.vd.owned[type]; }
  canBuyVant(type) { return this.vantsUnlocked() && !this.ownsVant(type) && this.credits >= G.data.vants.types[type].price; }
  buyVant(type) {
    if (!this.canBuyVant(type)) return false;
    this.data.credits -= G.data.vants.types[type].price;
    this.vd.owned[type] = { count: 0, power: 0 };
    this.save();
    return true;
  }
  vantUpgradeCost(type, line) {
    const lvl = this.vantLevels(type)[line], V = G.data.vants;
    return lvl >= V.maxLevel ? null : Math.round(V.types[type].price * V.costMult[lvl]);
  }
  canUpgradeVant(type, line) {
    const c = this.vantUpgradeCost(type, line);
    return this.ownsVant(type) && c !== null && this.credits >= c;
  }
  buyVantUpgrade(type, line) {
    if (!this.canUpgradeVant(type, line)) return false;
    this.data.credits -= this.vantUpgradeCost(type, line);
    this.vd.owned[type][line] = this.vantLevels(type)[line] + 1;
    this.save();
    return true;
  }
  // Vant equipado en una nave (o null). Si ya no se posee, cuenta como sin equipar.
  vantOf(shipId) { const t = this.vd.equip[shipId]; return t && this.ownsVant(t) ? t : null; }
  equipVant(shipId, type) {
    if (type && !this.ownsVant(type)) return false;
    if (type) this.vd.equip[shipId] = type; else delete this.vd.equip[shipId];
    this.save();
    return true;
  }
  // Configuración que recibe la nave al empezar una salida: { type, count, power } o null.
  vantConfig(shipId) {
    const t = this.vantOf(shipId);
    if (!t) return null;
    const L = this.vantLevels(t);
    return { type: t, countLvl: L.count, powerLvl: L.power };
  }

  // ---------- Misiones ----------
  isDone(id) { return this.data.completed.includes(id); }

  // done · available · locked
  missionState(id) {
    if (id === 'sim') return 'available';
    if (this.isDone(id)) return 'done';
    const m = G.data.missionById(id);
    if (!m) return 'locked';
    return m.requires.every((r) => this.isDone(r)) ? 'available' : 'locked';
  }

  // Créditos que da una misión: la recompensa base más, en las secundarias, un extra por nivel de progreso
  // (DISENO 6.S: crecen con el avance y no pasan de ~40 % de una misión principal).
  rewardCredits(m) {
    const R = m.rewards || {};
    if (m.kind !== 'side') return R.credits || 0;
    return (R.credits || 0) + (R.perLevel || 0) * Math.max(0, this.simLevel() - 3);
  }

  // La llamará el motor de misiones (Fase 6) al ganar una misión.
  // Las recompensas se dan la primera vez; las misiones `repeatable` (secundarias, Fase 7) las dan siempre.
  // Devuelve { credits, first, unlocked: [ids de naves que pasan a poder comprarse] } o null si no se puede.
  completeMission(id) {
    const m = G.data.missionById(id);
    if (!m || m.kind === 'sim' || this.missionState(id) === 'locked') return null;
    const R = m.rewards || {}, first = !this.isDone(id);
    const lockedBefore = G.data.shipOrder.filter((s) => this.shipState(s) === 'locked');
    const credits = first || m.repeatable ? this.rewardCredits(m) : 0;
    this.data.credits += credits;
    if (first) {
      this.data.completed.push(id);
      if (R.freeUpgrade) {
        const ship = this.data.currentShip, u = this.upgradesOf(ship);
        if (u[R.freeUpgrade] < 1) { u[R.freeUpgrade] = 1; this.data.upgrades[ship] = u; }
      }
      if (R.flags) Object.assign(this.data.flags, R.flags);
    }
    const unlocked = lockedBefore.filter((s) => this.shipState(s) !== 'locked');
    this.save();
    return { credits, first, unlocked };
  }

  // Nivel del simulador: el de la misión principal más avanzada completada.
  simLevel() {
    let lvl = 1;
    for (const id of this.data.completed) {
      const m = G.data.missionById(id);
      if (m && m.kind === 'main') lvl = Math.max(lvl, m.level);
    }
    return lvl;
  }

  // ---------- Salidas ----------
  // Pasa al guardado lo conseguido en una salida: { credits, kills, inventory, killsByType }.
  // Devuelve un resumen para la pantalla de resultados.
  bankSortie(s) {
    const out = { credits: Math.max(0, Math.floor(s.credits || 0)), kills: s.kills || 0, fragments: [], newCodex: [] };
    this.data.credits += out.credits;

    // Fichas coleccionables (anillo exterior): ids únicos; con todas se desbloqueará la nave `G.data.world.tokenReward`.
    out.tokens = 0;
    this.data.tokens = this.data.tokens || [];
    for (const id of s.tokenIds || []) if (!this.data.tokens.includes(id)) { this.data.tokens.push(id); out.tokens++; }

    // Bitácoras de lore que desbloquea un objeto opcional (p. ej. la caja negra de ALDE).
    out.logs = [];
    this.data.logs = this.data.logs || {};
    for (const [item, n] of Object.entries(s.inventory || {})) {
      const log = G.data.logItems[item];
      if (log && n > 0 && !this.data.logs[log]) { this.data.logs[log] = true; out.logs.push(log); }
    }

    for (const [item, n] of Object.entries(s.inventory || {})) {
      const ship = G.data.fragmentItems[item];
      if (!ship || !(n > 0)) continue;
      const max = G.data.ships[ship].unlock.fragments;
      const before = this.data.fragments[ship] || 0;
      this.data.fragments[ship] = Math.min(max, before + n);
      if (this.data.fragments[ship] > before) out.fragments.push({ ship, have: this.data.fragments[ship], of: max });
    }

    for (const [defId, n] of Object.entries(s.killsByType || {})) {
      const id = G.data.codexAlias[defId] || defId;
      if (!G.data.codex[id] || !(n > 0)) continue;
      if (!this.data.codex[id]) out.newCodex.push(id);
      this.data.codex[id] = (this.data.codex[id] || 0) + n;
    }

    this.data.stats.kills += out.kills;
    this.data.stats.sorties++;
    this.save();
    return out;
  }

  // Récord local del modo Supervivencia: gana el que más tiempo aguante. Devuelve true si es un récord nuevo.
  recordSurvival(time, wave) {
    const r = this.data.records.survival;
    const best = time > r.time;
    if (best) { r.time = Math.floor(time); r.wave = wave; }
    else if (wave > r.wave) r.wave = wave;
    this.save();
    return best;
  }

  // ---------- Opciones ----------
  get options() { return this.data.options; }

  setOption(key, value) {
    this.data.options[key] = value;
    this.save();
  }
};
