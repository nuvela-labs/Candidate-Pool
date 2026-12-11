// "เหมียว", the Candidate Pool cat: a 16×14 pixel cat that walks, blinks, flicks its tail
// and now and then turns into a recruiting object (magnifier, resume, briefcase, calendar,
// heart). It lives on the sign-in page, on top of the sign-in card. One element is kept and
// moved into the slot each render makes, so re-rendering does not restart it. Click it to see a change.
// With "reduce motion" on it stays still and changes only when clicked.

const W = 16, H = 14;
const COLORS = {
  O: '#FF7A3D', D: '#D9591F', K: '#111111', P: '#FFB3D1', W: '#FFFFFF', V: '#5B3DF5',
  U: '#3B23C9', S: '#8EC5FF', Y: '#FFD84D', L: '#CFCDC6', G: '#C8F169'
};

const CAT = [
  '................',
  '..........O...O.',
  '..........OO.OO.',
  '..O.......OOOOO.',
  '.O........OKOKO.',
  '.O........OOPOO.',
  '.O...OOOOOOOOOO.',
  '..O.OODOODOOOO..',
  '..OOOOOOOOOOOO..',
  '....ODOODOOOOO..',
  '....OOOOOOOOOO..',
  '....O.O....O.O..',
  '....O.O....O.O..',
  '................'
];
// Variations of the cat: closed eyes, tail swung the other way, legs mid-step.
const withRows = (base, rows) => base.map((r, i) => (rows[i] != null ? rows[i] : r));
const blink = (art) => art.map((r, i) => (i === 4 ? r.replace(/K/g, 'O') : r));
const tailB = (art) => art.map((r, i) => {
  const t = { 3: '.O..', 4: 'O...', 5: 'O...', 6: '.O..', 7: '..O.' }[i];
  return t ? t + r.slice(4) : r;
});
const stepB = (art) => withRows(art, { 11: '.....O.O..O.O...', 12: '....O...O.O...O.' });

// Activities. Sleeping: lying down, eyes shut, breathing (body rises a little).
const EMPTY = '................';
const SLEEP = [
  EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY,
  '..........O...O.',
  '..........OO.OO.',
  '..........OOOOO.',
  '...OOOOOOOODODO.',
  '..OODOODOOOOPOO.',
  '.OOOOOOOOOOOOOO.',
  '..OOOOOOOOOOOO..',
  'OOOOOOO.........'
];
const breathe = (art) => withRows(art, { 9: '......OOOOODODO.' });
// Eating: head down at a bowl; the food goes down as it chews.
const EAT = [
  EMPTY, EMPTY, EMPTY,
  '..O.............',
  '.O..............',
  '.O........O...O.',
  '.O..OOOOOOOO.OO.',
  '..OOODOODOOOOOO.',
  '....OOOOOOODODO.',
  '....ODOODOOOPOO.',
  '....OOOOOO.YYYY.',
  '....O.O..O.VVVVV',
  '....O.O..O..VVV.',
  EMPTY
];
const chew = (art) => withRows(art, { 8: '....OOOOOOOOOOO.', 9: '....ODOODOOOOPO.', 10: '....OOOOOO.Y.YY.' });
// Playing: looking up with a front paw raised at the butterfly.
const PAW = withRows(CAT, { 9: '....ODOODOOOOO.O', 10: '....OOOOOOOOOOO.', 11: '....O.O....O....', 12: '....O.O....O....' });
const BUTTERFLY = ['VV...VV', 'VPV.VPV', '.VVKVV.', 'VV.K.VV'];
// Standing up on its hind legs to scratch or tap at the screen: paw high (A) and paw out (B).
const UP = [
  '........O...O...',
  '........OO.OO...',
  '........OOOOO...',
  '........OKOKO...',
  '........OOPOO.O.',
  '.......OOOOOOOO.',
  '......OOODOO....',
  '......ODOOOO....',
  '..O...OOODOO....',
  '.O....OOOOOO....',
  '.O...OOOOOOO....',
  '..O.OOOOOOOO....',
  '...OOOOO.OOO....',
  EMPTY
];
const UP_B = withRows(UP, { 4: '........OOPOO...', 5: '.......OOOOOO...', 6: '......OOODOOOOO.' });
const YARN = ['..PPP..', '.PVPPP.', 'PPPVPPP', 'PVPPVPP', 'PPVPPVP', '.PPPVP.', '..PPP..'];

