/* =====================================================================
   STUDY VALLEY – student site
   Talks only to the Google Apps Script web app (the homework engine).
   ===================================================================== */
{
/* ---------- settings ---------- */
// Paste the web app address here after deploying Code.gs (it ends in /exec).
const API_URL_DEFAULT = 'https://script.google.com/macros/s/AKfycby7l0aSDFvsUq7_MB4KTeQJINmgfD21lKqK98eQPF5OaiYZqEbKW_o6rL41VvTQXSaZzA/exec';
const qs = new URLSearchParams(location.search);
const API_URL = qs.get('api') || API_URL_DEFAULT;

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fracHTML = s => esc(s).replace(/\[\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*\]/g, '<span class="fr"><i>$1</i><i>$2</i></span>');
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };
const coarse = matchMedia('(pointer:coarse)').matches;

/* ---------- talking to the engine ---------- */
let CODE = null, ME = null, SET = null;
async function api(action, extra) {
  if (/PASTE_YOUR/.test(API_URL)) throw new Error('Study Valley is not connected yet. Ask your teacher.');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(API_URL, { method: 'POST', body: JSON.stringify(Object.assign({ action, code: CODE }, extra || {})), signal: ctl.signal, redirect: 'follow' });
    const j = await r.json();
    if (j.error) throw Object.assign(new Error(j.error), { server: true });
    return j;
  } catch (e) {
    if (e.server) throw e;
    throw new Error("Couldn't reach the valley. Check your internet and try again.");
  } finally { clearTimeout(t); }
}
function toast(t, ms) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, ms || 3500); }

/* =====================================================================
   THE VALLEY (scene)
   ===================================================================== */
const scene = $('scene'), ctx = scene.getContext('2d'); ctx.imageSmoothingEnabled = false;
const STATION_KEY = { 'Crop Fields': 'crops', 'Herb Garden': 'herbs', 'Fishing Jetty': 'river', 'Monster Grove': 'grove', 'The Mine': 'mine', 'Mine': 'mine', 'Smithy': 'forge' };
const STN = {
  forge: { x: ST.forge - 4, tool: 'hammer', a: [-40, 25], mark: [ST.forge + 55, 134] },
  crops: { x: ST.crops - 20, tool: 'sickle', a: [5, 55], mark: [ST.crops + 60, 128] },
  herbs: { x: ST.herbs - 58, tool: 'basket', a: [0, 0], mark: [ST.herbs + 12, 130] },
  river: { x: ST.river - 58, tool: 'rod', a: [38, 52], mark: [ST.river + 52, 150] },
  grove: { x: ST.grove + 4, tool: 'jar', a: [0, 0], mark: [ST.grove + 38, 150] },
  mine: { x: ST.mine - 72, tool: 'pick', a: [-25, 62], mark: [ST.mine - 6, 134] }
};
const heroS = { x: STN.forge.x, target: STN.forge.x, mode: 'idle', station: 'forge', t: 0, face: 1, onArrive: null };
let camX = 0, T = 0, last = performance.now(), smithy = 'quiet', parts = [];
const heroCache = {};
function heroSprite(tool, ang) { const k = (tool || '-') + ':' + Math.round(ang / 3) * 3; return heroCache[k] || (heroCache[k] = hero(tool, Math.round(ang / 3) * 3)); }

function walkTo(station, then) {
  const s = STN[station] || STN.forge; heroS.station = station; heroS.target = s.x; heroS.onArrive = then || null;
  heroS.mode = Math.abs(heroS.x - s.x) < 2 ? 'idle' : 'walk'; heroS.face = s.x < heroS.x ? -1 : 1;
  hideMarker(); if (heroS.mode === 'idle' && then) setTimeout(then, 50);
}
function chore(ms) { heroS.mode = 'chore'; heroS.t = 0; return new Promise(r => setTimeout(() => { heroS.mode = 'idle'; r(); }, ms || 1400)); }

function update(dt) {
  T += dt; heroS.t += dt;
  if (heroS.mode === 'walk') {
    const d = heroS.target - heroS.x, step = 260 * dt;
    if (Math.abs(d) <= step) { heroS.x = heroS.target; heroS.mode = 'idle'; heroS.face = 1; const f = heroS.onArrive; heroS.onArrive = null; if (f) f(); }
    else heroS.x += Math.sign(d) * step;
  }
  const want = Math.max(0, Math.min(LW - W, heroS.x + 30 - W / 2));
  camX += (want - camX) * Math.min(1, dt * 4);
  if (smithy !== 'quiet' && Math.random() < dt * 4) parts.push({ x: ST.forge - 22 + Math.random() * 4, y: 50, vx: 4 + Math.random() * 6, vy: -10 - Math.random() * 8, r: 3, life: 3, max: 3, smoke: true });
  if (smithy === 'glow' && Math.random() < dt * 10) parts.push({ x: ST.forge - 28 + (Math.random() - .5) * 14, y: 142, vx: (Math.random() - .5) * 10, vy: -20 - Math.random() * 20, r: 1, life: .8, max: .8, col: Math.random() < .5 ? '#fff080' : '#ffa030' });
  parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.smoke) p.r += dt * 2.2; });
  parts = parts.filter(p => p.life > 0);
}
function render() {
  const cx = Math.round(camX);
  ctx.clearRect(0, 0, W, H); ctx.drawImage(WORLD, -cx, 0);
  if (smithy === 'glow') { const a = .25 + .15 * Math.sin(T * 6); ctx.fillStyle = `rgba(255,170,60,${a})`; ctx.beginPath(); ctx.ellipse(ST.forge - 28 - cx, 146, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); }
  parts.forEach(p => {
    if (p.smoke) { ctx.fillStyle = `rgba(225,220,232,${Math.min(.8, p.life / p.max)})`; ctx.beginPath(); ctx.arc(p.x - cx, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x - cx), Math.round(p.y), 1, 1); }
  });
  // hero
  const s = STN[heroS.station] || STN.forge;
  let tool = null, ang = 0;
  if (heroS.mode === 'chore') { tool = s.tool; const k = (Math.sin(heroS.t * 9) + 1) / 2; ang = s.a[0] + (s.a[1] - s.a[0]) * k; }
  else if (heroS.mode === 'idle' && Math.abs(heroS.x - s.x) < 2) { tool = s.tool; ang = s.a[1]; }
  const spr = heroSprite(tool, ang);
  const bob = heroS.mode === 'walk' ? (Math.floor(T * 8) % 2 ? -1 : 0) : (Math.floor(T * 2) % 2 ? -1 : 0);
  const hx = Math.round(heroS.x - cx - HOX), hy = GY + 1 - (56 + HOY) + bob;
  ctx.fillStyle = 'rgba(30,10,4,.35)';
  for (let dy = -2; dy <= 2; dy++) { const half = Math.round(13 * Math.sqrt(1 - (dy / 2.6) ** 2)); ctx.fillRect(hx + HOX + 23 - half, GY + 1 + dy, half * 2, 1); }
  if (heroS.face < 0) { ctx.save(); ctx.translate(hx + HOX + 24, 0); ctx.scale(-1, 1); ctx.drawImage(spr, -HOX - 24, hy); ctx.restore(); }
  else ctx.drawImage(spr, hx, hy);
  if (tool === 'rod') { // fishing line to the bobber
    const a = ang * Math.PI / 180, tx = hx + HOX + 32.5 + Math.sin(a) * 50.6, ty = hy + HOY + 38.6 - Math.cos(a) * 50.6;
    const bx = STN.river.mark[0] - cx, by = GY + 3 + (heroS.mode === 'chore' ? Math.round(Math.sin(T * 10)) : 0);
    ctx.fillStyle = '#f4f0e0'; for (let i = 0; i <= 50; i++) { const t = i / 50; ctx.fillRect(Math.round(tx + (bx - tx) * t), Math.round(ty + (by - ty) * t + Math.sin(t * Math.PI) * 10), 1, 1); }
    ctx.fillStyle = '#1a0a06'; ctx.fillRect(bx - 2, by - 3, 5, 5); ctx.fillStyle = '#e83a4a'; ctx.fillRect(bx - 1, by - 2, 3, 2); ctx.fillStyle = '#fff'; ctx.fillRect(bx - 1, by, 3, 1);
  }
  placeMarker();
}
function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

