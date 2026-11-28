const SAVE_KEY = 'mammoth_hunters_tribe_v1';

let state = {
  currentMap: 0,
  unlockedMaps: [true, false, false, false, false, false],
  diamonds: 0,
  rubies: 30,
  unlockedWeapons: ['spear'],
  equippedWeapon: 'spear',
  lastWheelSpin: 0,
  settings: { music: 70, sfx: 85, vibe: true },
  mapStats: MAPS_DATA.map(m => ({
    currency: m.baseReward * 3,
    weaponLvl: 1,
    peopleLvl: 1,
    vaultLvl: 1,
    throwsLvl: 1,
    kills: Array(9).fill(0),
    bossCountdown: -1,
    bossDefeated: false
  }))
};

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) state = Object.assign(state, JSON.parse(raw));
  } catch (e) {}
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function fmtNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toString();
}

const AudioFX = {
  ctx: null,
  init() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
  },
  play(freq, type = 'triangle', dur = 0.12, volScale = 1) {
    if (state.settings.sfx <= 0) return;
    this.init();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, this.ctx.currentTime + dur);
    const v = (state.settings.sfx / 100) * 0.25 * volScale;
    gain.gain.setValueAtTime(v, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  },
  vibe(ms = 25) {
    if (state.settings.vibe && navigator.vibrate) navigator.vibrate(ms);
  }
};

function getMap() { return MAPS_DATA[state.currentMap]; }
function getStats() { return state.mapStats[state.currentMap]; }
function getWeapon(id = state.equippedWeapon) { return WEAPONS_DATA.find(w => w.id === id); }
function getUpgradeCost(base, lvl) { return Math.floor(base * Math.pow(1.42, lvl - 1)); }
function getMaxThrows() { return 3 + getStats().throwsLvl; }
function updateCampHUD() {
  const m = getMap();
  const st = getStats();
  const w = getWeapon();

  document.getElementById('local-currency-icon').textContent = m.currencyIcon;
  document.getElementById('local-currency-val').textContent = fmtNum(st.currency);
  document.getElementById('diamond-val').textContent = fmtNum(state.diamonds);
  document.getElementById('ruby-val').textContent = fmtNum(state.rubies);
  document.getElementById('camp-weapon-icon').textContent = w.icon;
  document.getElementById('map-title-banner').textContent = m.name;

  const doneCount = st.kills.filter(k => k >= 3).length;
  const progEl = document.getElementById('boss-progress-text');
  if (st.bossCountdown === 0) {
    progEl.textContent = `⚠️ BOSS READY: ${m.animals.name.toUpperCase()}!`;
  } else if (st.bossCountdown > 0) {
    progEl.textContent = `Boss arrives in ${st.bossCountdown} hunt(s)!`;
  } else {
    progEl.textContent = `Species Mastered (3+ kills): ${doneCount}/9`;
  }

  const wCost = getUpgradeCost(m.baseCost, st.weaponLvl);
  const pCost = getUpgradeCost(m.baseCost, st.peopleLvl);
  const vCost = getUpgradeCost(m.baseCost, st.vaultLvl);

  document.getElementById('lvl-weapon').textContent = `Lv.${st.weaponLvl}`;
  document.getElementById('lvl-people').textContent = `Lv.${st.peopleLvl}`;
  document.getElementById('lvl-vault').textContent = `x${st.vaultLvl}`;
  document.getElementById('cost-weapon').textContent = fmtNum(wCost);
  document.getElementById('cost-people').textContent = fmtNum(pCost);
  document.getElementById('cost-vault').textContent = fmtNum(vCost);
  document.querySelectorAll('.cur-sym').forEach(el => el.textContent = m.currencyIcon);

  document.getElementById('card-weapon').classList.toggle('cant-afford', st.currency < wCost);
  document.getElementById('card-people').classList.toggle('cant-afford', st.currency < pCost);
  document.getElementById('card-vault').classList.toggle('cant-afford', st.currency < vCost);

  document.getElementById('throw-upgrade-cost').textContent = st.throwsLvl;
  renderSpearStack('camp-spear-stack', getMaxThrows(), getMaxThrows());
}