const FORMS = [
  { key: 'magnifier', art: [
    '................',
    '....VVVVV.......',
    '...VSSSSSV......',
    '..VSWWSSSSV.....',
    '..VSWSSSSSV.....',
    '..VSSSSSSSV.....',
    '..VSSSSSSSV.....',
    '...VSSSSSV......',
    '....VVVVVYY.....',
    '..........YY....',
    '...........YY...',
    '............YY..',
    '.............YY.',
    '................'] },
  { key: 'resume', art: [
    '..WWWWWWWWW.....',
    '..WWWWWWWWWW....',
    '..WVVWWWWWWWW...',
    '..WVVWLLLWWWWW..',
    '..WWWWWWWWWWWW..',
    '..WLLLLLLLLLLW..',
    '..WWWWWWWWWWWW..',
    '..WLLLLLLLWWWW..',
    '..WWWWWWWWWWWW..',
    '..WLLLLLLLLLLW..',
    '..WWWWWWWWWWWW..',
    '..WWWWWWWWWGGW..',
    '..WWWWWWWWWWWW..',
    '................'] },
  { key: 'briefcase', art: [
    '................',
    '................',
    '......YYYY......',
    '.....Y....Y.....',
    '..VVVVVVVVVVVV..',
    '.VVVVVVVVVVVVVV.',
    '.VVVVVVVVVVVVVV.',
    '.VVVVVVYYVVVVVV.',
    '.UUUUUUYYUUUUUU.',
    '.VVVVVVVVVVVVVV.',
    '.VVVVVVVVVVVVVV.',
    '.VVVVVVVVVVVVVV.',
    '..VVVVVVVVVVVV..',
    '................'] },
  { key: 'calendar', art: [
    '................',
    '....Y......Y....',
    '..OOYOOOOOOYOO..',
    '..OOOOOOOOOOOO..',
    '..OOOOOOOOOOOO..',
    '..WWWWWWWWWWWW..',
    '..WWWWWWWWWVWW..',
    '..WWWWWWWWVVWW..',
    '..WWVWWWWVVWWW..',
    '..WWVVWWVVWWWW..',
    '..WWWVVVVWWWWW..',
    '..WWWWVVWWWWWW..',
    '..WWWWWWWWWWWW..',
    '................'] },
  { key: 'heart', art: [
    '................',
    '................',
    '...PPP....PPP...',
    '..PPPPP..PPPPP..',
    '.PPWWPPPPPPPPPP.',
    '.PWWPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPP.',
    '..PPPPPPPPPPPP..',
    '...PPPPPPPPPP...',
    '....PPPPPPPP....',
    '.....PPPPPP.....',
    '......PPPP......',
    '.......PP.......',
    '................'] }
];


const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const NS = 'http://www.w3.org/2000/svg';
const WALK_MS_PER_PX = 36;    // slow, unhurried steps
const IDLE_SLEEP_MS = 60000;   // no click or key press for a minute: the cat falls asleep

let el = null;      // the .mascot element
let marks = null;   // page-wide layer for claw marks and paw prints
let cells = [];     // one <rect> per pixel
let st = null;      // behaviour state
let timer = null;
let later = [];     // timeouts of the running activity, cleared when it stops
let lastInput = Date.now();

function pixelSvg(art) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${art[0].length} ${art.length}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!COLORS[ch]) return;
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1.02); r.setAttribute('height', 1.02);
    r.setAttribute('fill', COLORS[ch]);
    svg.appendChild(r);
  }));
  return svg;
}

function build() {
  el = document.createElement('div');
  el.className = 'mascot';
  el.innerHTML = `
    <span class="mascot-fly" aria-hidden="true"></span>
    <span class="mascot-yarn" aria-hidden="true"></span>
    <span class="mascot-zzz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>
    <button type="button" class="mascot-body" title="เหมียว" aria-label="แมว Candidate Pool กดเพื่อเปลี่ยนร่าง">
      <svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-hidden="true"></svg>
    </button>`;
  el.querySelector('.mascot-fly').appendChild(pixelSvg(BUTTERFLY));
  el.querySelector('.mascot-yarn').appendChild(pixelSvg(YARN));
  const svg = el.querySelector('.mascot-body svg');
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', y);
      r.setAttribute('width', 1.02); r.setAttribute('height', 1.02);
      svg.appendChild(r);
      cells.push(r);
    }
  }
  // Starts at home: the right-hand corner of the sign-in card, looking left at the form.
  st = { x: 1e6, facing: -1, form: null, pose: 'stand', busy: false, stop: null, tail: false, step: false, blink: false, alt: false };
  el.style.setProperty('--mface', -1);
  el.querySelector('.mascot-body').addEventListener('click', () => {
    if (st.form) return;
    if (st.stop) st.stop();          // a click wakes it up / stops what it is doing
    morph();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(400); });
  // Any click or key press counts as someone being there: it resets the idle clock and wakes the cat.
  const touched = () => {
    lastInput = Date.now();
    if (st.dozing && st.stop) { st.stop(); schedule(1500); }
  };
  document.addEventListener('pointerdown', touched, true);
  document.addEventListener('keydown', touched, true);
  window.addEventListener('resize', () => moveTo(st.x, true));
  paint(catArt(), true);
}