/* screen position of a point in the world */
function toScreen(wx, wy) { const r = scene.getBoundingClientRect(); return { x: r.left + (wx - camX) / W * r.width, y: r.top + wy / H * r.height }; }
function fxAt(wx, wy) { const r = scene.getBoundingClientRect(); return { left: ((wx - camX) / W * 100) + '%', top: (wy / H * 100) + '%' }; }
function float(text, cls, wx, wy, delay) {
  setTimeout(() => { const d = document.createElement('div'); d.className = 'float ' + (cls || ''); d.textContent = text; Object.assign(d.style, fxAt(wx, wy)); $('fx').appendChild(d); setTimeout(() => d.remove(), 1700); }, delay || 0);
}
function gotBadge(ing, diff, wx, wy) {
  const d = document.createElement('div'); d.className = 'got ui'; const c = ingIcon(ing, diff); d.appendChild(c);
  const sp = document.createElement('span'); sp.textContent = '+1 ' + ing.name.toUpperCase(); d.appendChild(sp);
  Object.assign(d.style, fxAt(wx, wy)); $('fx').appendChild(d); setTimeout(() => d.remove(), 2300);
}

/* ---------- marker ---------- */
let markerOn = false, FORGING = false;
function showMarker() { if (!SET || !SET.next || SET.finished || FORGING) return; markerOn = true; $('markerSub').textContent = SET.next.ingredient.name + ' · tap to ' + (SET.next.ingredient.chore || 'collect').toLowerCase(); $('marker').hidden = false; }
function hideMarker() { markerOn = false; $('marker').hidden = true; }
function placeMarker() { if (!markerOn) return; const s = STN[heroS.station]; if (!s) return; const p = toScreen(s.mark[0], s.mark[1] - 6); const m = $('marker'); m.style.left = p.x + 'px'; m.style.top = p.y + 'px'; }
(() => { const c = $('arrow').getContext('2d'), A = ['  #####  ', '  #####  ', '  #####  ', '  #####  ', '#########', ' ####### ', '  #####  ', '   ###   ', '    #    '];
  const on = (x, y) => y >= 0 && y < A.length && x >= 0 && x < 9 && A[y][x] === '#';
  for (let y = -1; y <= A.length; y++) for (let x = -1; x <= 9; x++) { if (on(x, y)) { c.fillStyle = (x === 2 && y < 4) || (x === 0 && y === 4) ? '#c8ecff' : (y >= 6 ? '#2a86d8' : '#5ab8f0'); c.fillRect(x + 1, y + 1, 1, 1); } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { c.fillStyle = '#1e4a7a'; c.fillRect(x + 1, y + 1, 1, 1); } } })();

/* ---------- ingredient pictures ---------- */
const ICONS = {};
function ingIcon(ing, diff) {
  const st = STATION_KEY[ing.station] || 'mine', lv = diff === 'Hard' ? 2 : diff === 'Medium' ? 1 : 0, key = st + lv;
  if (!ICONS[key]) {
    const B = Buf(24, 24);
    if (st === 'mine') { E(B, 12, 14, 9, 7, RP.stone); E(B, 8, 11, 4, 3, RP.stone, { bias: 1 }); const f = [RP.carrot, mk('#d8e0f0'), mk('#7af0ff')][lv]; [[9, 14, 2], [15, 12, 2.2], [14, 17, 1.6]].forEach(([x, y, r]) => E(B, x, y, r, r * .8, f, { edge: false })); }
    if (st === 'crops') { if (lv === 0) { [[8, 6], [12, 5], [16, 6]].forEach(([x, y]) => { LN(B, x, 20, x, y, RP.wheat[1]); E(B, x, y, 2, 4, RP.wheat); }); R(B, 7, 15, 11, 3, RP.leaf, { edge: false }); }
      else if (lv === 1) { E(B, 12, 14, 9, 7, mk('#f08a20'), { bands: 3 }); R(B, 11, 4, 3, 5, RP.leaf); }
      else { PG(B, [[12, 2], [15, 9], [22, 10], [16, 14], [18, 21], [12, 17], [6, 21], [8, 14], [2, 10], [9, 9]], RP.gold); } }
    if (st === 'herbs') { LN(B, 12, 22, 12, 8, RP.leaf[1]); const p = [RP.leaf, RP.moon, RP.gold][lv]; [[7, 9], [17, 9], [12, 5], [9, 14], [15, 14]].forEach(([x, y]) => E(B, x, y, 3.2, 2.6, p)); E(B, 12, 10, 2, 2, RP.wheat, { edge: false }); }
    if (st === 'river') { const f = [mk('#8aa0b8'), mk('#d08a8a'), RP.gold][lv]; E(B, 11, 12, 8, 4.5, f); PG(B, [[18, 12], [23, 7], [23, 17]], f); P(B, 6, 11, '#1a1018'); }
    if (st === 'grove') { if (lv === 0) { [[8, 16], [14, 17], [11, 12]].forEach(([x, y]) => E(B, x, y, 3.5, 2.6, RP.soil)); }
      else if (lv === 1) { [[7, 10], [13, 14], [18, 9]].forEach(([x, y]) => E(B, x, y, 3, 4, mk('#e8d8b8'))); }
      else { PG(B, [[12, 3], [20, 9], [17, 20], [7, 20], [4, 9]], RP.drag); LN(B, 12, 6, 12, 18, RP.drag[1]); } }
    const cv = finish(B), c = cv.getContext('2d');
    if (lv === 2) { c.fillStyle = '#ffffff'; [[3, 3], [20, 4], [19, 19]].forEach(([x, y]) => { c.fillRect(x, y, 1, 1); c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }); }
    ICONS[key] = cv;
  }
  const out = document.createElement('canvas'); out.width = 24; out.height = 24; out.getContext('2d').drawImage(ICONS[key], 0, 0); return out;
}