function renderSpearStack(elId, total, remaining) {
  const el = document.getElementById(elId);
  el.innerHTML = '';
  const icon = getWeapon().icon;
  for (let i = 0; i < total; i++) {
    const span = document.createElement('span');
    span.className = 'spear-pip' + (i >= remaining ? ' used' : '');
    span.textContent = icon;
    el.appendChild(span);
  }
}
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 320);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.05);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
dirLight.position.set(25, 45, 25);
scene.add(dirLight);

const envGroup = new THREE.Group();
const campGroup = new THREE.Group();
const huntGroup = new THREE.Group();
scene.add(envGroup, campGroup, huntGroup);

let viewmodelMesh = null;
let mode = 'camp';
let isAiming = false;
let aimNDC = new THREE.Vector2(0, 0);
let throwsLeft = 4;
let roundKills = {};
let roundEarnings = 0;
let animals = [];
let projectiles = [];
let tethers = [];
let activeBoss = null;

function rebuildSceneForMap() {
  const m = getMap();
  scene.background = new THREE.Color(m.skyColor);
  scene.fog = new THREE.Fog(m.fogColor, 55, 195);
  LowPoly.buildWorld(envGroup, m);
  rebuildCampTribe();
  updateCampHUD();
}

function rebuildCampTribe() {
  while (campGroup.children.length) campGroup.remove(campGroup.children);
  const fire = LowPoly.buildCampfire();
  fire.position.set(0, 0, -4);
  campGroup.add(fire);

  const count = Math.min(getStats().peopleLvl, 18);
  for (let i = 0; i < count; i++) {
    const h = LowPoly.buildHunter();
    const angle = (i / count) * Math.PI * 2 + 0.4;
    const rad = 2.4 + Math.floor(i / 8) * 1.3;
    h.position.set(Math.cos(angle) * rad, 0, -4 + Math.sin(angle) * rad);
    h.lookAt(0, 0.8, -4);
    campGroup.add(h);
  }
}

function updateFirstPersonViewmodel() {
  if (viewmodelMesh) camera.remove(viewmodelMesh);
  viewmodelMesh = LowPoly.buildWeaponMesh(state.equippedWeapon);
  viewmodelMesh.position.set(0, -0.75, -1.55);
  viewmodelMesh.rotation.x = 0.28;
  camera.add(viewmodelMesh);
  if (!scene.children.includes(camera)) scene.add(camera);
}

function startHunt() {
  mode = 'hunt';
  campGroup.visible = false;
  document.getElementById('camp-ui').classList.add('hidden');
  document.getElementById('hunt-ui').classList.remove('hidden');
  document.getElementById('boss-hud').classList.add('hidden');

  while (huntGroup.children.length) huntGroup.remove(huntGroup.children);
  animals = [];
  projectiles = [];
  tethers = [];
  roundKills = {};
  roundEarnings = 0;
  activeBoss = null;

  const st = getStats();
  throwsLeft = getMaxThrows();
  renderSpearStack('hunt-ammo-stack', throwsLeft, throwsLeft);
  renderHuntWeaponBar();
  updateFirstPersonViewmodel();

  camera.position.set(0, 2.3, 4);
  camera.rotation.set(-0.04, 0, 0);
  camera.fov = 60;
  camera.updateProjectionMatrix();

  if (st.bossCountdown === 0) spawnCreature(9, 0, -48);

  const herdSize = 14 + Math.min(st.vaultLvl, 8);
  for (let i = 0; i < herdSize; i++) {
    const vaultBias = Math.min(0.85, (st.vaultLvl - 1) * 0.11);
    const r = Math.pow(Math.random(), 1 - vaultBias * 0.65);
    const tier = Math.min(8, Math.floor(r * 9));
    const closeBonus = Math.min(28, (st.vaultLvl - 1) * 3.5);
    const zPos = -18 - Math.random() * (65 - closeBonus) + (tier * 1.2);
    const xPos = (Math.random() - 0.5) * 48;
    spawnCreature(tier, xPos, Math.min(-14, zPos));
  }
}

