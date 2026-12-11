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

const FORMS = [
  { key: 'magnifier', label: 'ค้นหาคนที่ใช่', art: [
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
  { key: 'resume', label: 'Resume มาแล้ว', art: [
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
  { key: 'briefcase', label: 'พร้อมเริ่มงาน', art: [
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
  { key: 'calendar', label: 'นัดสัมภาษณ์', art: [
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
  { key: 'heart', label: 'ตรงใจ!', art: [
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
const NS = 'http://www.w3.org/2000/svg';

let el = null;      // the .mascot element
let cells = [];     // one <rect> per pixel
let st = null;      // behaviour state
let timer = null;

function pixelSvg(art, cls) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${art[0].length} ${art.length}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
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
    <span class="mascot-bubble" aria-live="polite"></span>
    <span class="mascot-fly" aria-hidden="true"></span>
    <button type="button" class="mascot-body" title="เหมียว: กดเพื่อเปลี่ยนร่าง" aria-label="แมว Candidate Pool กดเพื่อเปลี่ยนร่าง">
      <svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" aria-hidden="true"></svg>
    </button>`;
  el.querySelector('.mascot-fly').appendChild(pixelSvg(BUTTERFLY));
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
  st = { x: 0, facing: 1, form: null, pose: 'stand', busy: false, stop: null, tail: false, step: false, blink: false, alt: false };
  el.querySelector('.mascot-body').addEventListener('click', () => {
    if (st.form) return;
    if (st.stop) st.stop();          // a click wakes it up / stops what it is doing
    if (!st.busy) morph();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(400); });
  window.addEventListener('resize', () => moveTo(st.x, true));
  paint(catArt(), true);
}

function catArt() {
  if (st.pose === 'sleep') return st.alt ? breathe(SLEEP) : SLEEP;
  if (st.pose === 'eat') return st.alt ? chew(EAT) : EAT;
  if (st.pose === 'paw') return PAW;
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

function trackWidth() {
  const slot = el.parentElement;
  if (!slot) return 0;
  return Math.max(0, slot.clientWidth - el.querySelector('.mascot-body').offsetWidth);
}

function moveTo(x, instant) {
  const max = trackWidth();
  st.x = Math.max(0, Math.min(max, x));
  el.style.setProperty('--mx', `${st.x}px`);
  el.style.setProperty('--mdur', instant ? '0ms' : `${Math.round(Math.abs(st.dist || 0) * 22)}ms`);
}

function face(dir) { st.facing = dir; el.style.setProperty('--mface', dir); }

function say(text) {
  el.querySelector('.mascot-bubble').textContent = text || '';
  el.classList.toggle('talking', !!text);
}

function morph() {
  st.busy = true;
  clearTimeout(timer);
  const choices = FORMS.filter((f) => f !== st.form);
  st.form = choices[Math.floor(Math.random() * choices.length)];
  el.classList.add('poof');
  paint(st.form.art, reduce());
  say(st.form.label);
  setTimeout(() => el && el.classList.remove('poof'), 420);
  timer = setTimeout(() => {
    st.form = null;
    say('');
    el.classList.add('poof');
    paint(catArt(), reduce());
    setTimeout(() => { if (el) el.classList.remove('poof'); st.busy = false; schedule(); }, 480);
  }, reduce() ? 2600 : 2800);
}

function walk() {
  const max = trackWidth();
  if (max < 24) { schedule(); return; }
  let target = rand(0, max);
  if (Math.abs(target - st.x) < 30) target = st.x > max / 2 ? 0 : max;
  st.dist = target - st.x;
  face(st.dist >= 0 ? 1 : -1);
  st.busy = true;
  moveTo(target);
  const steps = setInterval(() => { st.step = !st.step; redraw(); }, 170);
  timer = setTimeout(() => {
    clearInterval(steps);
    st.step = false; st.busy = false;
    redraw();
    schedule();
  }, Math.abs(st.dist) * 22 + 60);
}

// Runs one activity: a pose that flips between two frames, a bubble, and an end.
// st.stop ends it early (a click, or leaving the page).
function activity({ pose, label, frameMs, duration, onStart, onEnd }) {
  st.busy = true;
  st.pose = pose; st.alt = false;
  redraw(); say(label);
  if (onStart) onStart();
  const id = setInterval(() => { st.alt = !st.alt; redraw(); }, frameMs);
  const finish = () => {
    clearInterval(id); clearTimeout(timer);
    st.stop = null; st.pose = 'stand'; st.alt = false; st.busy = false;
    if (onEnd) onEnd();
    say(''); redraw();
  };
  st.stop = finish;
  timer = setTimeout(() => { finish(); schedule(); }, duration);
}

const sleep = () => activity({ pose: 'sleep', label: 'Zzz…', frameMs: 900, duration: rand(6500, 9000) });
const eat = () => activity({ pose: 'eat', label: 'งั่ม งั่ม', frameMs: 260, duration: rand(3500, 4800) });

// Playing: a butterfly flutters around; the cat turns to follow it, paws and hops.
function play() {
  let id = null;
  activity({
    pose: 'stand', label: 'ผีเสื้อ!', frameMs: 100000, duration: 5600,
    onStart: () => {
      el.classList.add('playing');
      let n = 0;
      id = setInterval(() => {
        n++;
        if (n % 4 === 0) face(-st.facing);
        st.pose = n % 2 ? 'paw' : 'stand';
        el.classList.toggle('hop', n % 3 === 1);
        if (n === 2) say('');
        redraw();
      }, 420);
    },
    onEnd: () => { clearInterval(id); el.classList.remove('playing', 'hop'); }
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

// The idle loop: blink often, sometimes flick the tail, walk, change shape,
// take a nap, eat, or chase a butterfly.
function tick() {
  if (!el || !el.isConnected || document.hidden) return;   // resumes on the next mount / tab focus
  if (st.busy) { schedule(); return; }
  const roll = Math.random();
  if (roll < 0.26) walk();
  else if (roll < 0.40) morph();
  else if (roll < 0.52) sleep();
  else if (roll < 0.64) eat();
  else if (roll < 0.76) play();
  else {
    if (roll < 0.9) doBlink(); else wagTail();
    schedule();
  }
}

function schedule(ms) {
  clearTimeout(timer);
  if (reduce()) return;
  timer = setTimeout(tick, ms != null ? ms : rand(2200, 4800));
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

// For checking the poses by hand (browser console): mascotDo('sleep' | 'eat' | 'play' | 'morph' | 'walk').
export function mascotDo(name) {
  if (!el || st.busy) return false;
  ({ sleep, eat, play, morph, walk })[name]();
  return true;
}
