// Progreso del jugador entre misiones (DISENO.md 2.4 y 2.7): créditos, naves, mejoras, misiones
// completadas, fragmentos de plano, códice y opciones. Toda operación que cambia algo se guarda al momento.
// No dibuja nada: lo usan el hangar (G.Screens) y la aplicación (G.App).
G.Progress = class {
  constructor(storage) {
    this.storage = storage || G.Save.memoryStorage();
    this.data = G.Save.load(this.storage);
    this.migrate();
  }

  // Guardados anteriores a los planos (tenían `fragments`): pasan a `plans` y conservan sus vants.
  migrate() {
    const d = this.data;
    for (const [old, id] of Object.entries(G.data.codexAlias)) {   // enemigos renombrados (Bulbo -> Cirial): conservan sus bajas
      if (d.codex[old]) { d.codex[id] = (d.codex[id] || 0) + d.codex[old]; delete d.codex[old]; }
    }
    if (!d.fragments) return;
    for (const [id, n] of Object.entries(d.fragments)) if (n > 0 && !d.ships.includes(id)) d.plans['ship:' + id] = n;
    if (d.ships.includes('colmena')) d.drones.owned.avispa = 3;
    else if (d.ships.includes('aurora')) d.drones.owned.avispa = 2;
    delete d.fragments;
  }

  // ---------- Planos ----------
  // Con G.devUnlimited (modo desarrollador) hay planos ilimitados y no se gastan; el guardado no cambia.
  plans(key) { return G.devUnlimited ? Infinity : this.ownPlans(key); }
  ownPlans(key) { return this.data.plans[key] || 0; }   // los que de verdad hay en el guardado
  usePlans(key, n) { if (n > 0 && !G.devUnlimited) this.data.plans[key] = this.ownPlans(key) - n; }

  // Planos que todavía sirven y sus pesos en el nivel dado: lo que puede aparecer en el mapa.
  planPool(level) {
    const out = [];
    for (const key in G.data.plans.pool) {
      const [kind, id] = key.split(':'), have = this.ownPlans(key);
      if (kind === 'ship' ? this.owns(id) || have >= G.data.plans.ships[id].need : have >= G.data.plans.maxStock) continue;
      const weight = G.data.planWeight(key, level, have);
      if (weight > 0) out.push({ key, weight });
    }
    return out;
  }

  // ---------- Vants ----------
  dronesUnlocked() { return G.devUnlimited || this.isDone(G.data.droneUnlockMission); }
  droneOwned(type) { return this.dronesUnlocked() && this.data.drones.owned[type] !== undefined; }
  droneCount(type) { return 1 + (this.data.drones.owned[type] || 0); }
  droneLevel(type, line) { return ((this.data.drones.levels || {})[type] || {})[line] || 0; }
  setDroneLevel(type, line, n) {
    const all = this.data.drones.levels || (this.data.drones.levels = {});
    (all[type] || (all[type] = {}))[line] = n;
  }
  // Lo que lleva el slot de vants de cualquier nave; null si aún no hay vants.
  droneLoadout() {
    if (!this.dronesUnlocked()) return null;
    const type = this.data.drones.equipped;
    return { type, count: this.droneCount(type), dmg: this.droneLevel(type, 'dmg'), spec: this.droneLevel(type, 'spec') };
  }

  // Precio de fabricar un tipo de vant (con sus planos).
  droneQuote(type) {
    const T = G.data.droneTypes[type];
    return G.data.quote(T.buy, T.plans, this.plans('drone:' + type), 'penalty');
  }

  // Precio de añadir un vant más de ese tipo, o null si no lo tienes o ya está al máximo.
  droneUpgradeQuote(type) {
    if (!this.droneOwned(type) || this.droneCount(type) >= G.data.droneMax) return null;
    const T = G.data.droneTypes[type], m = G.data.droneCostMult[this.droneCount(type) - 1];
    return G.data.quote({ credits: T.upgrade.credits * m, research: T.upgrade.research * m }, T.upgradePlans, this.plans('drone:' + type), 'discount');
  }

  buyDrone(type) {
    const q = this.droneQuote(type);
    if (!this.dronesUnlocked() || this.droneOwned(type) || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.data.drones.owned[type] = 0;
    this.save();
    return true;
  }

  upgradeDrone(type) {
    const q = this.droneUpgradeQuote(type);
    if (!q || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.data.drones.owned[type]++;
    this.save();
    return true;
  }

  // Precio del siguiente nivel de daño ('dmg') o de la mejora propia ('spec'), o null.
  droneLineQuote(type, line) {
    const lvl = this.droneLevel(type, line);
    if (!this.droneOwned(type) || lvl >= G.data.droneLineMax) return null;
    const T = G.data.droneTypes[type], m = G.data.upgrades.costMult[lvl];
    return G.data.quote({ credits: T.upgrade.credits * m, research: T.upgrade.research * m }, T.upgradePlans, this.plans('drone:' + type), 'discount');
  }

  upgradeDroneLine(type, line) {
    const q = this.droneLineQuote(type, line);
    if (!q || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.setDroneLevel(type, line, this.droneLevel(type, line) + 1);
    this.save();
    return true;
  }

  equipDrone(type) {
    if (!this.droneOwned(type)) return false;
    this.data.drones.equipped = type;
    this.save();
    return true;
  }

  save() { return G.Save.write(this.storage, this.data); }

  newGame() {
    this.data = G.data.newSave();
    this.save();
  }

  get credits() { return G.devUnlimited ? Infinity : this.data.credits; }   // ilimitados en modo desarrollador
  creditsText() { return G.devUnlimited ? '∞' : String(this.data.credits); }
  get research() { return G.devUnlimited ? Infinity : this.ownResearch; }   // ilimitados en modo desarrollador
  get ownResearch() { return this.data.research || 0; }
  researchText() { return G.devUnlimited ? '∞' : String(this.research); }

  // Las dos monedas: c = { credits, research }.
  canAfford(c) { return this.credits >= c.credits && this.research >= c.research; }
  pay(c) {
    if (G.devUnlimited) return;
    this.data.credits -= c.credits;
    this.data.research = this.ownResearch - c.research;
  }
  missing(c) { return G.data.costText({ credits: Math.max(0, c.credits - this.credits), research: Math.max(0, c.research - this.research) }); }
  shipCost(id) {
    const s = G.data.ships[id];
    return G.data.quote({ credits: s.price, research: s.research }, G.data.plans.ships[id], this.plans('ship:' + id), 'penalty');
  }

  // ---------- Naves ----------
  owns(id) { return this.data.ships.includes(id); }

  // null si la nave está desbloqueada; si no, el motivo en texto.
  tokenCount() { return (this.data.tokens || []).length; }

  shipLock(id) {
    if (G.devUnlimited) return null;   // desarrollador: toda nave se puede adquirir
    const u = G.data.ships[id].unlock;
    // Nave de las fichas coleccionables (G.data.world.tokenReward): se abre al tener todas.
    if (G.data.world.tokenReward === id && this.tokenCount() < G.data.tokenTotal()) return `Fichas coleccionables: ${this.tokenCount()}/${G.data.tokenTotal()}`;
    if (u && u.mission && !this.isDone(u.mission)) {
      const m = G.data.missionById(u.mission);
      return `Completa la misión ${m.label}: ${m.title}`;
    }
    const q = this.shipCost(id);
    return q.blocked ? `Planos obligatorios: ${q.used}/${q.need}` : null;
  }

  // owned · buyable (desbloqueada, sin comprar) · locked
  shipState(id) {
    if (this.owns(id)) return 'owned';
    return this.shipLock(id) ? 'locked' : 'buyable';
  }

  canBuyShip(id) {
    return this.shipState(id) === 'buyable' && this.canAfford(this.shipCost(id));
  }

  buyShip(id) {
    if (!this.canBuyShip(id)) return false;
    const q = this.shipCost(id);
    this.pay(q);
    this.usePlans('ship:' + id, q.used);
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
    const raw = this.data.upgrades[id];
    const u = Object.assign({ weapons: 0, cannons: 0, hull: 0, shield: 0, engines: 0, arsenal: 0, swarm: 0, ray: 0, turrets: 0, hive: 0, systems: 0 }, raw);
    // Guardados anteriores: en las naves que solo llevan misiles en grupo (Céfiro) su mejora era Arsenal.
    if (raw && raw.swarm === undefined && G.data.upgradeAvailable(id, 'swarm') && !G.data.upgradeAvailable(id, 'arsenal')) u.swarm = raw.arsenal || 0;
    // Guardados antiguos: los misiles y vants extra iban dentro de Sistemas.
    if (raw && raw.arsenal === undefined && G.data.upgradeAvailable(id, 'arsenal')) u.arsenal = raw.systems || 0;
    return u;
  }

  // Precio del siguiente nivel (G.data.quote), o null si está al máximo o la nave no admite la línea.
  upgradeCost(id, line) {
    const lvl = this.upgradesOf(id)[line];
    if (lvl >= G.data.upgradeMax(line) || !G.data.upgradeAvailable(id, line)) return null;
    const rules = G.data.plans.upgrades[line];
    return G.data.quote(G.data.upgradeCost(id, line, lvl + 1), rules && rules[lvl], this.plans('upg:' + line), 'discount');
  }

  canUpgrade(id, line) {
    const c = this.upgradeCost(id, line);
    return this.owns(id) && c !== null && !c.blocked && this.canAfford(c);
  }

  buyUpgrade(id, line) {
    if (!this.canUpgrade(id, line)) return false;
    const q = this.upgradeCost(id, line);
    this.pay(q);
    this.usePlans('upg:' + line, q.used);
    const u = this.upgradesOf(id);
    u[line]++;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }

  // #dev
  // Bajar niveles, para probar distintas combinaciones de mejoras (solo modo desarrollador).
  downgradeUpgrade(id, line) {
    const u = this.upgradesOf(id);
    if (u[line] <= 0) return false;
    u[line]--;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }

  // Quita un vant; con uno solo, deja de tener el tipo (salvo el Avispa, el inicial).
  downgradeDrone(type) {
    const d = this.data.drones;
    if (!this.droneOwned(type)) return false;
    if (d.owned[type] > 0) d.owned[type]--;
    else {
      if (type === 'avispa') return false;
      delete d.owned[type];
      if (d.levels) delete d.levels[type];
      if (d.equipped === type) d.equipped = 'avispa';
    }
    this.save();
    return true;
  }

  downgradeDroneLine(type, line) {
    const lvl = this.droneLevel(type, line);
    if (lvl <= 0) return false;
    this.setDroneLevel(type, line, lvl - 1);
    this.save();
    return true;
  }
  // #/dev

  // ---------- Misiones ----------
  isDone(id) { return this.data.completed.includes(id); }

  // done · available · locked
  missionState(id) {
    if (id === 'sim') return 'available';
    if (this.isDone(id)) return 'done';
    const m = G.data.missionById(id);
    if (!m) return 'locked';
    if (G.devUnlimited) return 'available';   // desarrollador: todas las misiones abiertas
    return m.requires.every((r) => this.isDone(r)) ? 'available' : 'locked';
  }

  // Créditos que da una misión: la recompensa base más, en las secundarias, un extra por nivel de progreso
  // (DISENO 6.S: crecen con el avance y no pasan de ~40 % de una misión principal).
  rewardCredits(m) {
    const R = m.rewards || {};
    if (m.kind !== 'side') return R.credits || 0;
    return (R.credits || 0) + (R.perLevel || 0) * Math.max(0, this.simLevel() - 3);
  }

  rewardResearch(m) {
    const R = m.rewards || {}, D = G.data.research;
    if (R.research !== undefined) return R.research;
    return m.kind === 'side' ? D.side : D.mainBase + D.perLevel * (typeof m.level === 'number' ? m.level : this.simLevel());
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
    const research = first || m.repeatable ? this.rewardResearch(m) : 0;
    this.data.credits += credits;
    this.data.research = this.ownResearch + research;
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
    return { credits, research, first, unlocked };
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
    const out = { credits: Math.max(0, Math.floor(s.credits || 0)), kills: s.kills || 0, plans: [], newCodex: [] };
    this.data.credits += out.credits;
    out.research = Math.max(0, Math.floor(s.research || 0));
    this.data.research = this.ownResearch + out.research;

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

    // Planos: los sueltos del mapa (s.plans) y los de misión (objetos de G.data.fragmentItems).
    const found = Object.assign({}, s.plans);
    for (const [item, n] of Object.entries(s.inventory || {})) {
      const ship = G.data.fragmentItems[item];
      if (ship && n > 0) found['ship:' + ship] = (found['ship:' + ship] || 0) + n;
    }
    for (const [key, n] of Object.entries(found)) {
      const [kind, id] = key.split(':');
      const max = kind === 'ship' ? (this.owns(id) ? 0 : G.data.plans.ships[id].need) : G.data.plans.maxStock;
      const before = this.ownPlans(key), have = Math.max(before, Math.min(max, before + n));
      if (have === before) continue;
      this.data.plans[key] = have;
      out.plans.push({ key, have, of: kind === 'ship' ? max : 0 });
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
  recordSurvival(time, wave, key = 'survival') {
    const r = this.data.records[key] || (this.data.records[key] = { time: 0, wave: 0 });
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