/* =====================================================================
   HUD
   ===================================================================== */
function drawHearts(canvas, half) { const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); heartsBar(c, 2, 2, half); }
function hud() {
  $('hud').hidden = false;
  const half = SET ? SET.halfHearts : 10;
  drawHearts($('hp'), half);
  $('gold').textContent = ((ME.totals.gold || 0) + (SET ? SET.gold : 0)).toLocaleString();
  $('satchelN').textContent = SET ? SET.satchel : 0;
  $('satchel').title = 'Ingredients collected';
  $('potionTxt').textContent = 'Potion · ' + ME.potionPrice + 'g';
  $('potionBtn').disabled = !SET || SET.potionUsed || SET.finished || half >= (SET.maxHalfHearts || 10);
  $('potionBtn').title = SET && SET.potionUsed ? 'You have used this recipe\'s potion' : 'Refill your hearts';
  smithy = SET ? SET.smithy : 'quiet';
  const g = $('guide'); g.hidden = false; g.textContent = SET ? (SET.guide || '') : (ME.message || 'No homework right now. Enjoy the valley!');
}
function hint(t) { const h = $('hint'); h.hidden = true; void h.offsetWidth; h.textContent = t; h.hidden = false; }

/* =====================================================================
   LOGIN AND FLOW
   ===================================================================== */
async function enter(code) {
  CODE = String(code || '').trim().toUpperCase(); if (!CODE) return;
  const btn = $('enterBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Opening the gate…'; $('loginMsg').textContent = '';
  try {
    const r = await api('login');
    ME = r; SET = r.set; store.set('sv.code', CODE);
    $('login').hidden = true; hud();
    showWelcome(r);
    proceed();
  } catch (e) { $('loginMsg').textContent = e.message; store.set('sv.code', null); }
  btn.disabled = false; btn.textContent = 'Enter the valley';
}
$('enterBtn').onclick = () => enter($('codeIn').value);
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') enter($('codeIn').value); });

/* ---------- welcome label ---------- */
const placeName = st => { st = String(st || 'the valley'); return /^the /i.test(st) ? 'the ' + st.slice(4) : 'the ' + st; };
function showWelcome(r) {
  const first = String(r.name || '').split(' ')[0];
  let isFirst = r.firstVisit;
  if (isFirst === undefined) { isFirst = !store.get('sv.seen.' + CODE); }   // older engine: remember on this device instead
  store.set('sv.seen.' + CODE, '1');
  const s = r.set, st = s && s.next && s.next.ingredient ? placeName(s.next.ingredient.station) : '';
  const d = r.day || {}, left = d.left || 0;
  // how many weapons today, when there's more than one
  const count = left >= 2 ? (d.done ? 'You have ' + left + ' more weapons to forge today. ' : 'You have ' + left + ' weapons to forge today! ')
    : (left === 1 && d.total >= 2 ? '1 more weapon to forge today. ' : '');
  let sub = d.done && d.done === d.total ? "Today's weapons are all forged!" : d.nextDayName ? 'Your next weapon unlocks on ' + d.nextDayName + '.' : 'No homework waiting right now.';
  if (s && s.finished) sub = count + 'Your weapon is ready at the Smithy.';
  else if (s && s.retryWaiting && st) sub = count + 'You have a retry waiting at ' + st + '.';
  else if (s && st && s.satchel > 0) sub = count + (count ? 'Pick up where you left off at ' : 'Your homework is waiting at ') + st + '.';
  else if (s && st) sub = count ? count + 'Head to ' + st + ' to start.' : 'New homework! Head to ' + st + ' to start.';
  $('welcomeT').textContent = (isFirst ? 'Welcome, ' : 'Welcome back, ') + first + '!';
  $('welcomeS').textContent = sub;
  const w = $('welcome'); w.classList.remove('out'); w.hidden = false;
  const bye = () => { document.removeEventListener('pointerdown', bye, true); document.removeEventListener('keydown', bye, true); w.classList.add('out'); setTimeout(() => { w.hidden = true; }, 420); };
  setTimeout(() => { document.addEventListener('pointerdown', bye, true); document.addEventListener('keydown', bye, true); }, 300);
}

/** Move on to whatever comes next: the next ingredient, or the forge. */
function proceed() {
  if (!SET) { walkTo('forge'); return; }
  if (SET.finished) return;
  const ing = SET.next && SET.next.ingredient; if (!ing) return;
  const st = STATION_KEY[ing.station] || 'mine';
  walkTo(st, () => { showMarker(); if (SET.retryWaiting) toast('You have a retry waiting here.'); });
}
$('marker').onclick = openQuestion;

/* =====================================================================
   THE QUESTION POP-UP
   ===================================================================== */
let Q = null, WL = [], CHOICE = null, KB = 'maths', ACTIVE = null, TAB = 'work', busy = false;
async function openQuestion() {
  if (busy) return; busy = true; hideMarker();
  try {
    const r = await api('question'); Q = r.question;
    WL = [{ label: '', expr: '' }]; CHOICE = null; TAB = 'work'; MB.reset();
    buildPop(); $('pop').hidden = false;
    if (r.retrying) showRetry(['You have one retry for this question.'], true);
  } catch (e) { toast(e.message); showMarker(); }
  busy = false;
}
function closePop() { $('pop').hidden = true; ACTIVE = null; }
$('popClose').onclick = $('backBtn').onclick = () => { closePop(); showMarker(); };

function buildPop() {
  const ic = ingIcon(Q.ingredient, Q.difficulty); const pc = $('popIcon').getContext('2d'); pc.clearRect(0, 0, 24, 24); pc.drawImage(ic, 0, 0);
  $('popName').textContent = Q.ingredient.name; const ch = $('popDiff'); ch.textContent = Q.difficulty.toUpperCase(); ch.className = 'chip ' + Q.difficulty;
  drawHearts($('popHp'), SET.halfHearts);
  $('qText').innerHTML = fracHTML(Q.text);
  if (Q.image) { $('qImg').src = Q.image; $('qImg').hidden = false; } else $('qImg').hidden = true;
  $('retryBanner').hidden = true;
  const body = $('popBody'); body.innerHTML = '';
  const rew = ME.rewards && ME.rewards[Q.difficulty];
  const rewardTxt = (rew ? `Collect for <b>+${rew.gold} gold</b> and <b>+${rew.xp} XP</b>.<br>` : '') + 'If it\'s wrong, you get one retry.';
  if (Q.type === 'Multiple choice') {
    const box = document.createElement('div'); box.className = 'choices';
    Q.choices.forEach(c => { const b = document.createElement('button'); b.className = 'choice'; b.innerHTML = fracHTML(c); b.onclick = () => { CHOICE = c; box.querySelectorAll('.choice').forEach(x => x.classList.toggle('on', x === b)); }; box.appendChild(b); });
    body.appendChild(box); const rw = document.createElement('div'); rw.className = 'reward'; rw.innerHTML = rewardTxt; body.appendChild(rw);
    $('kb').hidden = true; $('kbTog').hidden = true; return;
  }
  KB = Q.keyboard === 'letters' ? 'letters' : 'maths';
  if (Q.type === 'Working') {
    if (Q.model) { const tabs = document.createElement('div'); tabs.className = 'tabs'; tabs.innerHTML = '<button data-t="work" class="on">✎ Working</button><button data-t="model">▭ Model</button>'; body.appendChild(tabs);
      tabs.querySelectorAll('button').forEach(b => b.onclick = () => { TAB = b.dataset.t; tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('wkWork').hidden = TAB !== 'work'; $('wkModel').hidden = TAB !== 'model'; if (TAB === 'model') MB.draw(); }); }
    const wk = document.createElement('div'); wk.className = 'wk';
    wk.innerHTML = `<div class="panel" id="wkWork"><div class="lab">YOUR WORKING · label each line</div><div class="lines" id="lines"></div><button class="add" id="addLine">+ Add a line</button></div>
      <div class="panel" id="wkModel" hidden></div>
      <div class="panel"><div class="lab">FINAL ANSWER</div><input class="fld ansBox" id="ans" autocomplete="off" placeholder="e.g. 18 muffins"><div class="reward">${rewardTxt}</div></div>`;
    body.appendChild(wk);
    if (Q.model) MB.mount($('wkModel'));
    $('addLine').onclick = () => { WL.push({ label: '', expr: '' }); drawLines(WL.length - 1); };
    drawLines(0);
  } else {
    const wk = document.createElement('div'); wk.className = 'panel';
    wk.innerHTML = `<div class="lab">YOUR ANSWER</div><input class="fld ansBox" id="ans" autocomplete="off" placeholder="${Q.type === 'Typed answer' ? 'Type your answer' : 'e.g. $13.50'}"><div class="reward">${rewardTxt}</div>`;
    body.appendChild(wk); focusField($('ans'));
  }
  prepFields(); drawKB();
}
function drawLines(focusIdx) {
  const box = $('lines'); box.innerHTML = '';
  WL.forEach((l, i) => {
    const d = document.createElement('div'); d.className = 'ln';
    d.innerHTML = `<b>${i + 1}</b><input class="fld lbl" placeholder="Label, e.g. Muffins left" autocomplete="off"><span class="eq">=</span><input class="fld ex" placeholder="48 − 18 = 30" autocomplete="off"><button class="rm" aria-label="Remove line">✕</button><div class="prev"></div>`;
    const lb = d.querySelector('.lbl'), ex = d.querySelector('.ex'), pv = d.querySelector('.prev');
    lb.value = l.label; ex.value = l.expr; lb.dataset.line = ex.dataset.line = i; lb.dataset.part = 'label'; ex.dataset.part = 'expr';
    const sync = () => { WL[i].label = lb.value; WL[i].expr = ex.value; pv.innerHTML = /\[/.test(ex.value + lb.value) ? (lb.value ? fracHTML(lb.value) + ' = ' : '') + fracHTML(ex.value) : ''; };
    lb.oninput = ex.oninput = sync; sync();
    d.querySelector('.rm').onclick = () => { if (WL.length > 1) { WL.splice(i, 1); drawLines(Math.max(0, i - 1)); } else { WL[0] = { label: '', expr: '' }; drawLines(0); } };
    box.appendChild(d);
  });
  prepFields();
  const target = box.querySelectorAll('.ln')[focusIdx]; if (target) focusField(target.querySelector('.lbl'));
}
function prepFields() { document.querySelectorAll('#pop .fld').forEach(f => { if (coarse) f.setAttribute('inputmode', 'none'); }); }
function focusField(f) { if (!f) return; ACTIVE = f; f.focus({ preventScroll: true }); f.scrollIntoView({ block: 'nearest' }); }
document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('fld')) ACTIVE = e.target; });

