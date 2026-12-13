// LANTERN TIDE — The Night the River Sang.
// An original fishing game: cast from a lantern-lit jetty on a slow river,
// read the nibbles, strike on the bite, and fight each fish home on a
// tension line. Sell the day's catch, upgrade your gear, fill the log,
// and hunt the two legendary fish that only rise after dark.
//
// Controls: hold/release SPACE or mouse to cast · SPACE/click to strike ·
// hold to reel · A/D or ←/→ to lean against a surge · 1/2/3 fishing spots ·
// Q cycle bait · B shop · L catch log · H help · M mute · P pause.

import { SPECIES, SPOTS, BAITS, UPGRADES, WEATHERS, RARITY_COLOR, DAY_GOALS } from './data.js';
import { drawFish, drawAngler, drawLantern, drawReeds, roundRect, seededRandom } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 720, WATER_Y = 452;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '7', 10) || 7;
let rng = seededRandom(SEED * 7919 + 13);
const rand = (a, b) => a + rng() * (b - a);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- save ----
const SAVE_KEY = 'lantern-tide-save-v1';
function freshSave() {
  return { coins: 30, day: 1, totalCaught: 0, bestKg: 0,
    upgrades: { rod: 0, line: 0, lantern: 0, basket: 0, charm: 0 },
    log: {}, muted: false };
}
let save = freshSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw && !SHOT) save = { ...freshSave(), ...JSON.parse(raw) };
} catch { /* private mode: play unsaved */ }
setMuted(!!save.muted);
function persist() {
  if (SHOT) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

// --------------------------------------------------------------- state ----
const G = {
  screen: 'title',        // title | play | shop | log | dayend
  phase: 'idle',          // idle | charging | flying | waiting | bite | reeling | caught | message
  t: 0, paused: false, help: false,
  spot: 0, bait: 0, weather: WEATHERS[0],
  dayTime: 180, dayCoins: 0, dayCaught: 0, dayBest: null, goalIdx: 0, goalPaid: false,
  streak: 0, message: '', messageT: 0, messageColor: '#ffe9b8',
  power: 0, powerDir: 1, castDist: 0,
  bobber: { x: 0, y: 0, vx: 0, vy: 0, splash: 0 },
  biteIn: 0, nibbleIn: 0, biteWindow: 0, biteAge: 0, perfect: false,
  fish: null,        // { sp, kg, coins, dist, tension, stamina, surge, surgeT, slackT, x, y, jump }
  caught: null,      // last catch card data
  ambient: [], particles: [], ripples: [], floaters: [], fireflies: [],
  buttons: [], mouse: { x: 0, y: 0, down: false }, keys: {},
  reelClickT: 0, strainT: 0, shake: 0, flash: 0,
};
const stars = Array.from({ length: 150 }, () => ({ x: rng() * W, y: rng() * 330, r: rand(0.6, 2), p: rand(0, 6.28) }));
for (let i = 0; i < 26; i++) G.fireflies.push({ x: rand(40, W - 40), y: rand(300, 470), p: rand(0, 6.28), s: rand(0.4, 1.1) });
function spawnAmbient() {
  G.ambient = [];
  for (let i = 0; i < 7; i++) {
    G.ambient.push({ sp: pick(SPECIES.slice(0, 8)), x: rand(420, 1240), y: rand(WATER_Y + 46, H - 60),
      dir: rng() < 0.5 ? 1 : -1, speed: rand(14, 38), size: rand(46, 96), phase: rand(0, 6.28) });
  }
}
spawnAmbient();

const up = (id) => save.upgrades[id] || 0;
const reelPower = () => 1 + up('rod') * 0.12;
const lineStrength = () => 1 + up('line') * 0.15;
const priceMult = () => 1 + up('basket') * 0.10;
const rareMult = () => (1 + up('lantern') * 0.08) * BAITS[G.bait].rare * G.weather.rare;

function say(text, color = '#ffe9b8', seconds = 2.6) {
  G.message = text; G.messageColor = color; G.messageT = seconds;
  if (statusEl) statusEl.textContent = text;
}
function floater(x, y, text, color = '#ffd76e', size = 26) {
  G.floaters.push({ x, y, text, color, size, age: 0 });
}
function splash(x, y, n = 26, power = 1) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: rand(-90, 90) * power, vy: rand(-230, -50) * power,
      r: rand(1.6, 4.2), age: 0, life: rand(0.4, 0.9), color: 'rgba(200,235,255,0.9)', grav: 620 });
  }
  G.ripples.push({ x, y: y + 4, r: 8, age: 0 });
  G.ripples.push({ x, y: y + 4, r: 2, age: -0.18 });
}
function sparkle(x, y, n = 18, color = '#ffd76e') {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x: x + rand(-40, 40), y: y + rand(-30, 30), vx: rand(-36, 36), vy: rand(-70, -12),
      r: rand(1.4, 3.4), age: 0, life: rand(0.6, 1.3), color, grav: -30 });
  }
}

// ------------------------------------------------------------ fish pick ---
function rollSpecies() {
  const spot = SPOTS[G.spot];
  const farBonus = 1 + G.castDist * 0.9; // long casts reach deeper, rarer water
  let total = 0;
  const weighted = spot.table.map(([id, w]) => {
    const sp = SPECIES.find((s) => s.id === id);
    const rareBoost = sp.rarity === 'Common' ? 1 : Math.pow(rareMult() * farBonus, sp.rarity === 'Legendary' ? 1.6 : 1);
    const weight = w * rareBoost;
    total += weight;
    return { sp, weight };
  });
  let roll = rng() * total;
  for (const entry of weighted) { roll -= entry.weight; if (roll <= 0) return entry.sp; }
  return weighted[weighted.length - 1].sp;
}
function makeFish(sp) {
  const kg = +(sp.kg[0] + Math.pow(rng(), 1.6) * (sp.kg[1] - sp.kg[0])).toFixed(1);
  const sizeFrac = (kg - sp.kg[0]) / Math.max(0.1, sp.kg[1] - sp.kg[0]);
  const coins = Math.round(sp.coins * (0.7 + sizeFrac * 0.9) * priceMult());
  return { sp, kg, coins, sizeFrac, dist: 100, tension: 18, stamina: 100,
    surge: 0, surgeT: rand(1.2, 2.4), slackT: 0, x: G.bobber.x, y: WATER_Y + 60, jump: 0, phase: rand(0, 6.28) };
}

// ------------------------------------------------------------- day flow ---
function startDay() {
  G.screen = 'play'; G.phase = 'idle';
  G.dayTime = 180; G.dayCoins = 0; G.dayCaught = 0; G.dayBest = null;
  G.streak = 0; G.goalIdx = 0; G.goalPaid = false;
  G.weather = pick(WEATHERS);
  spawnAmbient();
  say(`Day ${save.day} · ${G.weather.icon} ${G.weather.name} — hold SPACE to cast`, '#ffe9b8', 3.4);
}
function endDay() {
  G.screen = 'dayend'; G.phase = 'idle'; G.fish = null;
  sfx.dayEnd();
  persist();
}