function spawnCreature(tier, x, z) {
  const m = getMap();
  const spec = m.animals[tier];
  const mesh = LowPoly.buildAnimal(spec);
  mesh.position.set(x, 0, z);
  const dir = Math.random() < 0.5 ? 1 : -1;
  mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  huntGroup.add(mesh);

  const hpScale = spec.isBoss ? 18 : Math.pow(1.48, tier);
  const maxHp = Math.round(m.baseHp * hpScale);
  const reward = Math.round(m.baseReward * (spec.isBoss ? 25 : Math.pow(1.38, tier)));

  const ent = {
    tier, spec, mesh, dir,
    hp: maxHp, maxHp, reward,
    frozen: false, burnDps: 0, poisonDps: 0, vortexDps: 0, dead: false
  };
  animals.push(ent);
  if (spec.isBoss) {
    activeBoss = ent;
    document.getElementById('boss-hud').classList.remove('hidden');
    document.getElementById('boss-name').textContent = spec.name.toUpperCase();
    document.getElementById('boss-bar-fill').style.width = '100%';
  }
}
function renderHuntWeaponBar() {
  const bar = document.getElementById('hunt-weapon-bar');
  bar.innerHTML = '';
  state.unlockedWeapons.forEach(wId => {
    const w = getWeapon(wId);
    const btn = document.createElement('button');
    btn.className = 'hunt-w-btn' + (wId === state.equippedWeapon ? ' active' : '');
    btn.textContent = w.icon;
    btn.onclick = () => {
      state.equippedWeapon = wId;
      renderHuntWeaponBar();
      renderSpearStack('hunt-ammo-stack', getMaxThrows(), throwsLeft);
      updateFirstPersonViewmodel();
      AudioFX.play(520, 'sine', 0.08);
    };
    bar.appendChild(btn);
  });
}

function fireSynchronizedVolley() {
  if (mode !== 'hunt' || throwsLeft <= 0) return;
  throwsLeft--;
  renderSpearStack('hunt-ammo-stack', getMaxThrows(), throwsLeft);
  AudioFX.play(340, 'triangle', 0.16);
  AudioFX.vibe(20);

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(aimNDC, camera);
  const targetPoint = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(55));

  const wId = state.equippedWeapon;
  const peopleCount = getStats().peopleLvl;
  const visualHunters = Math.min(peopleCount, 15);
  const damagePerThrow = (10 + (getStats().weaponLvl - 1) * 14) * getWeapon(wId).mult * (peopleCount / visualHunters);

  for (let i = 0; i < visualHunters; i++) {
    const mesh = LowPoly.buildWeaponMesh(wId);
    const spreadX = (i === 0) ? 0 : ((i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.85);
    const startPos = new THREE.Vector3(spreadX, 1.8, 3.2);
    mesh.position.copy(startPos);

    const aimTarget = targetPoint.clone().add(new THREE.Vector3(spreadX * 0.35, (Math.random() - 0.5) * 0.4, 0));
    const vel = aimTarget.sub(startPos).normalize().multiplyScalar(56);
    mesh.lookAt(startPos.clone().add(vel));
    huntGroup.add(mesh);

    projectiles.push({ mesh, vel, wId, dmg: damagePerThrow, life: 2.2, bounced: false });
  }
}