function catArt() {
  if (st.pose === 'sleep') return st.alt ? breathe(SLEEP) : SLEEP;
  if (st.pose === 'eat') return st.alt ? chew(EAT) : EAT;
  if (st.pose === 'paw') return PAW;
  if (st.pose === 'up') return st.alt ? UP_B : UP;
  let a = CAT;
  if (st.tail) a = tailB(a);
  if (st.step) a = stepB(a);
  if (st.blink) a = blink(a);
  return a;
}
const redraw = () => { if (el && !st.form) paint(catArt(), true); };

// Draws a 16×14 picture. A morph gives every pixel its own small delay, so the shape
// dissolves into the next one; ordinary frames (blink, tail, steps) change at once.
function paint(art, instant) {
  cells.forEach((r, i) => {
    const ch = art[Math.floor(i / W)][i % W];
    const fill = COLORS[ch] || 'transparent';
    if (r.dataset.fill === fill) return;
    r.dataset.fill = fill;
    r.style.transitionDelay = instant ? '0ms' : `${Math.round(rand(0, 380))}ms`;
    r.style.fill = fill;
  });
}

const size = () => el.querySelector('.mascot-body').offsetWidth;
function trackWidth() {
  const slot = el.parentElement;
  return slot ? Math.max(0, slot.clientWidth - size()) : 0;
}

function moveTo(x, instant) {
  const max = trackWidth();
  const to = Math.max(0, Math.min(max, x));
  const ms = instant ? 0 : Math.round(Math.abs(to - Math.min(st.x, max)) * WALK_MS_PER_PX);
  st.x = to;
  el.style.setProperty('--mx', `${st.x}px`);
  el.style.setProperty('--mdur', `${ms}ms`);
  return ms;
}

function face(dir) { st.facing = dir; el.style.setProperty('--mface', dir); }

// Timeouts that belong to the running activity.
function after(ms, fn) { const id = setTimeout(fn, ms); later.push(id); return id; }
function clearLater() { later.forEach((t) => (t && t.steps ? clearInterval(t.steps) : clearTimeout(t))); later = []; }

// Walks to x with stepping legs, then calls done.
function walkTo(x, done) {
  const max = trackWidth();
  const target = Math.max(0, Math.min(max, x));
  if (Math.abs(target - st.x) < 2) { done(); return; }
  face(target > st.x ? 1 : -1);
  const ms = moveTo(target);
  const steps = setInterval(() => { st.step = !st.step; redraw(); }, 240);
  after(ms + 60, () => { clearInterval(steps); st.step = false; redraw(); done(); });
  later.push({ steps });
}

// Runs one activity. finish() ends it (also on a click); st.stop points at it meanwhile.
function activity(start, cleanup) {
  st.busy = true;
  const finish = () => {
    clearLater();
    later = [];
    if (cleanup) cleanup();
    st.stop = null; st.pose = 'stand'; st.alt = false; st.step = false; st.busy = false;
    redraw();
  };
  st.stop = () => { finish(); };
  start(() => { finish(); schedule(); });
}

function morph() {
  st.busy = true;
  clearTimeout(timer);
  const choices = FORMS.filter((f) => f !== st.form);
  st.form = pick(choices);
  el.classList.add('poof');
  paint(st.form.art, reduce());
  setTimeout(() => el && el.classList.remove('poof'), 420);
  timer = setTimeout(() => {
    st.form = null;
    el.classList.add('poof');
    paint(catArt(), reduce());
    setTimeout(() => { if (el) el.classList.remove('poof'); st.busy = false; schedule(); }, 480);
  }, 2600);
}

// A stroll along the top of the card: two or three stops, a look around, then home (right corner).
function stroll() {
  activity((end) => {
    const max = trackWidth();
    if (max < 24) { end(); return; }
    const stops = Array.from({ length: Math.floor(rand(1, 3.99)) }, () => rand(0, max));
    const next = () => {
      if (!stops.length) { walkTo(max, () => { face(-1); redraw(); end(); }); return; }
      walkTo(stops.shift(), () => {
        st.blink = true; redraw();
        after(150, () => { st.blink = false; redraw(); });
        after(rand(500, 1100), () => { face(-st.facing); redraw(); after(400, next); });
      });
    };
    next();
  });
}