// ------------------------------------------------------------ cast flow ---
function beginCharge() {
  if (G.screen !== 'play' || G.phase !== 'idle') return;
  const bait = BAITS[G.bait];
  if (bait.cost > 0 && save.coins < bait.cost) {
    say(`Not enough coins for ${bait.name} — switched to River Worm`, '#ff9a8a');
    G.bait = 0; sfx.deny(); return;
  }
  G.phase = 'charging'; G.power = 0; G.powerDir = 1;
}
function releaseCast() {
  if (G.phase !== 'charging') return;
  const bait = BAITS[G.bait];
  if (bait.cost > 0) { save.coins -= bait.cost; floater(150, 108, `-${bait.cost} 🪙 bait`, '#ffb08a', 19); }
  G.castDist = G.power;
  G.phase = 'flying';
  const tip = rodTip();
  G.bobber = { x: tip.x, y: tip.y, vx: 260 + G.power * 560, vy: -330 - G.power * 130, splash: 0 };
  sfx.cast();
}
function landBobber() {
  G.phase = 'waiting';
  G.bobber.y = WATER_Y + 6;
  splash(G.bobber.x, WATER_Y + 4, 30, 0.9);
  sfx.splash(false);
  const lure = BAITS[G.bait].lure * G.weather.bite;
  G.biteIn = rand(2.2, 6.5) / lure;
  G.nibbleIn = rand(0.8, 1.8);
  say('The bobber settles… watch the water', '#cfe6ff', 2);
}
function startBite() {
  G.phase = 'bite'; G.biteAge = 0;
  G.biteWindow = 0.95 + up('lantern') * 0.16;
  G.fish = makeFish(rollSpecies());
  splash(G.bobber.x, WATER_Y + 4, 20, 0.8);
  sfx.bite();
  say('❗ A bite — STRIKE! (SPACE / click)', '#ffd76e', 1.2);
}
function strike() {
  if (G.phase !== 'bite') return;
  G.perfect = G.biteAge <= 0.3;
  G.phase = 'reeling';
  G.fish.tension = G.perfect ? 34 : 46;
  G.fish.dist = 88 + G.castDist * 22;
  G.flash = G.perfect ? 0.35 : 0.15;
  splash(G.bobber.x, WATER_Y + 4, 40, 1.2);
  sfx.strike(); sfx.splash(true);
  say(G.perfect ? '✨ PERFECT STRIKE! Hold to reel — ease off in the red!' : 'Hooked! Hold to reel — ease off in the red!',
    G.perfect ? '#ffd76e' : '#cfe6ff', 2.4);
}
function missBite() {
  G.phase = 'idle'; G.fish = null; G.streak = 0;
  splash(G.bobber.x, WATER_Y + 4, 14, 0.6);
  sfx.escape();
  say('Too slow — it spat the hook and vanished.', '#ff9a8a');
}
function loseFish(reason) {
  const name = G.fish ? G.fish.sp.name : 'fish';
  G.phase = 'idle'; G.fish = null; G.streak = 0; G.shake = 0.35;
  if (reason === 'snap') { sfx.snap(); say(`💥 The line snapped! The ${name} is gone…`, '#ff8a7a', 3); }
  else { sfx.escape(); say(`The ${name} slipped the hook on a slack line…`, '#ff9a8a', 3); }
}
function landFish() {
  const f = G.fish;
  const streakBonus = G.streak * (2 + up('charm'));
  const perfectBonus = G.perfect ? Math.round(f.coins * 0.25) : 0;
  const total = f.coins + streakBonus + perfectBonus;
  G.streak += 1;
  save.coins += total; G.dayCoins += total; G.dayCaught += 1; save.totalCaught += 1;
  save.bestKg = Math.max(save.bestKg, f.kg);
  const entry = save.log[f.sp.id] || { count: 0, best: 0 };
  const isNew = entry.count === 0;
  entry.count += 1; entry.best = Math.max(entry.best, f.kg);
  save.log[f.sp.id] = entry;
  if (!G.dayBest || f.kg > G.dayBest.kg) G.dayBest = { name: f.sp.name, kg: f.kg };
  G.caught = { ...f, total, streakBonus, perfectBonus, isNew, count: entry.count };
  G.phase = 'caught'; G.fish = null;
  splash(430, WATER_Y + 2, 46, 1.3);
  sparkle(640, 300, f.sp.rarity === 'Legendary' ? 60 : 26, RARITY_COLOR[f.sp.rarity]);
  sfx.catchJingle(f.sp.rarity); sfx.splash(true);
  floater(640, 196, `+${total} 🪙`, '#ffd76e', 34);
  checkGoal();
  persist();
  say(`${f.sp.name} landed! ${G.dayCaught} caught today.`, RARITY_COLOR[f.sp.rarity], 3);
}
function checkGoal() {
  const goal = DAY_GOALS[G.goalIdx];
  if (goal && !G.goalPaid && G.dayCoins >= goal.coins) {
    const bonus = 25 + G.goalIdx * 25;
    save.coins += bonus; G.dayCoins += bonus; G.goalPaid = true;
    floater(640, 150, `🎯 Day goal! +${bonus} 🪙`, '#7fd98f', 28);
    sfx.coin();
    if (G.goalIdx < DAY_GOALS.length - 1) { G.goalIdx += 1; G.goalPaid = false; }
  }
}

// --------------------------------------------------------------- update ---
function rodAngle() {
  if (G.phase === 'charging') return -0.55 - G.power * 0.75;
  if (G.phase === 'reeling' && G.fish) return -0.95 + (G.fish.tension / 100) * 0.55;
  if (G.phase === 'waiting' || G.phase === 'bite') return -0.72 + Math.sin(G.t * 1.6) * 0.03;
  return -0.78 + Math.sin(G.t * 1.1) * 0.045;
}
function rodTip() {
  const gx = 252 + 26, gy = 452 - 72;
  const a = rodAngle();
  return { x: gx + Math.cos(a) * 190, y: gy + Math.sin(a) * 190 };
}
const holding = () => G.mouse.down || !!G.keys[' '];

function update(dt) {
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake -= dt;
  if (G.flash > 0) G.flash -= dt;
  for (const p of G.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; }
  G.particles = G.particles.filter((p) => p.age < p.life);
  for (const r of G.ripples) { r.age += dt; if (r.age > 0) r.r += dt * 46; }
  G.ripples = G.ripples.filter((r) => r.age < 1.5);
  for (const f of G.floaters) { f.age += dt; f.y -= dt * 42; }
  G.floaters = G.floaters.filter((f) => f.age < 1.7);
  for (const a of G.ambient) {
    a.x += a.dir * a.speed * dt; a.phase += dt * 6;
    if (a.x > W + 80) { a.x = 400; } if (a.x < 360) { a.x = W + 60; a.dir = -1; }
    if (rng() < dt * 0.05) a.dir *= -1;
  }
  if (G.screen !== 'play' || SHOT) return;
  if (G.phase !== 'caught') {
    G.dayTime -= dt;
    if (G.dayTime <= 0) { G.dayTime = 0; endDay(); return; }
  }

  if (G.phase === 'charging') {
    G.power += G.powerDir * dt * 0.95;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
    if (!holding()) releaseCast();
  } else if (G.phase === 'flying') {
    const b = G.bobber;
    b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y >= WATER_Y + 6 && b.vy > 0) landBobber();
  } else if (G.phase === 'waiting') {
    G.biteIn -= dt; G.nibbleIn -= dt;
    // A curious shadow circles the bobber as the bite nears.
    if (G.nibbleIn <= 0 && G.biteIn > 0.4) {
      G.nibbleIn = rand(0.7, 1.7);
      G.ripples.push({ x: G.bobber.x + rand(-16, 16), y: WATER_Y + 8, r: 4, age: 0 });
      if (rng() < 0.65) { sfx.nibble(); floater(G.bobber.x, WATER_Y - 34, '…nibble…', '#cfe6ff', 17); }
    }
    if (G.biteIn <= 0) startBite();
  } else if (G.phase === 'bite') {
    G.biteAge += dt;
    G.bobber.y = WATER_Y + 14 + Math.sin(G.t * 30) * 3;
    if (G.biteAge > G.biteWindow) missBite();
  } else if (G.phase === 'reeling' && G.fish) {
    updateReel(dt);
  }
}