function spawnPopup(worldPos, text, type) {
  const v = worldPos.clone().project(camera);
  const x = (v.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  const div = document.createElement('div');
  div.className = `float-popup ${type}`;
  div.textContent = text;
  div.style.left = `${x}px`;
  div.style.top = `${y}px`;
  document.getElementById('popup-layer').appendChild(div);
  setTimeout(() => div.remove(), 850);
}

function damageCreature(ent, amount, isHead = false, hitPos = null) {
  if (ent.dead) return;
  const finalDmg = isHead ? amount * 2.5 : amount;
  ent.hp -= finalDmg;

  const pos = hitPos || ent.mesh.position.clone().add(new THREE.Vector3(0, 2, 0));
  if (isHead) {
    spawnPopup(pos, 'CRIT!', 'crit');
    AudioFX.play(760, 'sawtooth', 0.14);
  }
  if (ent.spec.isBoss) {
    spawnPopup(pos.clone().add(new THREE.Vector3(0, 1.2, 0)), `-${fmtNum(Math.round(finalDmg))}`, 'boss-dmg');
    const pct = Math.max(0, (ent.hp / ent.maxHp) * 100);
    document.getElementById('boss-bar-fill').style.width = `${pct}%`;
  }

  if (ent.hp <= 0) {
    ent.dead = true;
    ent.mesh.rotation.z = Math.PI / 2;
    setTimeout(() => huntGroup.remove(ent.mesh), 450);

    roundKills[ent.spec.name] = (roundKills[ent.spec.name] || 0) + 1;
    roundEarnings += ent.reward;
    AudioFX.vibe(45);

    const st = getStats();
    if (!ent.spec.isBoss) {
      st.kills[ent.tier]++;
      if (st.bossCountdown === -1 && st.kills.every(k => k >= 3)) st.bossCountdown = 3;
    } else {
      st.bossDefeated = true;
      st.bossCountdown = -1;
      state.rubies += 40;
      if (state.currentMap + 1 < MAPS_DATA.length) state.unlockedMaps[state.currentMap + 1] = true;
      document.getElementById('boss-hud').classList.add('hidden');
    }
  }
}
function triggerWeaponImpact(p, hitEnt, isHead) {
  const pos = p.mesh.position.clone();
  const wId = p.wId;

  if (wId === 'bomb') {
    AudioFX.play(110, 'square', 0.35, 1.4);
    animals.forEach(a => {
      if (!a.dead && a.mesh.position.distanceTo(pos) <= 13) damageCreature(a, p.dmg * 1.45, false, a.mesh.position);
    });
  } else if (wId === 'fireball') {
    damageCreature(hitEnt, p.dmg, isHead, pos);
    hitEnt.burnDps += p.dmg * 0.55;
  } else if (wId === 'hammer') {
    damageCreature(hitEnt, p.dmg, isHead, pos);
    p.bounced = true;
    p.vel.set((Math.random() - 0.5) * 6, 4, 3);
    p.life = 0.5;
    return;
  } else if (wId === 'water') {
    damageCreature(hitEnt, p.dmg, isHead, pos);
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(4.5, 0.16, 6, 16, Math.PI),
      LowPoly.mat(0x00e5ff, true, 0x00b0ff)
    );
    arc.position.copy(hitEnt.mesh.position).add(new THREE.Vector3(0, 1.5, 0));
    huntGroup.add(arc);
    setTimeout(() => huntGroup.remove(arc), 1400);
    animals.forEach(a => {
      if (!a.dead && a.mesh.position.distanceTo(pos) <= 9) {
        a.frozen = true;
        a.vortexDps += p.dmg * 0.5;
      }
    });
  } else if (wId === 'poison') {
    damageCreature(hitEnt, p.dmg, isHead, pos);
    animals.forEach(a => {
      if (!a.dead && a.tier === hitEnt.tier) a.poisonDps += p.dmg * 0.45;
    });
  } else if (wId === 'ice') {
    damageCreature(hitEnt, p.dmg, isHead, pos);
    hitEnt.frozen = true;
    hitEnt.burnDps += p.dmg * 0.3;
  } else if (wId === 'blackhole') {
    const bhPos = pos.clone();
    animals.forEach(a => {
      if (!a.dead) {
        const pull = bhPos.clone().sub(a.mesh.position).multiplyScalar(0.55);
        a.mesh.position.add(pull);
        damageCreature(a, p.dmg * 1.35, false, a.mesh.position);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([bhPos, a.mesh.position.clone().add(new THREE.Vector3(0, 1, 0))]);
        const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
        huntGroup.add(line);
        tethers.push({ line, life: 0.55 });
      }
    });
  } else {
    damageCreature(hitEnt, p.dmg, isHead, pos);
  }
  huntGroup.remove(p.mesh);
  p.life = 0;
}

function endHunt() {
  if (mode !== 'hunt') return;
  mode = 'summary';
  isAiming = false;
  document.getElementById('aim-reticle').classList.add('hidden');
  document.getElementById('hunt-ui').classList.add('hidden');
  document.getElementById('boss-hud').classList.add('hidden');

  const st = getStats();
  st.currency += roundEarnings;
  if (st.bossCountdown > 0) st.bossCountdown--;
  saveState();

  const list = document.getElementById('summary-kills-list');
  list.innerHTML = '';
  const entries = Object.entries(roundKills);
  if (!entries.length) {
    list.innerHTML = '<div class="kill-row"><span>No creatures caught</span><span>x0</span></div>';
  } else {
    entries.forEach(([name, count]) => {
      const row = document.createElement('div');
      row.className = 'kill-row';
      row.innerHTML = `<span>${name}</span><span>x${count}</span>`;
      list.appendChild(row);
    });
  }
  document.getElementById('summary-cur-icon').textContent = getMap().currencyIcon;
  document.getElementById('summary-cur-amount').textContent = fmtNum(roundEarnings);
  document.getElementById('summary-modal').classList.remove('hidden');
}