// A pose that flips between two frames for a while.
function posed(pose, frameMs, duration) {
  activity((end) => {
    st.pose = pose; st.alt = false; redraw();
    const id = setInterval(() => { st.alt = !st.alt; redraw(); }, frameMs);
    later.push({ steps: id });
    after(duration, end);
  });
}
// Asleep: after a minute with no click or key press. It stays asleep, breathing slowly with
// "zzZ" floating up, until someone clicks or types (see touched in build).
function doze() {
  activity(() => {
    st.dozing = true;
    st.pose = 'sleep'; st.alt = false; redraw();
    el.style.setProperty('--zx', st.facing > 0 ? 0.7 : 0.1);   // above the head
    el.classList.add('dozing');
    const id = setInterval(() => { st.alt = !st.alt; redraw(); }, 1400);
    later.push({ steps: id });
  }, () => { st.dozing = false; el.classList.remove('dozing'); });
}
const eat = () => posed('eat', 420, rand(5000, 7000));

// Butterfly: it flutters around; the cat turns to follow it, paws and hops.
function play() {
  activity((end) => {
    el.classList.add('playing');
    let n = 0;
    const id = setInterval(() => {
      n++;
      if (n % 4 === 0) face(-st.facing);
      st.pose = n % 2 ? 'paw' : 'stand';
      el.classList.toggle('hop', n % 3 === 1);
      redraw();
    }, 650);
    later.push({ steps: id });
    after(7500, end);
  }, () => el.classList.remove('playing', 'hop'));
}

// Ball of yarn: it appears in front of the cat; the cat pats it, it rolls, the cat chases it.
function yarn() {
  activity((end) => {
    const max = trackWidth();
    const s = size();
    if (max < s * 2) { end(); return; }
    face(st.x > max / 2 ? -1 : 1);
    redraw();
    const yarnEl = el.querySelector('.mascot-yarn');
    let bx = st.x + st.facing * s * 0.85;
    let spin = 0;
    const place = (ms) => {
      yarnEl.style.setProperty('--ydur', `${ms}ms`);
      yarnEl.style.setProperty('--yx', `${bx + s * 0.32}px`);
      yarnEl.style.setProperty('--yspin', `${spin}deg`);
    };
    place(0);
    el.classList.add('yarning');
    let rounds = 0;
    const round = () => {
      if (rounds++ >= 3) { el.classList.remove('yarning'); after(300, end); return; }
      st.pose = 'paw'; redraw();
      after(260, () => {
        st.pose = 'stand'; redraw();
        // Roll the ball on, turning back at the ends of the card.
        let dir = st.facing;
        let to = bx + dir * rand(s * 0.8, s * 1.6);
        if (to < -s * 0.2 || to > max + s * 0.6) { dir = -dir; to = bx + dir * rand(s * 0.8, s * 1.4); }
        to = Math.max(-s * 0.2, Math.min(max + s * 0.6, to));
        const ms = Math.round(Math.abs(to - bx) * 9);
        spin += (to - bx) * 6;
        bx = to;
        place(ms);
        after(ms + 120, () => walkTo(bx - dir * s * 0.85, () => { face(dir); redraw(); after(200, round); }));
      });
    };
    after(400, round);
  }, () => el.classList.remove('yarning'));
}

// Marks on the "glass": a layer over the whole page, below the cat, that never takes clicks.
function markLayer() {
  if (!marks) {
    marks = document.createElement('div');
    marks.className = 'mascot-marks';
    marks.setAttribute('aria-hidden', 'true');
  }
  if (!marks.isConnected) document.body.appendChild(marks);
  return marks;
}
// A mark centred on (x, y), page coordinates.
function leaveMark(html, x, y, rotate) {
  const m = document.createElement('div');
  m.className = 'mascot-mark';
  m.style.left = `${x}px`; m.style.top = `${y}px`;
  m.style.setProperty('--rot', `${rotate}deg`);
  m.innerHTML = html;
  markLayer().appendChild(m);
  setTimeout(() => m.remove(), 6000);
}
// Three thin claw scratches, pointed at both ends, each drawn top to bottom.
const CLAW = `<svg viewBox="0 0 24 30" class="claw">${[3, 10, 17].map((x, i) =>
  `<path style="--d:${i * 70}ms" d="M${x} 1 Q ${x + 5} 14 ${x + 2} 29 Q ${x + 3.6} 14 ${x} 1 Z"/>`).join('')}</svg>`;