function updateReel(dt) {
  const f = G.fish;
  const fight = f.sp.fight * (1 - up('charm') * 0.07);
  f.phase += dt * (7 + fight * 4);
  // Surge cycle: the fish lunges left or right; lean the other way.
  f.surgeT -= dt;
  if (f.surgeT <= 0) {
    f.surge = f.surge === 0 ? (rng() < 0.5 ? -1 : 1) : 0;
    f.surgeT = f.surge === 0 ? rand(0.9, 1.9) / fight : rand(0.8, 1.5);
    if (f.surge !== 0) splash(f.x, WATER_Y + 4, 16, 0.9);
  }
  const lean = (G.keys['d'] || G.keys['arrowright'] ? 1 : 0) - (G.keys['a'] || G.keys['arrowleft'] ? 1 : 0);
  const leaningRight = f.surge !== 0 && lean === -f.surge;
  const leaningWrong = f.surge !== 0 && lean === f.surge;

  if (holding()) {
    const sweet = f.tension >= 30 && f.tension <= 86;
    f.dist -= dt * (7.5 * reelPower()) * (f.stamina <= 0 ? 1.7 : 1) * (sweet ? 1.15 : 0.8);
    f.tension += dt * (15 + fight * 13) * (f.surge !== 0 ? 1.45 : 1) / lineStrength();
    if (sweet) f.stamina -= dt * (9 + reelPower() * 3);
    G.reelClickT -= dt;
    if (G.reelClickT <= 0) { G.reelClickT = 0.09; sfx.reelClick(); }
  } else {
    f.tension -= dt * 30;
    if (f.stamina > 0) f.dist += dt * 2.6 * fight; // it takes line back
    f.stamina = Math.min(100, f.stamina + dt * 2.2);
  }
  if (leaningRight) f.tension -= dt * 17;
  if (leaningWrong) f.tension += dt * 15;
  f.tension = clamp(f.tension, 0, 112);
  f.dist = clamp(f.dist, 0, 118);

  // Fish position rides the line between bobber point and the jetty.
  const targetX = lerp(448, G.bobber.x, f.dist / 100);
  f.x = lerp(f.x, targetX + (f.surge * 26), dt * 5);
  f.jump = Math.max(0, f.jump - dt * 2.2);
  if (f.surge !== 0 && rng() < dt * 1.4) { f.jump = 1; splash(f.x, WATER_Y + 4, 22, 1.1); sfx.splash(false); }
  f.y = WATER_Y + 44 - f.jump * 74 + Math.sin(G.t * 5) * 5;

  if (f.tension > 74) {
    G.strainT -= dt;
    if (G.strainT <= 0) { G.strainT = 0.34; sfx.strain(); }
    if (rng() < dt * 6) splash(f.x, WATER_Y + 4, 8, 0.7);
  }
  if (f.tension >= 100) { loseFish('snap'); return; }
  if (f.tension < 7) { f.slackT += dt; if (f.slackT > 2.6) { loseFish('slack'); return; } }
  else f.slackT = Math.max(0, f.slackT - dt * 2);
  if (f.dist <= 1.5) landFish();
  else if (f.dist >= 117) loseFish('slack');
}