/* ---------- keyboards ---------- */
const KEYS_MATHS = [
  ['7', '8', '9', '|', '+', '−', '×', '÷', '|', '$', 'cm', 'm', 'km'],
  ['4', '5', '6', '|', '=', '(', ')', '%', '|', 'g', 'kg', 'ml', 'ℓ'],
  ['1', '2', '3', '|', 'FR', 'MX', ':', '°', '|', 'h', 'min', 'cm²', 'cm³'],
  ['0', '.', 'BK', '|', 'LEFT', 'RIGHT', 'ABC', '|', 'SPACE', 'UP', 'NEW']
];
const KEYS_LET = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
let SHIFT = false;
// Keyboard starts open on touch screens and on tall computer screens; the choice is remembered.
let KB_OPEN = store.get('sv.kb') != null ? store.get('sv.kb') === '1' : (coarse || innerHeight >= 900);
function setKB(open) { KB_OPEN = open; store.set('sv.kb', open ? '1' : '0'); $('kb').hidden = !open; $('kbTog').textContent = open ? '⌨ Hide keyboard' : '⌨ Show keyboard'; }
$('kbTog').onclick = () => setKB(!KB_OPEN);
function keyLabel(k) { return { FR: '<span class="fr"><i>▢</i><i>▢</i></span>', MX: '▢<span class="fr"><i>▢</i><i>▢</i></span>', BK: '⌫', LEFT: '←', RIGHT: '→', ABC: 'ABC', SPACE: 'space', UP: '↑ line', NEW: 'New line ↵', SHIFT: '⇧', NUM: '123 + −' }[k] || esc(k); }
function keyClass(k) { if (/^[0-9.]$/.test(k)) return ''; if (['BK', 'LEFT', 'RIGHT', 'UP', 'NEW', 'SHIFT'].includes(k)) return 'act'; if (k === 'ABC' || k === 'NUM') return 'tog'; if (['+', '−', '×', '÷', '=', '(', ')', '%', 'FR', 'MX', ':', '°'].includes(k)) return 'op'; return 'unit'; }
function drawKB() {
  const kb = $('kb'); kb.innerHTML = ''; setKB(KB_OPEN); $('kbTog').hidden = false;
  const row = (keys, cols) => { const r = document.createElement('div'); r.className = 'kr'; r.style.gridTemplateColumns = cols;
    keys.forEach(k => { if (k === '|') { r.appendChild(document.createElement('i')); return; } const b = document.createElement('button'); b.className = 'key ' + keyClass(k); b.innerHTML = keyLabel(k);
      b.addEventListener('pointerdown', e => { e.preventDefault(); press(k); }); r.appendChild(b); }); kb.appendChild(r); };
  if (KB === 'maths') {
    KEYS_MATHS.forEach((r, i) => row(r, i < 3 ? 'repeat(3,1fr) 10px repeat(4,1fr) 10px repeat(4,1fr)' : 'repeat(3,1fr) 10px 1fr 1fr 2fr 10px 1fr 1fr 2fr'));
  } else {
    row([...KEYS_LET[0]].map(c => SHIFT ? c.toUpperCase() : c), 'repeat(10,1fr)');
    row([...KEYS_LET[1]].map(c => SHIFT ? c.toUpperCase() : c), 'repeat(9,1fr)');
    row(['SHIFT', ...[...KEYS_LET[2]].map(c => SHIFT ? c.toUpperCase() : c), ',', '.', 'BK'], '1.5fr repeat(9,1fr) 1.5fr');
    row(Q && Q.keyboard === 'letters' && Q.type !== 'Number' ? ["'", '?', 'SPACE', '!', '-', 'NEW'] : ['NUM', "'", 'SPACE', '-', 'NEW'], Q && Q.keyboard === 'letters' ? '1fr 1fr 5fr 1fr 1fr 2fr' : '2fr 1fr 5fr 1fr 2fr');
  }
}
function insert(text, caretBack) {
  const f = ACTIVE; if (!f || !document.body.contains(f)) return;
  const s = f.selectionStart ?? f.value.length, e = f.selectionEnd ?? f.value.length;
  f.setRangeText(text, s, e, 'end'); if (caretBack) { const p = f.selectionStart - caretBack; f.setSelectionRange(p, p); }
  f.dispatchEvent(new Event('input', { bubbles: true })); f.focus();
}
function press(k) {
  const f = ACTIVE;
  if (k === 'ABC') { KB = 'letters'; drawKB(); return; } if (k === 'NUM') { KB = 'maths'; drawKB(); return; }
  if (k === 'SHIFT') { SHIFT = !SHIFT; drawKB(); return; }
  if (!f) { const first = document.querySelector('#pop .fld'); if (first) focusField(first); else return; }
  const g = ACTIVE;
  if (k === 'BK') { const s = g.selectionStart, e = g.selectionEnd; if (s === e && s > 0) g.setRangeText('', s - 1, s, 'end'); else g.setRangeText('', s, e, 'end'); g.dispatchEvent(new Event('input', { bubbles: true })); g.focus(); return; }
  if (k === 'LEFT' || k === 'RIGHT') { const p = Math.max(0, Math.min(g.value.length, g.selectionStart + (k === 'LEFT' ? -1 : 1))); g.setSelectionRange(p, p); g.focus(); return; }
  if (k === 'NEW') { if (g.dataset.line != null) { const i = +g.dataset.line; if (g.dataset.part === 'label') { focusField(document.querySelectorAll('#lines .ex')[i]); return; } WL.splice(i + 1, 0, { label: '', expr: '' }); drawLines(i + 1); } return; }
  if (k === 'UP') { if (g.dataset.line != null && +g.dataset.line > 0) focusField(document.querySelectorAll('#lines .' + (g.dataset.part === 'label' ? 'lbl' : 'ex'))[+g.dataset.line - 1]); return; }
  if (k === 'FR' || k === 'MX') { insert('[/]', 2); return; }
  if (k === 'SPACE') { insert(' '); return; }
  if (['cm', 'm', 'km', 'g', 'kg', 'ml', 'ℓ', 'h', 'min', 'cm²', 'cm³'].includes(k)) { insert((g.value && !/\s$/.test(g.value.slice(0, g.selectionStart)) ? ' ' : '') + k); return; }
  insert(k);
  if (SHIFT && KB === 'letters') { SHIFT = false; drawKB(); }
}