function returnToCamp() {
  mode = 'camp';
  document.getElementById('summary-modal').classList.add('hidden');
  document.getElementById('hunt-ui').classList.add('hidden');
  document.getElementById('boss-hud').classList.add('hidden');
  document.getElementById('camp-ui').classList.remove('hidden');
  while (huntGroup.children.length) huntGroup.remove(huntGroup.children);
  if (viewmodelMesh) camera.remove(viewmodelMesh);
  campGroup.visible = true;
  camera.position.set(0, 6.2, 6.5);
  camera.lookAt(0, 1.0, -4);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  rebuildCampTribe();
  updateCampHUD();
}

canvas.addEventListener('pointerdown', e => {
  if (mode !== 'hunt' || throwsLeft <= 0) return;
  isAiming = true;
  updateAimPointer(e);
  document.getElementById('aim-reticle').classList.remove('hidden');
});
window.addEventListener('pointermove', e => { if (isAiming && mode === 'hunt') updateAimPointer(e); });
window.addEventListener('pointerup', () => {
  if (!isAiming || mode !== 'hunt') return;
  isAiming = false;
  document.getElementById('aim-reticle').classList.add('hidden');
  fireSynchronizedVolley();
});

function updateAimPointer(e) {
  const ret = document.getElementById('aim-reticle');
  ret.style.left = `${e.clientX}px`;
  ret.style.top = `${e.clientY}px`;
  aimNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  aimNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  if (viewmodelMesh) {
    viewmodelMesh.rotation.y = -aimNDC.x * 0.45;
    viewmodelMesh.rotation.x = 0.28 + aimNDC.y * 0.35;
  }
}
document.getElementById('btn-play').onclick = startHunt;
document.getElementById('btn-back-camp').onclick = endHunt;
document.getElementById('btn-summary-continue').onclick = returnToCamp;

document.getElementById('card-weapon').onclick = () => {
  const st = getStats();
  const cost = getUpgradeCost(getMap().baseCost, st.weaponLvl);
  if (st.currency >= cost) { st.currency -= cost; st.weaponLvl++; AudioFX.play(600); saveState(); updateCampHUD(); }
};
document.getElementById('card-people').onclick = () => {
  const st = getStats();
  const cost = getUpgradeCost(getMap().baseCost, st.peopleLvl);
  if (st.currency >= cost) { st.currency -= cost; st.peopleLvl++; rebuildCampTribe(); AudioFX.play(640); saveState(); updateCampHUD(); }
};
document.getElementById('card-vault').onclick = () => {
  const st = getStats();
  const cost = getUpgradeCost(getMap().baseCost, st.vaultLvl);
  if (st.currency >= cost) { st.currency -= cost; st.vaultLvl++; AudioFX.play(680); saveState(); updateCampHUD(); }
};
document.getElementById('btn-upgrade-throws').onclick = () => {
  const st = getStats();
  if (state.diamonds >= st.throwsLvl) {
    state.diamonds -= st.throwsLvl;
    st.throwsLvl++;
    AudioFX.play(780);
    saveState();
    updateCampHUD();
  }
};

let previewWeaponId = 'spear';
document.getElementById('btn-weapons').onclick = () => {
  previewWeaponId = state.equippedWeapon;
  renderWeaponsModal();
  document.getElementById('weapons-modal').classList.remove('hidden');
};