// --------------------------------------------------------------- render ---
function text(str, x, y, size = 20, color = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,14,26,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function panel(x, y, w, h, fill = 'rgba(10,24,42,0.86)', stroke = 'rgba(255,201,106,0.5)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}
function button(id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const fill = opts.disabled ? 'rgba(40,52,70,0.85)'
    : opts.primary ? (hover ? '#ffb84a' : '#f09a2e')
    : hover ? 'rgba(46,84,120,0.95)' : 'rgba(22,44,70,0.92)';
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe1a3' : 'rgba(160,205,240,0.55)';
  ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    opts.disabled ? '#8aa0b5' : opts.primary ? '#2a1a05' : '#eaf4ff', 'center', 800);
  if (!opts.disabled) G.buttons.push({ id, x, y, w, h });
  return hover;
}
function bar(x, y, w, h, frac, color, bg = 'rgba(8,18,32,0.8)') {
  ctx.fillStyle = bg; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  if (frac > 0.01) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 2, y + 2, Math.max(h - 4, (w - 4) * clamp(frac, 0, 1)), h - 4, (h - 4) / 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}

function drawScene() {
  const spot = SPOTS[G.spot];
  const dayFrac = G.screen === 'play' ? clamp(G.dayTime / 180, 0, 1) : 0.72;
  // Sky: sunset melts into night as the day timer runs down.
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, spot.sky[0]); sky.addColorStop(0.62, spot.sky[1]); sky.addColorStop(1, spot.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER_Y);
  ctx.fillStyle = `rgba(4,8,24,${(1 - dayFrac) * 0.42})`; ctx.fillRect(0, 0, W, WATER_Y);
  for (const s of stars) {
    ctx.globalAlpha = (0.35 + (1 - dayFrac) * 0.65) * (0.6 + 0.4 * Math.sin(G.t * 2 + s.p));
    ctx.fillStyle = '#eaf2ff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Moon + halo.
  const moonX = 1064, moonY = 96;
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 130);
  halo.addColorStop(0, 'rgba(255,244,200,0.5)'); halo.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(moonX, moonY, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf3d0'; ctx.beginPath(); ctx.arc(moonX, moonY, 38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(220,200,150,0.5)';
  [[-12, -8, 8], [14, 10, 6], [4, -18, 5]].forEach(([dx, dy, r]) => {
    ctx.beginPath(); ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2); ctx.fill();
  });
  // Far hills + mangrove silhouettes (parallax layers).
  ctx.fillStyle = spot.hill;
  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, WATER_Y - 66 - Math.sin(x * 0.008 + G.spot * 2) * 34 - Math.sin(x * 0.021) * 12);
  ctx.lineTo(W, WATER_Y); ctx.fill();
  ctx.fillStyle = 'rgba(6,20,30,0.92)';
  const rnd = seededRandom(400 + G.spot * 37);
  for (let i = 0; i < 15; i++) {
    const tx = 380 + rnd() * 900, th = 58 + rnd() * 66;
    ctx.fillRect(tx - 3, WATER_Y - th, 6, th);
    ctx.beginPath(); ctx.ellipse(tx, WATER_Y - th - 12, 34 + rnd() * 30, 22 + rnd() * 14, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (G.spot === 2) { // the sunken chapel tower
    ctx.fillStyle = 'rgba(8,18,36,0.95)';
    ctx.fillRect(896, WATER_Y - 196, 74, 196);
    ctx.beginPath(); ctx.moveTo(886, WATER_Y - 196); ctx.lineTo(933, WATER_Y - 262); ctx.lineTo(980, WATER_Y - 196); ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    roundRect(ctx, 918, WATER_Y - 168, 30, 52, 14); ctx.fill();
    ctx.fillStyle = 'rgba(8,18,36,0.95)'; ctx.fillRect(930, WATER_Y - 168, 5, 52);
  }
  // Water.
  const water = ctx.createLinearGradient(0, WATER_Y, 0, H);
  water.addColorStop(0, spot.water[0]); water.addColorStop(1, spot.water[1]);
  ctx.fillStyle = water; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Moon glitter path.
  for (let i = 0; i < 46; i++) {
    const gy = WATER_Y + 8 + i * 5.6;
    const gw = 16 + i * 2.6 + Math.sin(G.t * 2.4 + i * 1.7) * 14;
    ctx.fillStyle = `rgba(255,240,190,${0.16 - i * 0.0026})`;
    ctx.fillRect(moonX - gw / 2 + Math.sin(G.t * 1.8 + i) * 9, gy, gw, 2.6);
  }
  // Surface shimmer lines.
  ctx.strokeStyle = 'rgba(190,230,255,0.28)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const wy = WATER_Y + 10 + i * 29;
    ctx.beginPath();
    for (let x = 330; x <= W; x += 42) {
      const yy = wy + Math.sin(G.t * 1.7 + x * 0.018 + i * 2.1) * 2.6;
      if (x === 330) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Ambient fish shadows under the surface.
  for (const a of G.ambient) {
    drawFish(ctx, a.sp, a.x, a.y, a.size, a.dir, a.phase, 0.34, true);
  }
  // Underwater plants + stones.
  const prnd = seededRandom(90 + G.spot);
  ctx.strokeStyle = 'rgba(30,110,90,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const px = 400 + prnd() * 860, ph = 34 + prnd() * 66;
    ctx.beginPath(); ctx.moveTo(px, H);
    ctx.quadraticCurveTo(px + Math.sin(G.t + px) * 8, H - ph * 0.6, px + Math.sin(G.t * 1.3 + px) * 13, H - ph);
    ctx.stroke();
  }
  // Ripples.
  for (const r of G.ripples) {
    if (r.age < 0) continue;
    ctx.strokeStyle = `rgba(210,240,255,${0.55 * (1 - r.age / 1.5)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
  }
  drawJetty();
  // Fireflies.
  for (const f of G.fireflies) {
    const fx = f.x + Math.sin(G.t * f.s + f.p) * 26;
    const fy = f.y + Math.cos(G.t * f.s * 0.8 + f.p * 2) * 15;
    const a = 0.35 + 0.65 * Math.abs(Math.sin(G.t * 1.6 + f.p * 3));
    ctx.fillStyle = `rgba(255,230,140,${a})`;
    ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,220,120,${a * 0.22})`;
    ctx.beginPath(); ctx.arc(fx, fy, 8, 0, Math.PI * 2); ctx.fill();
  }
  if (G.weather.id === 'mist') {
    for (let i = 0; i < 5; i++) {
      const mx = ((G.t * 16 + i * 330) % (W + 420)) - 210;
      const mist = ctx.createRadialGradient(mx, WATER_Y - 26, 10, mx, WATER_Y - 26, 230);
      mist.addColorStop(0, 'rgba(220,235,245,0.20)'); mist.addColorStop(1, 'rgba(220,235,245,0)');
      ctx.fillStyle = mist; ctx.beginPath(); ctx.ellipse(mx, WATER_Y - 26, 230, 46, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (G.weather.id === 'rain' && G.screen === 'play') {
    ctx.strokeStyle = 'rgba(180,220,255,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const rx = (i * 173 + G.t * 620) % W, ry = (i * 291 + G.t * 880) % H;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17);
    }
    ctx.stroke();
  }
}

function drawJetty() {
  // Posts + planks.
  ctx.fillStyle = '#3d2c1c';
  [70, 190, 310, 412].forEach((px) => ctx.fillRect(px, WATER_Y - 6, 15, 150));
  ctx.fillStyle = 'rgba(20,40,60,0.5)';
  [70, 190, 310, 412].forEach((px) => ctx.fillRect(px, WATER_Y + 34, 15, 116));
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#6b4a2c' : '#7a5636';
    ctx.fillRect(28 + i * 62, WATER_Y - 22, 58, 17);
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(28 + i * 62, WATER_Y - 8, 58, 3);
  }
  ctx.fillStyle = '#54381f'; ctx.fillRect(24, WATER_Y - 26, 440, 6);
  // Lantern post, basket, bucket of bait, coiled rope.
  ctx.fillStyle = '#3d2c1c'; ctx.fillRect(96, WATER_Y - 150, 9, 128);
  ctx.fillRect(96, WATER_Y - 150, 44, 8);
  drawLantern(ctx, 140, WATER_Y - 122, G.t, 1.05);
  ctx.strokeStyle = '#3d2c1c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(140, WATER_Y - 146); ctx.lineTo(140, WATER_Y - 138); ctx.stroke();
  // Woven basket with the day's catch peeking out.
  ctx.fillStyle = '#a87c3f';
  ctx.beginPath(); ctx.moveTo(330, WATER_Y - 58); ctx.lineTo(392, WATER_Y - 58);
  ctx.lineTo(384, WATER_Y - 24); ctx.lineTo(338, WATER_Y - 24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,25,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(332 + i * 3, WATER_Y - 48 + i * 9); ctx.lineTo(390 - i * 3, WATER_Y - 48 + i * 9); ctx.stroke(); }
  if (G.dayCaught > 0) drawFish(ctx, SPECIES[G.dayCaught % SPECIES.length], 361, WATER_Y - 62, 52, 1, G.t * 7, 1);
  text(`🧺 ${G.dayCaught}`, 361, WATER_Y - 86, 19, '#ffe9b8', 'center', 800);
  // Bucket.
  ctx.fillStyle = '#4a6b8a'; ctx.beginPath();
  ctx.moveTo(150, WATER_Y - 52); ctx.lineTo(188, WATER_Y - 52); ctx.lineTo(183, WATER_Y - 24); ctx.lineTo(155, WATER_Y - 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7fb2d9'; ctx.beginPath(); ctx.ellipse(169, WATER_Y - 52, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
  drawReeds(ctx, 478, WATER_Y + 26, 118, G.t, 1234);
  drawReeds(ctx, 1216, WATER_Y + 30, 140, G.t, 987);
  drawReeds(ctx, 660, WATER_Y + 18, 84, G.t, 555, '#17402f');
}

function drawLineAndFish() {
  const lean = (G.keys['d'] || G.keys['arrowright'] ? 1 : 0) - (G.keys['a'] || G.keys['arrowleft'] ? 1 : 0);
  const { tipX, tipY } = drawAngler(ctx, 252, WATER_Y - 24, G.t, rodAngle(), lean);
  let endX = null, endY = null;
  if (G.phase === 'flying' || G.phase === 'waiting' || G.phase === 'bite') {
    endX = G.bobber.x; endY = G.bobber.y;
  } else if (G.phase === 'reeling' && G.fish) {
    endX = G.fish.x + 30; endY = Math.min(G.fish.y, WATER_Y + 16);
  } else if (G.phase === 'idle' || G.phase === 'charging' || G.screen === 'title') {
    endX = tipX + 26; endY = tipY + 74 + Math.sin(G.t * 2) * 5; // lure dangling
  }
  if (endX === null) return;
  const tension = G.phase === 'reeling' && G.fish ? G.fish.tension : 12;
  const sag = clamp(46 - tension * 0.42, 3, 46);
  ctx.strokeStyle = tension > 82 ? 'rgba(255,120,100,0.95)' : 'rgba(240,248,255,0.9)';
  ctx.lineWidth = tension > 82 ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + endX) / 2, (tipY + endY) / 2 + sag, endX, endY);
  ctx.stroke();
  if (G.phase === 'waiting' || G.phase === 'bite' || G.phase === 'flying') {
    // Red-and-white bobber.
    const bobY = G.phase === 'waiting' ? WATER_Y + 6 + Math.sin(G.t * 2.6) * 3 : G.bobber.y;
    ctx.fillStyle = '#e8f2fa'; ctx.beginPath(); ctx.arc(G.bobber.x, bobY, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#e23a3a'; ctx.beginPath(); ctx.arc(G.bobber.x, bobY, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76e'; ctx.fillRect(G.bobber.x - 1.6, bobY - 17, 3.2, 9);
    if (G.phase === 'bite') {
      const pulse = 1 + Math.sin(G.t * 18) * 0.16;
      text('❗', G.bobber.x, bobY - 52, 44 * pulse, '#ffd76e', 'center', 900);
      bar(G.bobber.x - 44, bobY - 92, 88, 10, 1 - G.biteAge / G.biteWindow, '#ffd76e');
    }
  }
  if (G.phase === 'reeling' && G.fish) {
    const f = G.fish;
    const size = 96 + f.sizeFrac * 96 + (f.sp.rarity === 'Legendary' ? 36 : 0);
    const dir = f.surge !== 0 ? f.surge : -1;
    drawFish(ctx, f.sp, f.x, f.y, size, dir, f.phase, 1);
    if (f.jump > 0.25) { // spray arc off the leaping fish
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = 'rgba(210,240,255,0.85)';
        ctx.beginPath();
        ctx.arc(f.x + rand(-46, 46), f.y + rand(6, 40), rand(1.6, 3.6), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (f.surge !== 0) {
      const arrow = f.surge < 0 ? '◀◀ SURGE! Lean D ▶' : '◀ Lean A · SURGE! ▶▶';
      text(arrow, clamp(f.x, 300, 980), WATER_Y - 66, 25, '#ffb08a', 'center', 900);
    }
  }
}

function drawParticles() {
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = clamp(1.6 - f.age, 0, 1);
    text(f.text, f.x, f.y, f.size, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

function drawHUD() {
  panel(16, 14, 520, 74);
  text(`🌙 Day ${save.day}`, 36, 38, 23, '#ffe9b8', 'left', 900);
  text(`${G.weather.icon} ${G.weather.name}`, 176, 38, 18, '#cfe6ff', 'left', 700);
  const mins = Math.max(0, Math.ceil(G.dayTime));
  text(`⏳ ${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`, 372, 38, 22,
    G.dayTime < 25 ? '#ff9a8a' : '#fff', 'left', 900);
  bar(36, 64, 300, 12, G.dayTime / 180, G.dayTime < 25 ? '#ff8a6a' : '#ffd76e');
  const goal = DAY_GOALS[G.goalIdx];
  text(goal ? `🎯 ${goal.label} (${Math.min(G.dayCoins, goal.coins)}/${goal.coins})` : '🎯 All day goals done!',
    348, 70, 15.5, '#a8e6b0', 'left', 700);

  panel(744, 14, 520, 74);
  text(`🪙 ${save.coins}`, 764, 38, 25, '#ffd76e', 'left', 900);
  text(`🐟 Today ${G.dayCaught} · +${G.dayCoins} 🪙`, 900, 38, 19, '#eaf4ff', 'left', 800);
  text(`🔥 Streak ${G.streak}`, 1136, 38, 19, G.streak >= 3 ? '#ffb84a' : '#cfe6ff', 'left', 800);
  text(`📖 Log ${Object.keys(save.log).length}/${SPECIES.length} species · ${save.totalCaught} all-time · best ${save.bestKg.toFixed(1)} kg`,
    764, 68, 16, '#a9c6de', 'left', 700);

  // Spot + bait selectors (bottom left).
  SPOTS.forEach((spot, i) => {
    const x = 16 + i * 196, y = H - 62;
    const active = G.spot === i;
    ctx.fillStyle = active ? 'rgba(240,154,46,0.95)' : 'rgba(16,36,58,0.88)';
    roundRect(ctx, x, y, 186, 48, 12); ctx.fill();
    ctx.strokeStyle = active ? '#ffe1a3' : 'rgba(160,205,240,0.5)'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, 186, 48, 12); ctx.stroke();
    text(`${spot.key} · ${spot.name}`, x + 93, y + 16, 16.5, active ? '#2a1a05' : '#eaf4ff', 'center', 900);
    text(spot.depth, x + 93, y + 35, 13.5, active ? '#5a3a10' : '#a9c6de', 'center', 700);
    G.buttons.push({ id: `spot:${i}`, x, y, w: 186, h: 48 });
  });
  const bait = BAITS[G.bait];
  button('bait', 612, H - 62, 218, 48, `Q · ${bait.name}${bait.cost ? ` (${bait.cost}🪙)` : ' (free)'}`, { size: 16.5 });
  button('shop', 842, H - 62, 128, 48, 'B · 🛒 Shop', { size: 17 });
  button('log', 980, H - 62, 128, 48, 'L · 📖 Log', { size: 17 });
  button('help', 1118, H - 62, 68, 48, 'H · ?', { size: 17 });
  button('mute', 1194, H - 62, 70, 48, isMuted() ? '🔇' : '🔊', { size: 19 });

  if (G.messageT > 0 && G.message) {
    ctx.globalAlpha = clamp(G.messageT, 0, 1);
    panel(340, 98, 600, 44, 'rgba(8,20,38,0.82)', 'rgba(255,215,110,0.45)');
    text(G.message, 640, 121, 20, G.messageColor, 'center', 800);
    ctx.globalAlpha = 1;
  }
}

function drawPhaseUI() {
  if (G.phase === 'idle') {
    panel(430, 150, 420, 92, 'rgba(8,20,38,0.78)');
    text(`📍 ${SPOTS[G.spot].name}`, 640, 176, 23, '#ffe9b8', 'center', 900);
    text(SPOTS[G.spot].desc, 640, 204, 15.5, '#cfe6ff', 'center', 600);
    text('HOLD SPACE / mouse — release to cast far', 640, 226, 16.5, '#ffd76e', 'center', 800);
  }
  if (G.phase === 'charging') {
    panel(440, 140, 400, 86, 'rgba(8,20,38,0.85)');
    text('🎯 CAST POWER — release to throw!', 640, 164, 20, '#ffe9b8', 'center', 900);
    const grad = ctx.createLinearGradient(470, 0, 810, 0);
    grad.addColorStop(0, '#7fd98f'); grad.addColorStop(0.65, '#ffd76e'); grad.addColorStop(1, '#ff8a5a');
    bar(470, 188, 340, 20, G.power, grad);
    text(G.power > 0.82 ? 'DEEP WATER — rarer fish!' : G.power > 0.5 ? 'Good reach' : 'Shallows',
      640, 222, 15, '#cfe6ff', 'center', 700);
    // Trajectory preview dots.
    ctx.fillStyle = 'rgba(255,240,200,0.75)';
    let px = rodTip().x, py = rodTip().y, vx = 260 + G.power * 560, vy = -330 - G.power * 130;
    for (let i = 0; i < 26; i++) {
      vy += 900 * 0.045; px += vx * 0.045; py += vy * 0.045;
      if (py > WATER_Y) break;
      if (i % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (G.phase === 'reeling' && G.fish) {
    const f = G.fish;
    panel(790, 150, 452, 168, 'rgba(8,20,38,0.88)');
    text(`${f.sp.name}`, 1016, 178, 26, RARITY_COLOR[f.sp.rarity], 'center', 900);
    text(`${f.sp.rarity} · ~${f.kg.toFixed(1)} kg · worth ~${f.coins} 🪙`, 1016, 204, 16.5, '#cfe6ff', 'center', 700);
    text('LINE TENSION', 816, 232, 15, '#a9c6de', 'left', 800);
    const tColor = f.tension > 82 ? '#ff5a4a' : f.tension > 62 ? '#ffb84a' : '#7fd98f';
    bar(816, 244, 400, 20, f.tension / 100, tColor);
    // Sweet-zone marker.
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
    ctx.strokeRect(816 + 400 * 0.3, 242, 400 * 0.56, 24);
    text(f.tension > 82 ? '⚠ EASE OFF — line about to snap!' : f.tension < 10 ? '⚠ Too slack — it will slip the hook!' : 'Sweet zone drains its stamina',
      1016, 280, 15.5, f.tension > 82 || f.tension < 10 ? '#ff9a8a' : '#a8e6b0', 'center', 800);
    text('FISH STAMINA', 816, 302, 14, '#a9c6de', 'left', 800);
    bar(946, 294, 270, 14, f.stamina / 100, '#5ec8e6');
    panel(430, 150, 330, 74, 'rgba(8,20,38,0.85)');
    text(`🎣 Distance ${Math.max(0, Math.round(f.dist))} m`, 595, 176, 21, '#fff', 'center', 900);
    bar(456, 194, 278, 14, 1 - f.dist / 110, '#ffd76e');
    text(holding() ? 'REELING…' : 'Hold SPACE / mouse to reel', 595, 240, 16, holding() ? '#7fd98f' : '#ffe9b8', 'center', 800);
  }
  if (G.phase === 'caught' && G.caught) drawCatchCard();
}

function drawCatchCard() {
  const c = G.caught;
  const pop = 1 + Math.sin(Math.min(1, G.t * 3) * Math.PI) * 0.02;
  ctx.save(); ctx.translate(640, 330); ctx.scale(pop, pop); ctx.translate(-640, -330);
  panel(390, 150, 500, 360, 'rgba(9,22,40,0.94)', RARITY_COLOR[c.sp.rarity]);
  text(c.isNew ? '✨ NEW SPECIES! ✨' : `🐟 Caught #${G.dayCaught} today · #${c.count} of its kind`,
    640, 184, 19, c.isNew ? '#ffd76e' : '#a9c6de', 'center', 900);
  drawFish(ctx, c.sp, 640, 268, 185 + c.sizeFrac * 55, 1, G.t * 6, 1);
  text(c.sp.name, 640, 340, 34, RARITY_COLOR[c.sp.rarity], 'center', 900);
  text(`${c.sp.rarity} · ${c.kg.toFixed(1)} kg`, 640, 370, 20, '#fff', 'center', 800);
  text(c.sp.note, 640, 398, 15.5, '#cfe6ff', 'center', 600);
  const parts = [`${c.coins} 🪙`];
  if (c.perfectBonus) parts.push(`perfect +${c.perfectBonus}`);
  if (c.streakBonus) parts.push(`streak ×${G.streak} +${c.streakBonus}`);
  text(`Sold for ${c.total} 🪙  (${parts.join(' · ')})`, 640, 430, 18, '#ffd76e', 'center', 900);
  text(`Basket: ${G.dayCaught} fish · day earnings ${G.dayCoins} 🪙 · wallet ${save.coins} 🪙`,
    640, 458, 16, '#a8e6b0', 'center', 700);
  ctx.restore();
  button('again', 490, 528, 300, 54, '🎣 Cast again (SPACE)', { primary: true, size: 20 });
}

function drawTitle() {
  // A hero fish leaps beside the jetty on the title screen.
  const leap = Math.abs(Math.sin(G.t * 0.9));
  drawFish(ctx, SPECIES[10], 1075, WATER_Y - 24 - leap * 96, 168, -1, G.t * 8, 1);
  splash(1075, WATER_Y + 6, 2, 0.5);
  ctx.fillStyle = 'rgba(5,12,24,0.42)'; ctx.fillRect(0, 0, W, H);
  text('🏮 LANTERN TIDE 🏮', 640, 128, 74, '#ffd76e', 'center', 900);
  text('— The Night the River Sang —', 640, 182, 27, '#ffe9b8', 'center', 700);
  text('Cast from the jetty. Read the nibbles. Fight the deep ones home.', 640, 222, 20, '#eaf4ff', 'center', 600);
  panel(340, 252, 600, 168, 'rgba(8,20,38,0.88)');
  const rows = [
    '🎯  Hold SPACE / mouse to charge a cast, release to throw',
    '❗  Strike the instant the bobber dives — fast hands earn a bonus',
    '🎣  Hold to reel, ease off in the red, lean A/D against surges',
    '🛒  Sell every catch, upgrade your gear, fill the 14-fish log',
    '👑  Two legendary fish rise only in the deepest, darkest water',
  ];
  rows.forEach((row, i) => text(row, 640, 282 + i * 29, 17.5, '#d9ecff', 'center', 600));
  button('start', 470, 446, 340, 62, save.totalCaught > 0 ? `▶  Fish Day ${save.day}` : '▶  Start fishing', { primary: true, size: 25 });
  button('title-log', 470, 522, 164, 48, '📖 Catch log', { size: 17 });
  button('title-shop', 646, 522, 164, 48, '🛒 Shop', { size: 17 });
  text(`🪙 ${save.coins} · 🐟 ${save.totalCaught} caught all-time · 📖 ${Object.keys(save.log).length}/${SPECIES.length} species · best ${save.bestKg.toFixed(1)} kg`,
    640, 606, 18, '#ffe9b8', 'center', 800);
  text('Keyboard + mouse · sound on for nibbles (M to mute) · progress saves in your browser',
    640, 640, 15, '#a9c6de', 'center', 600);
}

function upgradeCost(u) { return Math.round(u.base * Math.pow(1.75, up(u.id))); }
function drawShop() {
  ctx.fillStyle = 'rgba(5,12,24,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(190, 64, 900, 592, 'rgba(9,22,40,0.96)');
  text('🛒  The Lantern Shop', 640, 108, 38, '#ffd76e', 'center', 900);
  text(`Wallet ${save.coins} 🪙 · today: ${G.dayCaught} fish for ${G.dayCoins} 🪙 · streak ×${G.streak}`,
    640, 146, 19, '#cfe6ff', 'center', 700);
  UPGRADES.forEach((u, i) => {
    const y = 176 + i * 82;
    const level = up(u.id);
    const maxed = level >= u.max;
    const cost = maxed ? null : upgradeCost(u);
    panel(230, y, 820, 70, 'rgba(16,38,62,0.9)', 'rgba(140,190,230,0.35)');
    text(`${u.icon} ${u.name}`, 262, y + 24, 22, '#fff', 'left', 900);
    text(u.desc, 262, y + 50, 15.5, '#a9c6de', 'left', 600);
    for (let p = 0; p < u.max; p++) {
      ctx.fillStyle = p < level ? '#ffd76e' : 'rgba(120,150,180,0.35)';
      ctx.beginPath(); ctx.arc(700 + p * 26, y + 35, 9, 0, Math.PI * 2); ctx.fill();
    }
    if (maxed) text('MAX ★', 960, y + 35, 20, '#ffd76e', 'center', 900);
    else button(`buy:${u.id}`, 884, y + 12, 140, 46, `Buy ${cost} 🪙`,
      { primary: save.coins >= cost, disabled: save.coins < cost, size: 18 });
  });
  text('Baits: Q cycles River Worm (free) · Firefly Paste (4🪙, faster bites) · Golden Grub (12🪙, rarer fish)',
    640, 600, 16, '#ffe9b8', 'center', 700);
  button('close', 540, 618, 200, 0 + 0, '', { disabled: true }); // spacer keeps layout honest
  G.buttons.pop();
  button('close', 1050, 84, 44, 44, '✕', { size: 20 });
}

function drawLog() {
  ctx.fillStyle = 'rgba(5,12,24,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(90, 52, 1100, 616, 'rgba(9,22,40,0.96)');
  const found = Object.keys(save.log).length;
  text('📖  Catch Log — what the river has given you', 640, 92, 34, '#ffd76e', 'center', 900);
  text(`${found}/${SPECIES.length} species · ${save.totalCaught} fish all-time · today ${G.dayCaught} fish worth ${G.dayCoins} 🪙 · wallet ${save.coins} 🪙`,
    640, 126, 18, '#cfe6ff', 'center', 700);
  SPECIES.forEach((sp, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 126 + col * 540, y = 148 + row * 72;
    const entry = save.log[sp.id];
    panel(x, y, 516, 62, entry ? 'rgba(16,38,62,0.92)' : 'rgba(10,22,38,0.75)',
      entry ? RARITY_COLOR[sp.rarity] : 'rgba(110,140,170,0.3)');
    drawFish(ctx, sp, x + 74, y + 31, 104, 1, G.t * 5 + i, entry ? 1 : 0.85, !entry);
    if (entry) {
      text(sp.name, x + 146, y + 20, 19, RARITY_COLOR[sp.rarity], 'left', 900);
      text(`${sp.rarity} · caught ×${entry.count} · best ${entry.best.toFixed(1)} kg`, x + 146, y + 44, 15, '#cfe6ff', 'left', 700);
    } else {
      text('??? — not yet caught', x + 146, y + 20, 18, '#7e97ad', 'left', 800);
      text(`${sp.rarity} · ${sp.kg[0]}–${sp.kg[1]} kg · try ${sp.rarity === 'Legendary' || sp.rarity === 'Epic' ? 'deep casts at the Sunken Chapel' : 'the reeds and jetty'}`,
        x + 146, y + 44, 14.5, '#63798e', 'left', 600);
    }
  });
  button('close', 1146, 72, 44, 44, '✕', { size: 20 });
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(5,12,24,0.58)'; ctx.fillRect(0, 0, W, H);
  panel(330, 96, 620, 500, 'rgba(9,22,40,0.96)');
  text(`🌅  Day ${save.day} is done`, 640, 150, 42, '#ffd76e', 'center', 900);
  text('The lanterns gutter. The river keeps the rest.', 640, 192, 18, '#cfe6ff', 'center', 600);
  const lines = [
    ['🐟 Fish caught', `${G.dayCaught}`],
    ['🪙 Earned today', `${G.dayCoins} coins`],
    ['🏆 Best of the day', G.dayBest ? `${G.dayBest.name} · ${G.dayBest.kg.toFixed(1)} kg` : '—'],
    ['📖 Log progress', `${Object.keys(save.log).length}/${SPECIES.length} species`],
    ['👛 Wallet', `${save.coins} coins`],
  ];
  lines.forEach(([label, value], i) => {
    const y = 248 + i * 52;
    text(label, 410, y, 21, '#a9c6de', 'left', 700);
    text(value, 870, y, 22, '#fff', 'right', 900);
  });
  button('next-day', 450, 522, 380, 56, `▶  Start Day ${save.day + 1}`, { primary: true, size: 23 });
}

function drawHelp() {
  ctx.fillStyle = 'rgba(5,12,24,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(290, 84, 700, 552, 'rgba(9,22,40,0.97)');
  text('🎣  How to fish the Lantern Tide', 640, 128, 32, '#ffd76e', 'center', 900);
  const rows = [
    ['Cast', 'Hold SPACE / mouse to charge, release to throw. Farther = deeper, rarer.'],
    ['Wait', 'Nibbles ripple the bobber. A red ❗ means a real bite — strike fast!'],
    ['Strike', 'SPACE / click inside the window. Under 0.3 s = PERFECT (+25% price).'],
    ['Reel', 'Hold to reel. Tension in the green drains stamina; red snaps the line.'],
    ['Surges', 'Fish lunge ◀ or ▶ — lean the opposite way with A / D.'],
    ['Slack', 'Let tension fall to zero for long and the hook slips free.'],
    ['Spots', '1 Moonlit Jetty · 2 Reed Hollow · 3 Sunken Chapel (deep, legendary).'],
    ['Bait', 'Q cycles worm / firefly paste / golden grub.'],
    ['Shop & log', 'B opens the shop, L the catch log. Days last 3 minutes.'],
    ['Weather', 'Mist and golden hour favour rare fish; rain makes them hungry.'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 176 + i * 42;
    text(k, 340, y, 18, '#ffd76e', 'left', 900);
    text(v, 470, y, 16.5, '#eaf4ff', 'left', 600);
  });
  button('close-help', 540, 584, 200, 44, 'Back to the river', { primary: true, size: 18 });
}

// ---------------------------------------------------------------- input ---
function toGame(evt) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (evt.clientX - rect.left - ox) / scale, y: (evt.clientY - rect.top - oy) / scale };
}
function pressAction() {
  sfx.unlock();
  if (G.help) return;
  if (G.screen === 'play') {
    if (G.phase === 'idle') beginCharge();
    else if (G.phase === 'bite') strike();
    else if (G.phase === 'caught') { G.phase = 'idle'; G.caught = null; }
  }
}
canvas.addEventListener('pointermove', (e) => { const p = toGame(e); G.mouse.x = p.x; G.mouse.y = p.y; });
canvas.addEventListener('pointerdown', (e) => {
  const p = toGame(e); G.mouse.x = p.x; G.mouse.y = p.y; G.mouse.down = true;
  const hit = [...G.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { activate(hit.id); return; }
  pressAction();
});
window.addEventListener('pointerup', () => { G.mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function activate(id) {
  sfx.unlock(); sfx.ui();
  if (id === 'start') startDay();
  else if (id === 'title-log') G.screen = 'log';
  else if (id === 'title-shop') G.screen = 'shop';
  else if (id === 'shop') G.screen = 'shop';
  else if (id === 'log') G.screen = 'log';
  else if (id === 'help') G.help = true;
  else if (id === 'close-help') G.help = false;
  else if (id === 'close') G.screen = G.dayTime > 0 && G.dayCaught >= 0 && G.screen !== 'title' ? 'play' : 'title';
  else if (id === 'mute') { setMuted(!isMuted()); save.muted = isMuted(); persist(); }
  else if (id === 'bait') { G.bait = (G.bait + 1) % BAITS.length; say(`Bait: ${BAITS[G.bait].name} — ${BAITS[G.bait].desc}`, '#ffe9b8', 2.2); }
  else if (id === 'again') { G.phase = 'idle'; G.caught = null; }
  else if (id === 'next-day') { save.day += 1; persist(); startDay(); }
  else if (id.startsWith('spot:')) {
    if (G.phase === 'idle' || G.phase === 'caught') {
      G.spot = parseInt(id.slice(5), 10); G.phase = 'idle'; G.caught = null; spawnAmbient();
      say(`📍 ${SPOTS[G.spot].name} — ${SPOTS[G.spot].desc}`, '#ffe9b8', 2.6);
    } else say('Finish this cast before moving spots.', '#ff9a8a', 1.8);
  } else if (id.startsWith('buy:')) {
    const u = UPGRADES.find((x) => x.id === id.slice(4));
    const cost = upgradeCost(u);
    if (save.coins >= cost && up(u.id) < u.max) {
      save.coins -= cost; save.upgrades[u.id] = up(u.id) + 1; persist();
      sfx.buy(); floater(640, 120, `${u.icon} ${u.name} Lv${up(u.id)}!`, '#7fd98f', 26);
    } else sfx.deny();
  }
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) e.preventDefault();
  if (e.repeat) { G.keys[key] = true; return; }
  G.keys[key] = true;
  sfx.unlock();
  if (key === 'm') { activate('mute'); return; }
  if (key === 'h') { G.help = !G.help; return; }
  if (G.help) { if (key === 'escape' || key === ' ') G.help = false; return; }
  if (key === 'p' && G.screen === 'play') { G.paused = !G.paused; say(G.paused ? '⏸ Paused' : '▶ Resumed', '#ffe9b8', 1.4); return; }
  if (G.screen === 'title' && (key === ' ' || key === 'enter')) { startDay(); return; }
  if (G.screen === 'dayend' && (key === ' ' || key === 'enter')) { activate('next-day'); return; }
  if (key === 'b') { G.screen = G.screen === 'shop' ? 'play' : 'shop'; return; }
  if (key === 'l') { G.screen = G.screen === 'log' ? 'play' : 'log'; return; }
  if (key === 'escape' && (G.screen === 'shop' || G.screen === 'log')) { G.screen = 'play'; return; }
  if (G.screen !== 'play') return;
  if (key === 'q') activate('bait');
  else if (['1', '2', '3'].includes(key)) activate(`spot:${parseInt(key, 10) - 1}`);
  else if (key === ' ') pressAction();
});
window.addEventListener('keyup', (e) => { G.keys[e.key.toLowerCase()] = false; });

// ---------------------------------------------------------- shot scenes ---
// Deterministic staged frames for screenshots (?shot=title|reel|catch|shop).
// They arrange real game state; every pixel is the game's own render.
function stageShot(name) {
  rng = seededRandom(SEED * 7919 + 13);
  save = { coins: 486, day: 4, totalCaught: 63, bestKg: 9.4,
    upgrades: { rod: 2, line: 2, lantern: 1, basket: 2, charm: 1 },
    log: { emberfin: { count: 14, best: 1.0 }, silt: { count: 11, best: 1.8 }, mooneye: { count: 9, best: 0.5 },
      reed: { count: 8, best: 2.4 }, copper: { count: 6, best: 3.1 }, velvet: { count: 4, best: 2.6 },
      lantern: { count: 5, best: 1.3 }, tiger: { count: 3, best: 4.8 }, ghost: { count: 2, best: 5.4 },
      ironjaw: { count: 1, best: 7.9 } },
    muted: true };
  G.weather = WEATHERS[3]; G.dayTime = 112; G.dayCoins = 214; G.dayCaught = 7; G.streak = 4;
  G.t = 12.4; spawnAmbient();
  if (name === 'title') {
    G.screen = 'title'; G.spot = 1; G.phase = 'idle';
  } else if (name === 'reel') {
    G.screen = 'play'; G.spot = 2; G.phase = 'reeling'; G.castDist = 0.9;
    G.bobber = { x: 1010, y: WATER_Y + 6, vx: 0, vy: 0, splash: 0 };
    const sp = SPECIES.find((s) => s.id === 'bell');
    G.fish = { sp, kg: 8.6, coins: 168, sizeFrac: 0.72, dist: 46, tension: 68, stamina: 54,
      surge: -1, surgeT: 1, slackT: 0, x: 742, y: WATER_Y - 26, jump: 0.8, phase: 2.2 };
    G.message = '👑 Something ancient is on the line!'; G.messageT = 9; G.messageColor = '#ffd76e';
    splash(742, WATER_Y + 6, 30, 1.15);
  } else if (name === 'catch') {
    G.screen = 'play'; G.spot = 1; G.phase = 'caught'; G.dayCaught = 8; G.dayCoins = 326;
    const sp = SPECIES.find((s) => s.id === 'sunset');
    G.caught = { sp, kg: 3.8, coins: 104, sizeFrac: 0.88, total: 140, streakBonus: 10,
      perfectBonus: 26, isNew: true, count: 1 };
    sparkle(640, 270, 34, '#e67fd9');
  } else if (name === 'shop') {
    G.screen = 'shop'; G.spot = 0; G.phase = 'idle';
  } else if (name === 'log') {
    G.screen = 'log'; G.spot = 2; G.phase = 'idle';
  }
  // Pre-warm particles/ripples so the frame is alive, not empty.
  for (let i = 0; i < 40; i++) update(1 / 30);
  G.t = 12.4;
  if (name === 'reel') { G.fish.y = WATER_Y - 26; G.fish.jump = 0.8; }
}

// ----------------------------------------------------------------- loop ---
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function render() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2, oy = (canvas.height - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#060d18'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  if (G.shake > 0) ctx.translate(rand(-4, 4) * G.shake * 3, rand(-3, 3) * G.shake * 3);
  G.buttons = [];
  drawScene();
  drawLineAndFish();
  drawParticles();
  if (G.screen === 'play') { drawHUD(); drawPhaseUI(); }
  else if (G.screen === 'title') drawTitle();
  else if (G.screen === 'shop') { drawHUD(); drawShop(); }
  else if (G.screen === 'log') { drawHUD(); drawLog(); }
  else if (G.screen === 'dayend') { drawHUD(); drawDayEnd(); }
  if (G.help) drawHelp();
  if (G.paused && G.screen === 'play') {
    ctx.fillStyle = 'rgba(5,12,24,0.55)'; ctx.fillRect(0, 0, W, H);
    text('⏸ PAUSED — press P to resume', 640, 340, 40, '#ffe9b8', 'center', 900);
  }
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,240,190,${G.flash * 0.5})`; ctx.fillRect(0, 0, W, H);
  }
}

if (SHOT) stageShot(SHOT);
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!G.paused) update(SHOT ? dt * 0.25 : dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