/* ---------- bar-model builder ---------- */
const MB = (() => {
  const CW = 30, X0 = 120, Y0 = 46, ROW = 92, BH = 36;
  let S, host, mode = 'select', sel = null, braceStart = null, undo = [];
  const snap = () => { undo.push(JSON.stringify(S)); if (undo.length > 40) undo.shift(); };
  function reset() { S = { bars: [], braces: [], diffs: [], labels: [] }; sel = null; braceStart = null; undo = []; mode = 'select'; }
  function mount(h) {
    host = h;
    h.innerHTML = `<div class="mb"><div class="tools">
      <button class="tool" data-a="bar">＋ Bar</button><button class="tool on" data-m="select">Select</button><button class="tool" data-m="shade">▨ Shade</button><button class="tool" data-m="brace">⏜ Brace</button>
      <button class="tool" data-a="diff">↔ Difference</button><button class="tool" data-a="label">T Label</button><button class="tool" data-a="undo">↶ Undo</button><button class="tool" data-a="clear">Clear</button></div>
      <div class="board"><svg id="mbSvg"></svg></div><div class="mside" id="mbSide"></div><div class="tip" id="mbSum"></div></div>`;
    h.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; braceStart = null; h.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); side(); draw(); });
    h.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a));
    side(); draw();
  }
  function act(a) {
    if (a === 'bar') { snap(); S.bars.push({ name: '', len: 8, units: 1, shaded: [] }); sel = { t: 'bar', i: S.bars.length - 1 }; }
    if (a === 'diff') { if (S.bars.length < 2) { toast('Add two bars first.'); return; } snap(); const i = sel && sel.t === 'bar' ? sel.i : S.bars.length - 2; const j = i + 1 < S.bars.length ? i + 1 : i - 1; S.diffs.push({ a: Math.min(i, j), b: Math.max(i, j), label: '' }); sel = { t: 'diff', i: S.diffs.length - 1 }; }
    if (a === 'label') { snap(); S.labels.push(''); sel = { t: 'label', i: S.labels.length - 1 }; }
    if (a === 'undo') { if (undo.length) { S = JSON.parse(undo.pop()); sel = null; } }
    if (a === 'clear') { if (!S.bars.length && !S.labels.length) return; snap(); S = { bars: [], braces: [], diffs: [], labels: [] }; sel = null; }
    side(); draw();
  }
  const uw = b => b.len * CW / b.units;
  function bracePath(x1, x2, y, up) { const m = (x1 + x2) / 2, d = up ? -1 : 1, h = 9; return `M${x1} ${y} q0 ${d * h} ${h} ${d * h} L${m - h} ${y + d * h} q${h} 0 ${h} ${d * h} q0 ${-d * h} ${h} ${-d * h} L${x2 - h} ${y + d * h} q${h} 0 ${h} ${-d * h}`; }
  function draw() {
    if (!host) return; const svg = host.querySelector('#mbSvg'); if (!svg) return;
    const maxLen = Math.max(8, ...S.bars.map(b => b.len)); const Wd = X0 + maxLen * CW + 140, Hd = Y0 + Math.max(1, S.bars.length) * ROW + 30;
    svg.setAttribute('width', Wd); svg.setAttribute('height', Hd); svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`);
    let g = '';
    for (let x = X0; x <= X0 + maxLen * CW; x += CW) for (let y = 16; y < Hd; y += CW) g += `<circle cx="${x}" cy="${y}" r="1.4" fill="#d6e8f8"/>`;
    if (!S.bars.length) g += `<text x="${Wd / 2}" y="${Y0 + 30}" text-anchor="middle" font-size="16" font-weight="700" fill="#4f6d90">Tap "＋ Bar" to start your model</text>`;
    S.bars.forEach((b, i) => {
      const y = Y0 + i * ROW, isSel = sel && sel.t === 'bar' && sel.i === i;
      g += `<text x="${X0 - 12}" y="${y + BH / 2 + 6}" text-anchor="end" font-size="17" font-weight="800" fill="#123a66">${esc(b.name || 'Name?')}</text>`;
      for (let u = 0; u < b.units; u++) { const x = X0 + u * uw(b), sh = b.shaded.includes(u), st = braceStart && braceStart.bar === i && braceStart.u === u;
        g += `<rect data-bar="${i}" data-u="${u}" x="${x}" y="${y}" width="${uw(b)}" height="${BH}" fill="${sh ? '#9fd2ff' : st ? '#fff4c0' : '#fff'}" stroke="#123a66" stroke-width="3"/>`; }
      if (isSel) g += `<rect x="${X0 - 4}" y="${y - 4}" width="${b.len * CW + 8}" height="${BH + 8}" fill="none" stroke="#3a9ae8" stroke-width="2" stroke-dasharray="6 4" rx="6" pointer-events="none"/>`;
    });
    S.braces.forEach((br, k) => { const b = S.bars[br.bar]; if (!b) return; const y0 = Y0 + br.bar * ROW, up = br.side !== 'bottom', y = up ? y0 - 4 : y0 + BH + 4;
      const x1 = X0 + br.from * uw(b), x2 = X0 + (br.to + 1) * uw(b), isSel = sel && sel.t === 'brace' && sel.i === k;
      g += `<path data-brace="${k}" d="${bracePath(x1, x2, y, up)}" fill="none" stroke="${isSel ? '#3a9ae8' : '#123a66'}" stroke-width="3"/>`;
      g += `<text data-brace="${k}" x="${(x1 + x2) / 2}" y="${up ? y - 22 : y + 34}" text-anchor="middle" font-size="17" font-weight="800" fill="${isSel ? '#2a6ab0' : '#123a66'}">${esc(br.label || '?')}</text>`; });
    S.diffs.forEach((df, k) => { const A = S.bars[df.a], Bb = S.bars[df.b]; if (!A || !Bb) return; const short = A.len <= Bb.len ? df.a : df.b, long = short === df.a ? df.b : df.a;
      const y0 = Y0 + short * ROW, x1 = X0 + S.bars[short].len * CW, x2 = X0 + S.bars[long].len * CW, isSel = sel && sel.t === 'diff' && sel.i === k;
      if (x2 - x1 < 4) return;
      g += `<rect x="${x1}" y="${y0}" width="${x2 - x1}" height="${BH}" fill="none" stroke="#7a8cae" stroke-width="2" stroke-dasharray="5 4"/>`;
      g += `<path data-diff="${k}" d="${bracePath(x1, x2, y0 + BH + 4, false)}" fill="none" stroke="${isSel ? '#3a9ae8' : '#d0405a'}" stroke-width="3"/>`;
      g += `<text data-diff="${k}" x="${(x1 + x2) / 2}" y="${y0 + BH + 38}" text-anchor="middle" font-size="17" font-weight="800" fill="#d0405a">${esc(df.label || '?')}</text>`; });
    svg.innerHTML = g;
    svg.querySelectorAll('rect[data-bar]').forEach(r => r.onclick = () => tapUnit(+r.dataset.bar, +r.dataset.u));
    svg.querySelectorAll('[data-brace]').forEach(r => r.onclick = () => { sel = { t: 'brace', i: +r.dataset.brace }; side(); draw(); });
    svg.querySelectorAll('[data-diff]').forEach(r => r.onclick = () => { sel = { t: 'diff', i: +r.dataset.diff }; side(); draw(); });
    summary();
  }
  function tapUnit(i, u) {
    if (mode === 'shade') { snap(); const b = S.bars[i]; b.shaded = b.shaded.includes(u) ? b.shaded.filter(x => x !== u) : b.shaded.concat(u); draw(); return; }
    if (mode === 'brace') {
      if (!braceStart || braceStart.bar !== i) { braceStart = { bar: i, u }; draw(); side(); return; }
      snap(); S.braces.push({ bar: i, from: Math.min(braceStart.u, u), to: Math.max(braceStart.u, u), label: '', side: 'top' }); braceStart = null; sel = { t: 'brace', i: S.braces.length - 1 }; side(); draw(); return;
    }
    sel = { t: 'bar', i }; side(); draw();
  }
  function side() {
    const el = host && host.querySelector('#mbSide'); if (!el) return; el.innerHTML = '';
    const add = h => { const s = document.createElement('span'); s.innerHTML = h; while (s.firstChild) el.appendChild(s.firstChild); };
    if (mode === 'brace' && !sel) { add(`<span class="tip">${braceStart ? 'Now tap the last unit the brace should cover.' : 'Tap the first unit the brace should cover.'}</span>`); return; }
    if (mode === 'shade' && !sel) { add('<span class="tip">Tap units to shade or unshade them.</span>'); return; }
    if (!sel) { add('<span class="tip">Tap a bar to name it, change its length or split it into units.</span>'); return; }
    if (sel.t === 'bar') { const b = S.bars[sel.i]; if (!b) { sel = null; return side(); }
      add(`Name <input class="fld" id="mbName" autocomplete="off" placeholder="e.g. Ali"> Length <button class="step" data-s="len-">−</button><b>${b.len}</b><button class="step" data-s="len+">+</button> Units <button class="step" data-s="u-">−</button><b>${b.units}</b><button class="step" data-s="u+">+</button> <button class="tool" data-s="del">Delete bar</button>`);
      const n = el.querySelector('#mbName'); n.value = b.name; n.oninput = () => { b.name = n.value; draw(); };
      el.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { snap(); const s = x.dataset.s;
        if (s === 'len-') b.len = Math.max(2, b.len - 1); if (s === 'len+') b.len = Math.min(20, b.len + 1);
        if (s === 'u-') b.units = Math.max(1, b.units - 1); if (s === 'u+') b.units = Math.min(20, b.units + 1);
        if (s === 'u-' || s === 'u+') { b.shaded = b.shaded.filter(u => u < b.units); S.braces = S.braces.filter(br => br.bar !== sel.i || br.to < b.units); }
        if (s === 'del') { S.bars.splice(sel.i, 1); S.braces = S.braces.filter(br => br.bar !== sel.i).map(br => Object.assign(br, { bar: br.bar > sel.i ? br.bar - 1 : br.bar })); S.diffs = S.diffs.filter(d => d.a !== sel.i && d.b !== sel.i).map(d => ({ a: d.a > sel.i ? d.a - 1 : d.a, b: d.b > sel.i ? d.b - 1 : d.b, label: d.label })); sel = null; }
        side(); draw(); });
    }
    if (sel.t === 'brace' || sel.t === 'diff') { const arr = sel.t === 'brace' ? S.braces : S.diffs, br = arr[sel.i]; if (!br) { sel = null; return side(); }
      add(`${sel.t === 'brace' ? 'Brace' : 'Difference'} label <input class="fld" id="mbLab" autocomplete="off" placeholder="e.g. 24 or ?">${sel.t === 'brace' ? ' <button class="tool" data-s="flip">Above / below</button>' : ''} <button class="tool" data-s="del">Delete</button>`);
      const n = el.querySelector('#mbLab'); n.value = br.label; n.oninput = () => { br.label = n.value; draw(); }; focusField(n);
      el.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { snap(); if (x.dataset.s === 'flip') br.side = br.side === 'bottom' ? 'top' : 'bottom'; else { arr.splice(sel.i, 1); sel = null; } side(); draw(); });
    }
    if (sel.t === 'label') { add(`Label <input class="fld" id="mbTxt" autocomplete="off" placeholder="e.g. 1 unit = 12"> <button class="tool" data-s="del">Delete</button>`);
      const n = el.querySelector('#mbTxt'); n.value = S.labels[sel.i] || ''; n.oninput = () => { S.labels[sel.i] = n.value; summary(); }; focusField(n);
      el.querySelector('[data-s]').onclick = () => { snap(); S.labels.splice(sel.i, 1); sel = null; side(); draw(); };
    }
    prepFields();
  }
  function summary() { const el = host && host.querySelector('#mbSum'); if (!el) return;
    el.textContent = S.bars.length ? 'This model: ' + S.bars.map(b => (b.name || 'bar') + ' ' + b.units + ' unit' + (b.units === 1 ? '' : 's') + (b.shaded.length ? ' (' + b.shaded.length + ' shaded)' : '')).join(' · ') + (S.braces.length + S.diffs.length ? ' · ' + (S.braces.length + S.diffs.length) + ' brace' + (S.braces.length + S.diffs.length === 1 ? '' : 's') : '') + (S.labels.filter(Boolean).length ? ' · labels: ' + S.labels.filter(Boolean).join('; ') : '') : 'No model yet.'; }
  function json() { if (!S.bars.length) return null;
    return { bars: S.bars.map(b => ({ name: b.name, units: b.units, shaded: b.shaded.length, length: b.len })), braces: S.braces.map(b => ({ label: b.label })).concat(S.diffs.map(d => ({ label: d.label, difference: true }))), labels: S.labels.filter(Boolean) }; }
  reset();
  return { reset, mount, draw, json };
})();

/* ---------- checking an answer ---------- */
function showRetry(lines, fromReload) {
  const b = $('retryBanner'); b.className = 'banner bad'; b.hidden = false;
  b.innerHTML = `<div>${fromReload ? '' : 'Not quite. '}${fromReload ? esc(lines[0]) : 'Here\'s what to look at:'}</div>${fromReload ? '' : '<ul>' + lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>'}
    <div>You have <b>one retry</b>. Move on and you lose ${fromReload ? 'hearts' : 'half a heart for each of these'} and only earn half the XP.</div>
    <div class="row"><button class="btn" id="tryAgain">Try again</button><button class="btn sec" id="moveOn">Move on</button></div>`;
  $('tryAgain').onclick = () => { b.hidden = true; };
  $('moveOn').onclick = skipRetry;
  b.scrollIntoView({ block: 'nearest' });
}
$('checkBtn').onclick = async () => {
  if (busy || !Q) return;
  const payload = { questionId: Q.id };
  if (Q.type === 'Multiple choice') { if (!CHOICE) { toast('Pick an answer first.'); return; } payload.answer = CHOICE; }
  else {
    payload.answer = $('ans').value.trim(); if (!payload.answer) { toast('Type your final answer first.'); focusField($('ans')); return; }
    if (Q.type === 'Working') { payload.working = WL.filter(l => l.label.trim() || l.expr.trim()); payload.model = Q.model ? MB.json() : null; }
  }
  busy = true; const btn = $('checkBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Checking…';
  try { const r = await api('submit', payload); handleResult(r); }
  catch (e) { toast(e.message); }
  busy = false; btn.disabled = false; btn.textContent = 'Check my answer';
};
async function skipRetry() {
  if (busy) return; busy = true;
  try { const r = await api('skipRetry'); handleResult(r); } catch (e) { toast(e.message); }
  busy = false;
}
async function handleResult(r) {
  const diff = Q.difficulty, ing = Q.ingredient, st = STN[heroS.station] || STN.mine;
  if (r.canRetry) { SET = r.set || SET; showRetry(r.mistakes || ['Something is not right yet.']); return; }
  closePop(); SET = r.set; const [mx, my] = st.mark;
  if (r.correct) {
    await chore(1300);
    if (r.gold) float('+' + r.gold + ' GOLD', '', mx - 30, my - 50);
    float('+' + r.xp + ' XP', 'xp', mx - 30, my - 36, 250);
    gotBadge(ing, diff, mx + 10, my - 70);
    if (r.healed) float('+1 ♥', 'lose', heroS.x + 20, 90, 600);
  } else {
    float('+' + r.xp + ' XP', 'xp', mx - 30, my - 40);
    if (r.heartsLost) float('−' + (r.heartsLost === 0.5 ? '½' : r.heartsLost) + ' ♥', 'lose', heroS.x + 20, 96, 200);
    toast('Not this time. Your teacher will go through it with you.', 3000);
  }
  hud();
  if (r.hint) setTimeout(() => hint(r.hint), 900);
  if (r.zeroHeartsWarning) { await new Promise(res => setTimeout(res, 700)); await zeroModal(r.zeroHeartsWarning); }
  if (r.forged) { forge(r.forged); return; }
  setTimeout(proceed, 900);
}

/* =====================================================================
   POTION, OUT OF HEARTS, FORGE, SHOWCASE
   ===================================================================== */
function modal(html) { $('modalCard').innerHTML = html; $('modal').hidden = false; return $('modalCard'); }
function closeModal() { $('modal').hidden = true; }
function zeroModal(text) {
  return new Promise(res => {
    const c = modal(`<h2>Out of hearts!</h2><p>${esc(text)}</p><div><button class="btn warn" id="zPot">Drink a potion (${ME.potionPrice} gold)</button> <button class="btn sec" id="zGo">Keep going</button></div>`);
    c.querySelector('#zGo').onclick = () => { closeModal(); res(); };
    c.querySelector('#zPot').onclick = async () => { await drinkPotion(); closeModal(); res(); };
    if (SET.potionUsed) c.querySelector('#zPot').disabled = true;
  });
}
async function drinkPotion() {
  try { const r = await api('potion'); if (!r.ok) { toast(r.why || 'No potion right now.'); return; } SET = r.set; hud(); float('♥ ♥ ♥ ♥ ♥', 'lose', heroS.x + 24, 80); toast('Hearts refilled!'); }
  catch (e) { toast(e.message); }
}
$('potionBtn').onclick = () => {
  const c = modal(`<h2>Drink a potion?</h2><p>It refills your hearts to 5 and costs <b>${ME.potionPrice} gold</b>. You can only drink one per recipe.</p><div><button class="btn" id="pYes">Drink it</button> <button class="btn sec" id="pNo">Not now</button></div>`);
  c.querySelector('#pNo').onclick = closeModal; c.querySelector('#pYes').onclick = async () => { closeModal(); await drinkPotion(); };
};

function swordIcon(kind) {
  const B = Buf(40, 40), bl = kind === 'Flawed' ? mk('#8a8a96') : RP.steel;
  PG(B, [[12, 26], [15.5, 29.5], [34, 11], [35.5, 4.5], [29, 6]], bl); LN(B, 14, 27, 32, 8, kind === 'Flawed' ? '#c8c8d0' : '#f2f6ff');
  PG(B, [[7, 23], [10, 20.5], [19.5, 30], [17, 32.5]], RP.gold); PG(B, [[6, 30], [9.5, 27], [12.5, 30], [9, 33.5]], RP.leather, { bands: 2 }); E(B, 6, 34, 2.6, 2.6, RP.gold); E(B, 13.2, 27.2, 1.4, 1.4, RP.red, { edge: false });
  if (kind === 'Flawed') { [[19, 19], [20, 20], [21, 20], [21, 21], [22, 22], [23, 22], [27, 13], [27, 14], [28, 15], [29, 15], [24, 17], [25, 18]].forEach(([x, y]) => P(B, x, y, '#1a1018')); [[31, 11], [32, 11], [32, 10], [33, 10]].forEach(([x, y]) => B.c[y * B.w + x] = null); }
  const cv = finish(B), out = document.createElement('canvas'); out.width = 40; out.height = 40; const c = out.getContext('2d'); c.drawImage(cv, 0, 0);
  if (kind === 'Masterpiece') { c.fillStyle = '#fff'; [[36, 3], [30, 16], [20, 9]].forEach(([x, y]) => { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }); }
  out.className = 'big'; return out;
}
async function forge(f) {
  FORGING = true; hideMarker(); $('guide').textContent = 'Head to the Smithy. Everything is ready!';
  await new Promise(res => walkTo('forge', res)); smithy = 'glow';
  await chore(2200);
  for (let i = 0; i < 24; i++) parts.push({ x: ST.forge + 52 + (Math.random() - .5) * 10, y: 134, vx: (Math.random() - .5) * 80, vy: -30 - Math.random() * 60, r: 1, life: .9, max: .9, col: Math.random() < .5 ? '#fff080' : '#ffffff' });
  const c = modal(`<h2>${esc(f.weapon)} forged!</h2><div id="fw"></div><div class="res ${esc(f.result)}">${esc(f.result === 'Complete' ? 'Complete' : f.result.toUpperCase())}</div>
    <p>${f.result === 'Masterpiece' ? 'Every answer right first time. Incredible work!' : f.result === 'Flawed' ? 'Some ingredients were missing, so it came out cracked. Your teacher will go through those questions with you.' : 'A solid, complete weapon. Well done!'}</p>
    <p>Sold for <b>${f.sold} gold</b> and <b>${f.xp} XP</b>${f.heartBonus ? ` (including <b>${f.heartBonus} gold</b> for the hearts you kept)` : ''}.</p>
    <div><button class="btn" id="fShow">Smith's Showcase</button> <button class="btn sec" id="fOk">Back to the valley</button></div>`);
  c.querySelector('#fw').appendChild(swordIcon(f.result));
  const refresh = async () => { FORGING = false; try { const r = await api('state'); ME = r; SET = r.set; hud(); proceed();
    const d = r.day || {}; if (d.left >= 1) toast(d.left === 1 ? 'One more weapon to forge today!' : d.left + ' more weapons to forge today!', 4500);
    else if (d.total >= 2 && d.done === d.total) toast("All of today's weapons are forged. Great work!", 4500); } catch (e) { toast(e.message); } };
  c.querySelector('#fOk').onclick = () => { closeModal(); refresh(); };
  c.querySelector('#fShow').onclick = async () => { await refresh(); showcase(); };
}
function showcase() {
  const s = ME.showcase || { forged: 0, complete: 0, masterpieces: 0, weapons: [] };
  const c = modal(`<h2>Smith's Showcase</h2><div class="tally"><div><b>${s.forged}</b>forged</div><div><b>${s.complete}</b>complete</div><div><b>${s.masterpieces}</b>masterpiece${s.masterpieces === 1 ? '' : 's'}</div></div>
    <div class="wlist">${s.weapons.length ? s.weapons.slice().reverse().map(w => `<div><span>${esc(w.weapon)}</span><span class="res ${esc(w.result)}" style="font-size:18px">${esc(w.result)}</span></div>`).join('') : '<p>No weapons yet. Finish a recipe to forge your first!</p>'}</div>
    <div><button class="btn" id="sOk">Close</button></div><p style="margin-top:14px;font-size:14px">Not ${esc(String(ME.name || '').split(' ')[0])}? <a href="#" id="sOut">Switch student</a></p>`);
  c.querySelector('#sOk').onclick = closeModal;
  c.querySelector('#sOut').onclick = e => { e.preventDefault(); store.set('sv.code', null); location.reload(); };
}
$('showcaseBtn').onclick = showcase;

/* ---------- start ---------- */
const saved = store.get('sv.code');
if (saved) { $('codeIn').value = saved; enter(saved); }
}