function renderWeaponsModal() {
  document.getElementById('modal-diamonds').textContent = state.diamonds;
  document.getElementById('modal-rubies').textContent = state.rubies;
  const w = getWeapon(previewWeaponId);
  document.getElementById('preview-w-name').textContent = `${w.icon} ${w.name}`;
  document.getElementById('preview-w-desc').textContent = w.desc;

  const actBtn = document.getElementById('btn-weapon-action');
  const owned = state.unlockedWeapons.includes(w.id);
  const sym = w.currency === 'diamond' ? '💎' : '♦️';
  actBtn.textContent = state.equippedWeapon === w.id ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY ${sym} ${w.cost}`;

  actBtn.onclick = () => {
    if (owned) state.equippedWeapon = w.id;
    else if (w.currency === 'diamond' && state.diamonds >= w.cost) { state.diamonds -= w.cost; state.unlockedWeapons.push(w.id); state.equippedWeapon = w.id; }
    else if (w.currency === 'ruby' && state.rubies >= w.cost) { state.rubies -= w.cost; state.unlockedWeapons.push(w.id); state.equippedWeapon = w.id; }
    saveState();
    renderWeaponsModal();
    updateCampHUD();
  };

  const grid = document.getElementById('weapons-grid');
  grid.innerHTML = '';
  WEAPONS_DATA.forEach(item => {
    const isOwned = state.unlockedWeapons.includes(item.id);
    const slot = document.createElement('button');
    slot.className = 'w-slot' + (isOwned ? ' unlocked' : '') + (item.id === previewWeaponId ? ' selected' : '');
    const s = item.currency === 'diamond' ? '💎' : '♦️';
    slot.innerHTML = `<span>${item.icon}</span><small>${isOwned ? 'OWNED' : s + item.cost}</small>`;
    slot.onclick = () => { previewWeaponId = item.id; renderWeaponsModal(); };
    grid.appendChild(slot);
  });
}

document.getElementById('btn-portal').onclick = () => {
  const list = document.getElementById('portal-list');
  list.innerHTML = '';
  MAPS_DATA.forEach((m, idx) => {
    const unlocked = state.unlockedMaps[idx];
    const btn = document.createElement('button');
    btn.className = 'portal-item' + (unlocked ? '' : ' locked');
    btn.innerHTML = `<span>${unlocked ? '🌀' : '🔒'} ${m.name}</span><span>${state.currentMap === idx ? 'ACTIVE' : unlocked ? 'ENTER' : 'LOCKED'}</span>`;
    if (unlocked) {
      btn.onclick = () => {
        state.currentMap = idx;
        saveState();
        rebuildSceneForMap();
        document.getElementById('portal-modal').classList.add('hidden');
      };
    }
    list.appendChild(btn);
  });
  document.getElementById('portal-modal').classList.remove('hidden');
};
let wheelAngle = 0;
let wheelSpinning = false;
function drawWheel() {
  const ctx = document.getElementById('wheel-canvas').getContext('2d');
  const arc = (Math.PI * 2) / WHEEL_SEGMENTS.length;
  ctx.clearRect(0, 0, 280, 280);
  WHEEL_SEGMENTS.forEach((seg, i) => {
    const start = wheelAngle + i * arc;
    ctx.beginPath();
    ctx.moveTo(140, 140);
    ctx.arc(140, 140, 132, start, start + arc);
    ctx.fillStyle = seg.color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(140, 140);
    ctx.rotate(start + arc / 2);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(seg.label, 42, 4);
    ctx.restore();
  });
}

document.getElementById('btn-wheel').onclick = () => {
  drawWheel();
  document.getElementById('wheel-result-text').textContent = '';
  document.getElementById('wheel-modal').classList.remove('hidden');
};

document.getElementById('btn-spin-throw').onclick = () => {
  const now = Date.now();
  if (wheelSpinning || now - state.lastWheelSpin < 15 * 60 * 1000) return;
  wheelSpinning = true;
  state.lastWheelSpin = now;

  const totalW = WHEEL_SEGMENTS.reduce((s, x) => s + x.weight, 0);
  let pick = Math.random() * totalW;
  let winIdx = 0;
  for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
    pick -= WHEEL_SEGMENTS[i].weight;
    if (pick <= 0) { winIdx = i; break; }
  }

  const seg = WHEEL_SEGMENTS[winIdx];
  const arc = (Math.PI * 2) / WHEEL_SEGMENTS.length;
  const targetAngle = (Math.PI * 1.5) - (winIdx + 0.5) * arc + Math.PI * 10;
  const startAngle = wheelAngle;
  const t0 = performance.now();

  function animWheel(t) {
    const p = Math.min(1, (t - t0) / 2600);
    wheelAngle = startAngle + (targetAngle - startAngle) * (1 - Math.pow(1 - p, 3));
    drawWheel();
    if (p < 1) return requestAnimationFrame(animWheel);
    wheelSpinning = false;
    let msg = `You won ${seg.label}!`;
    if (seg.type === 'diamond') state.diamonds += seg.amount;
    else if (seg.type === 'ruby') state.rubies += seg.amount;
    else {
      const amt = getMap().baseReward * (seg.tier === 1 ? 4 : seg.tier === 2 ? 15 : 50);
      getStats().currency += amt;
      msg = `You won ${getMap().currencyIcon} ${fmtNum(amt)}!`;
    }
    document.getElementById('wheel-result-text').textContent = msg;
    saveState();
    updateCampHUD();
  }
  requestAnimationFrame(animWheel);
};

document.getElementById('btn-settings').onclick = () => document.getElementById('options-modal').classList.remove('hidden');
document.getElementById('opt-music').oninput = e => { state.settings.music = +e.target.value; saveState(); };
document.getElementById('opt-sfx').oninput = e => { state.settings.sfx = +e.target.value; saveState(); };
document.getElementById('opt-vibe').onclick = e => {
  state.settings.vibe = !state.settings.vibe;
  e.target.textContent = state.settings.vibe ? 'ON' : 'OFF';
  e.target.classList.toggle('off', !state.settings.vibe);
  saveState();
};
document.querySelectorAll('.close-x').forEach(btn => {
  btn.onclick = () => document.getElementById(btn.dataset.close).classList.add('hidden');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const rem = Math.max(0, 15 * 60 * 1000 - (Date.now() - state.lastWheelSpin));
  const badge = document.getElementById('wheel-badge');
  const timer = document.getElementById('wheel-timer');
  if (rem === 0) {
    badge.classList.remove('hidden');
    timer.textContent = 'READY!';
  } else {
    badge.classList.add('hidden');
    timer.textContent = `${Math.floor(rem / 60000)}:${Math.floor((rem % 60000) / 1000).toString().padStart(2, '0')}`;
  }

  if (mode === 'camp') {
    campGroup.children.forEach(c => {
      if (c.userData.flames) {
        c.userData.flames.scale.y = 0.9 + Math.sin(now * 0.015) * 0.2;
        c.userData.flames.scale.y = 0.9 + Math.cos(now * 0.02) * 0.2;
      }
    });
  } else if (mode === 'hunt') {
    camera.fov += ((isAiming ? 45 : 60) - camera.fov) * 0.18;
    camera.updateProjectionMatrix();

    animals.forEach(a => {
      if (a.dead) return;
      if (!a.frozen) {
        a.mesh.position.x += a.dir * a.spec.speed * dt;
        if (a.mesh.position.x > 34) { a.dir = -1; a.mesh.rotation.y = -Math.PI / 2; }
        if (a.mesh.position.x < -34) { a.dir = 1; a.mesh.rotation.y = Math.PI / 2; }
      }
      const totalDps = a.burnDps + a.poisonDps + a.vortexDps;
      if (totalDps > 0) damageCreature(a, totalDps * dt, false, a.mesh.position);
      if (a.vortexDps > 0) a.vortexDps += dt * 4;
    });

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.vel.y -= (p.bounced ? 18 : 3.2) * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.wId === 'broadsword' || p.wId === 'holysword' || p.wId === 'hammer') p.mesh.rotation.x += 16 * dt;

      if (!p.bounced) {
        for (const a of animals) {
          if (a.dead) continue;
          const headWorld = new THREE.Vector3();
          a.mesh.userData.headMesh.getWorldPosition(headWorld);
          const hitRadius = 1.6 * a.spec.scale;
          if (p.mesh.position.distanceTo(headWorld) < hitRadius * 0.85) { triggerWeaponImpact(p, a, true); break; }
          const bodyWorld = a.mesh.position.clone().add(new THREE.Vector3(0, 1.1 * a.spec.scale, 0));
          if (p.mesh.position.distanceTo(bodyWorld) < hitRadius) { triggerWeaponImpact(p, a, false); break; }
        }
      }
      if (p.life <= 0) { huntGroup.remove(p.mesh); projectiles.splice(i, 1); }
    }

    for (let i = tethers.length - 1; i >= 0; i--) {
      tethers[i].life -= dt;
      if (tethers[i].life <= 0) { huntGroup.remove(tethers[i].line); tethers.splice(i, 1); }
    }

    if ((animals.length > 0 && animals.every(a => a.dead)) || (throwsLeft <= 0 && projectiles.length === 0)) {
      setTimeout(endHunt, 650);
      throwsLeft = -1;
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

loadState();
rebuildSceneForMap();
returnToCamp();
requestAnimationFrame(animate);