const PRINT = `<svg viewBox="0 0 40 40" class="print"><ellipse cx="20" cy="27" rx="10" ry="8"/><circle cx="8" cy="15" r="4.2"/><circle cx="15.5" cy="8" r="4.2"/><circle cx="24.5" cy="8" r="4.2"/><circle cx="32" cy="15" r="4.2"/></svg>`;

// Where the raised front paw meets the "glass", in page coordinates: just in front of the
// paw of the standing-up pose (column 14, row 4 of the picture, mirrored when facing left).
function pawPoint(dx = 0, dy = 0) {
  const r = el.querySelector('.mascot-body').getBoundingClientRect();
  const px = st.facing > 0 ? 14.5 / 16 : 1.5 / 16;
  return { x: r.left + r.width * px + st.facing * dx + window.scrollX, y: r.top + r.height * (4.5 / 14) + dy + window.scrollY };
}

// Scratching: up on its hind legs, three swipes; thin claw marks appear right in front of it.
function scratch() {
  activity((end) => {
    const max = trackWidth();
    face(st.x > max / 2 ? -1 : 1);
    st.pose = 'up'; st.alt = false; redraw();
    let n = 0;
    const swipe = () => {
      if (n >= 3) { after(500, end); return; }
      st.alt = !st.alt; redraw();
      if (n === 1) { const p = pawPoint(9, 8); leaveMark(CLAW, p.x, p.y, st.facing * rand(8, 18)); }
      n++;
      after(220, () => { st.alt = !st.alt; redraw(); after(200, swipe); });
    };
    after(350, swipe);
  });
}

// Tapping: up on its hind legs, one pat on the glass in front of it leaves one small paw print.
function tap() {
  activity((end) => {
    const max = trackWidth();
    face(st.x > max / 2 ? -1 : 1);
    st.pose = 'up'; st.alt = false; redraw();
    after(450, () => {
      st.alt = true; redraw();
      const p = pawPoint(6, 0);
      leaveMark(PRINT, p.x, p.y, st.facing * rand(10, 25));
      after(320, () => { st.alt = false; redraw(); after(700, end); });
    });
  });
}

function wagTail() {
  let n = 0;
  const id = setInterval(() => {
    st.tail = !st.tail;
    redraw();
    if (++n >= 6) { clearInterval(id); st.tail = false; redraw(); }
  }, 180);
}

function doBlink() {
  st.blink = true; redraw();
  setTimeout(() => { st.blink = false; redraw(); }, 140);
}

// The idle loop: mostly strolls, plus naps, meals, a butterfly, the ball of yarn,
// scratching or tapping the screen, and now and then a change of shape.
const ACTIONS = [
  [stroll, 26], [yarn, 12], [play, 9], [eat, 8], [scratch, 9], [tap, 9], [morph, 6],
  [doBlink, 8], [wagTail, 4]
];
function tick() {
  if (!el || !el.isConnected || document.hidden) return;   // resumes on the next mount / tab focus
  if (st.dozing) return;                                    // sleeps until touched
  const idle = Date.now() - lastInput >= IDLE_SLEEP_MS;
  if (st.busy) { schedule(idle ? 1000 : undefined); return; }
  if (idle) { doze(); return; }
  let roll = Math.random() * ACTIONS.reduce((s, a) => s + a[1], 0);
  const [fn] = ACTIONS.find((a) => (roll -= a[1]) < 0) || ACTIONS[0];
  fn();
  if (fn === doBlink || fn === wagTail) schedule();
}

// Waits a while between activities (so changes come slowly), but never past the moment
// the idle minute is up.
function schedule(ms) {
  clearTimeout(timer);
  if (reduce()) return;
  const untilIdle = Math.max(200, IDLE_SLEEP_MS - (Date.now() - lastInput) + 100);
  timer = setTimeout(tick, Math.min(ms != null ? ms : rand(6000, 12000), untilIdle));
}

// Puts the cat into a slot element of the view just rendered (or does nothing without one).
export function mountMascot(slot) {
  if (!slot) return;
  if (!el) build();
  if (el.parentElement !== slot) {
    slot.appendChild(el);
    requestAnimationFrame(() => moveTo(st.x, true));
  }
  if (!st.busy) schedule(900);
}

// For checking by hand (browser console):
// mascotDo('stroll' | 'yarn' | 'play' | 'doze' | 'eat' | 'scratch' | 'tap' | 'morph').
export function mascotDo(name) {
  if (!el) return false;
  if (st.stop) st.stop();
  if (st.busy) return false;
  ({ stroll, yarn, play, doze, eat, scratch, tap, morph })[name]();
  return true;
}
