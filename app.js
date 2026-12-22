'use strict';
/* Neo Volleyball, direction B. No dependencies.
   1 helpers   2 ink drawing   3 clips   4 arenas   5 balls   6 lodge   7 pfp studio   8 page */

/* ---------- 1 helpers ---------- */
const $ = id => document.getElementById(id);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const slug = s => s.toLowerCase().replace(/ /g, '-');
const wrap = (i, n) => (i + n) % n;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width:819px)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const LEAN = Math.tan(10 * Math.PI / 180);   /* sideways run of the one page slant, per px of height */
const IN = 'cubic-bezier(.16,1,.3,1)', SLIDE = 'cubic-bezier(.55,0,.1,1)', OUT = 'cubic-bezier(.5,0,1,.7)';

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') for (const [p, x] of Object.entries(v)) n.style.setProperty(p, x);
    else if (k.includes('-')) n.setAttribute(k, v);
    else n[k] = v;
  }
  n.append(...kids);
  return n;
}
/* Resolves when the animation ends or is cancelled. Skipped when motion is off or unsupported. */
const anim = (node, frames, ms, easing = IN, more = {}) => {
  if (calm.matches || !node || typeof node.animate !== 'function') return Promise.resolve();
  try {
    const a = node.animate(frames, { duration: ms, easing, ...more });
    return a && a.finished ? a.finished.catch(() => {}) : wait(ms);
  } catch { return Promise.resolve(); }
};
/* Wait for real image load (not just decode on detached nodes, which rejects early in Safari/Firefox). */
function ready(img) {
  if (!img) return Promise.resolve();
  if (img.complete && img.naturalWidth > 0) return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  return Promise.race([
    new Promise(res => {
      const done = () => { img.removeEventListener('load', done); img.removeEventListener('error', done); res(); };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }).then(() => img.decode ? img.decode().catch(() => {}) : undefined),
    wait(6000),
  ]);
}
const turns = new WeakMap();
const turn = k => { const id = (turns.get(k) || 0) + 1; turns.set(k, id); return () => turns.get(k) === id; };

/* Shows only the region x y w h of a source that is sw by sh. The replay labels sit outside every region. */
function crop(c, node) {
  const box = el('span', { className: 'crop' }, node), shot = el('span', { className: 'shot' }, box);
  box.style.setProperty('--ar', c.w / c.h);
  for (const k of ['sw', 'sh', 'x', 'y', 'w', 'h']) node.style.setProperty('--' + k, c[k]);
  return shot;
}
/* Width of the page grid: the same left and right edge every section uses. */
const gridW = () => { const n = $('nav'); return n.clientWidth - 2 * parseFloat(getComputedStyle(n).paddingLeft); };
/* A set of keys where one is chosen. Arrow keys move. One marker slides to the chosen key:
   'slab' fills the key under its label, 'frame' is an outline over a picture. */
function group(box, items, make, pick, kind = 'slab') {
  const btns = items.map((it, i) => {
    const b = make(it, i);
    b.type = 'button';
    b.classList.add('key');
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => pick(i));
    box.append(b);
    return b;
  });
  let cur = 0;
  const bar = el('span', { className: 'mk ' + kind, 'aria-hidden': 'true' });
  const place = () => {
    const b = btns[cur];
    if (!b) return;
    bar.style.width = b.offsetWidth + 'px';
    bar.style.height = b.offsetHeight + 'px';
    bar.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px) skewX(-10deg)`;
  };
  box.append(bar);
  if (typeof ResizeObserver === 'function') {
    const fit = new ResizeObserver(() => { bar.style.transition = 'none'; place(); bar.offsetWidth; bar.style.transition = ''; });
    [box, ...btns].forEach(n => fit.observe(n));
  }
  box.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], at = btns.indexOf(e.target.closest('button'));
    if (!d || at < 0) return;
    e.preventDefault();
    const to = wrap(at + d, btns.length);
    btns[to].focus({ preventScroll: true });
    pick(to);
  });
  return { btns, set(i) { cur = i; btns.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i))); place(); } };
}
const key = (t, ...more) => el('button', {}, el('i', { className: 'k' }), ...more, el('span', { className: 't' }, t));
const segBtn = t => key(t);

/* Slanted cut from one picture to the next, led by three hard bars. */
const CUT = {
  1: ['polygon(120% 0,120% 0,100% 100%,100% 100%)', 'polygon(-20% 0,120% 0,120% 100%,-40% 100%)'],
  '-1': ['polygon(0 0,0 0,-20% 100%,-20% 100%)', 'polygon(-20% 0,140% 0,120% 100%,-20% 100%)'],
};
async function cutTo(box, img, dir = 1, bars = true, delay = 0) {
  const live = turn(box);
  await ready(img);
  if (!live()) return;
  const old = $$(':scope>.lay', box), lay = el('span', { className: 'lay' }, img);
  box.append(lay);
  if (!old.length) return;
  const far = ['skewX(-10deg) translateX(-140%)', 'skewX(-10deg) translateX(440%)'];
  if (bars && !calm.matches) {
    const b = el('span', { className: 'blade' });
    box.append(b);
    anim(b, { transform: dir > 0 ? far.reverse() : far }, 440, SLIDE).then(() => b.remove());
  }
  anim(img, { transform: [`translateX(${dir * 8}%)`, 'none'] }, 540, IN, { delay });
  old.forEach(o => anim(o, { transform: ['none', `translateX(${dir * -6}%)`] }, 440, SLIDE, { delay }));
  await anim(lay, { clipPath: CUT[dir] }, 440, SLIDE, { delay, fill: 'backwards' });
  old.forEach(o => o.remove());
}

/* ---------- 2 ink drawing ---------- */
const seeded = s => () => (s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), ((s ^ s >>> 14) >>> 0) / 4294967296);
/* Focus lines: uneven wedges that run from the edges toward one point. */
function focusLines(c, w, h, { x = .5, y = .5, hole = .6, color = '#0E1014', n = 150, seed = 7, fat = 1 } = {}) {
  const r = seeded(seed), cx = w * x, cy = h * y, far = Math.hypot(w, h);
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i + r() * .9) / n * Math.PI * 2, k = hole + r() * r() * .5, t = (.004 + r() * r() * .022) * fat;
    const px = cx + Math.cos(a) * k * w * .5, py = cy + Math.sin(a) * k * h * .5;
    c.moveTo(px, py);
    c.lineTo(cx + Math.cos(a - t) * far, cy + Math.sin(a - t) * far);
    c.lineTo(cx + Math.cos(a + t) * far, cy + Math.sin(a + t) * far);
  }
  c.fill();
}
/* Halftone: a turned grid of dots. size(u,v) gives 0 to 1. */
function halftone(c, w, h, step, color, size) {
  c.fillStyle = color;
  c.beginPath();
  for (let j = -1, row = 0; j * step * .5 < h + step; j++, row++) for (let i = -1; i * step < w + step; i++) {
    const x = i * step + (row % 2 ? step / 2 : 0), y = j * step * .5, r = Math.min(1, Math.max(0, size(x / w, y / h))) * step * .52;
    if (r > .5) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
  }
  c.fill();
}
function paint(cv) {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h || (cv.w === w && cv.h === h)) return;
  cv.w = w; cv.h = h; cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  if (cv.dataset.tone) return halftone(c, w, h, 20, cv.dataset.tone, (u, v) => u * 1.05 - v * 1.15);
  const [x, y] = cv.dataset.at.split(',').map(Number);
  focusLines(c, w, h, { x, y, hole: +cv.dataset.hole, color: cv.dataset.lines });
}
if (typeof ResizeObserver === 'function') {
  const inkSize = new ResizeObserver(l => l.forEach(e => paint(e.target)));
  $$('canvas[data-lines],canvas[data-tone]').forEach(c => inkSize.observe(c));
}

/* Calm auto-swap while a section is on screen. Pauses only when hovering the actual control bars (not the whole page), and resets after any click. */
function autoCycle(section, ms, step, pauseEls = []) {
  let seen = false, paused = false, timer = 0;
  const stop = () => { clearInterval(timer); timer = 0; };
  const start = () => {
    stop();
    if (!seen || paused || calm.matches || document.hidden) return;
    timer = setInterval(() => { if (seen && !paused && !document.hidden) step(); }, ms);
  };
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) start(); else stop(); }, { threshold: .2 }).observe(section);
  } else { seen = true; start(); }
  pauseEls.filter(Boolean).forEach(n => {
    n.addEventListener('pointerenter', () => { paused = true; stop(); });
    n.addEventListener('pointerleave', () => { paused = false; start(); });
    n.addEventListener('focusin', () => { paused = true; stop(); });
    n.addEventListener('focusout', e => { if (!n.contains(e.relatedTarget)) { paused = false; start(); } });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  return { bump() { if (seen && !paused) start(); } };
}

/* ---------- 3 clips ----------
   from: where the clip starts. end: where it advances to the next clip. quiet: the file has no sound. */
const CLIPS = [
  { name: 'Spike', file: 'spike-replay.mp4', sw: 1280, sh: 912, x: 5, y: 0, w: 1269.3, h: 714, from: 10.45, quiet: true },
  { name: 'Finisher', file: 'finisher-midnight-snatch.mp4', sw: 1280, sh: 720, x: 73, y: 0, w: 1134.2, h: 638, from: 0, end: 8.5 },
  { name: 'Signature balls', file: 'signature-balls-replay.mp4', sw: 1600, sh: 900, x: 110, y: 124, w: 1379.6, h: 776, from: 2.9, end: 10.5 },
];
let clip = -1, playing = !calm.matches, loud = false, reelSeen = true, clipAdvancing = false;
const reel = $('reel');
const vids = CLIPS.map((c, idx) => {
  const v = el('video', { muted: true, playsInline: true, preload: 'none', loop: false, 'aria-label': c.name + ' gameplay clip' });
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  v.setAttribute('webkit-playsinline', '');
  v.addEventListener('ended', () => {
    if (clip === idx && playing && reelSeen && !calm.matches) showClip(wrap(clip + 1, CLIPS.length));
  });
  if (c.end) v.addEventListener('timeupdate', () => {
    if (clip === idx && v.currentTime >= c.end && !clipAdvancing) {
      clipAdvancing = true;
      if (playing && reelSeen && !calm.matches) showClip(wrap(clip + 1, CLIPS.length));
      else { v.currentTime = c.from; clipAdvancing = false; }
    }
  });
  const box = crop(c, v);
  reel.append(box);
  return { v, box };
});
const clipTabs = group($('clips'), CLIPS, c => key(c.name), i => { playing = true; showClip(i); });
async function showClip(i) {
  const c = CLIPS[i], { v, box } = vids[i], was = clip;
  clipAdvancing = false;
  if (i !== was) {
    const live = turn(reel), dir = i > was ? 1 : -1;
    clip = i;
    clipTabs.set(i);
    if (v.src) v.currentTime = c.from; else v.src = `assets/video/${c.file}#t=${c.from}`;
    if (was < 0) box.classList.add('on');
    else {
      vids[was].v.pause();
      vids.forEach((o, n) => { o.box.classList.toggle('under', n === was); o.box.classList.remove('on'); });
      const framed = v.readyState >= 2 && !v.seeking ? 0 : new Promise(r => ['loadeddata', 'seeked'].forEach(e => v.addEventListener(e, r, { once: true })));
      Promise.race([framed, wait(1200)]).then(async () => {
        if (!live()) return;
        box.classList.add('on');
        const b = el('span', { className: 'blade' }), far = ['skewX(-10deg) translateX(-140%)', 'skewX(-10deg) translateX(440%)'];
        reel.append(b);
        anim(b, { transform: dir > 0 ? far.reverse() : far }, 620, SLIDE).then(() => b.remove());
        await anim(box, { clipPath: CUT[dir] }, 620, SLIDE);
        if (live()) vids[was].box.classList.remove('under');
      });
    }
  }
  v.muted = !loud;
  if (playing && reelSeen) v.play().catch(() => {}); else { v.pause(); v.preload = 'auto'; }
  mark();
}
const setIcon = (b, id) => b.querySelector('use').setAttribute('href', '#' + id);
function mark() {
  const quiet = !!CLIPS[clip].quiet, s = $('sound');
  setIcon($('toggle'), playing ? 'i-pause' : 'i-play');
  $('toggle').setAttribute('aria-label', playing ? 'Pause clip' : 'Play clip');
  setIcon(s, loud && !quiet ? 'i-sound' : 'i-mute');
  s.setAttribute('aria-disabled', String(quiet));
  s.setAttribute('aria-label', quiet ? 'This clip has no sound' : loud ? 'Turn sound off' : 'Turn sound on');
}
$('toggle').onclick = () => { playing = !playing; showClip(clip); };
$('sound').onclick = () => { if (!CLIPS[clip].quiet) { loud = !loud; vids[clip].v.muted = !loud; mark(); } };
if (typeof IntersectionObserver === 'function') {
  new IntersectionObserver(([e]) => {
    reelSeen = e.isIntersecting;
    if (clip < 0) return;
    if (!reelSeen) vids[clip].v.pause(); else if (playing) vids[clip].v.play().catch(() => {});
  }).observe(reel);
}

/* ---------- 4 arenas ---------- */
const ARENAS = [['Beacon Harbor', '港'], ['Moonfall Sanctuary', '月'], ['Observatory Valley', '谷']];
const CAMS = ['Wide', 'Overview', 'Endline', 'Court north'];
const camSrc = (a, c) => `assets/arenas/${slug(ARENAS[a][0])}-${slug(CAMS[c])}.webp`;
const stage = $('stage');
let arena = -1, cam = 0, arenaStep = 0, arenaPair = 0;
const pens = document.createElement('canvas').getContext('2d');
const widthOf = t => { pens.font = '100px Anton'; return pens.measureText(t.toUpperCase()).width / 100; };
const arenaTabs = group($('panels'), ARENAS, ([name, sign]) => el('button', { className: 'panel', 'aria-label': name },
  el('span', { className: 'pan' }), el('span', { className: 'mark' }, el('span', { className: 'jp', lang: 'ja', 'aria-hidden': 'true' }, sign), el('span', { className: 'd' }, name))),
  i => { arenaStep = 0; drawArena(i, arenaPair * 2); arenaAuto.bump(); });
/* Fast lively rhythm: slices 2 camera angles per arena (1.8s each = 3.6s per map), then slides straight to 02 -> 03 -> 01, alternating pairs so all 4 angles show. */
const arenaAuto = autoCycle($('arenas'), 1800, () => {
  if (arena < 0) return;
  arenaStep++;
  if (arenaStep < 2) {
    drawArena(arena, arenaPair * 2 + arenaStep);
  } else {
    arenaStep = 0;
    const nextA = wrap(arena + 1, ARENAS.length);
    if (nextA === 0) arenaPair = (arenaPair + 1) % 2;
    drawArena(nextA, arenaPair * 2);
  }
});
/* The three courts share one frame. Moving the slanted gutters opens one and folds the others. */
function layPanels() {
  const tall = phone.matches, open = tall ? 72 : 76, shut = (100 - open) / 2, W = stage.clientWidth, H = stage.clientHeight, g = tall ? 300 / H : 300 / W,
    k = tall ? W * .025 / H * 100 : H * LEAN / 2 / W * 100;   /* the gutters lean exactly like every button */
  let at = 0;
  arenaTabs.btns.forEach((p, i) => {
    const a = at, b = at += i === arena ? open : shut, mid = (a + b) / 2;
    const s = i ? a + g : -20, e = i < 2 ? b - g : 120, ks = i ? k : 0, ke = i < 2 ? k : 0;
    p.style.clipPath = tall ? `polygon(0 ${s + ks}%,100% ${s - ks}%,100% ${e - ke}%,0 ${e + ke}%)` : `polygon(${s + ks}% 0,${e + ke}% 0,${e - ke}% 100%,${s - ks}% 100%)`;
    p.querySelector('.pan').style.transform = tall ? `translateY(${mid - 50}%)` : `translateX(${mid - 50}%)`;
    p.querySelector('.mark').style[tall ? 'top' : 'left'] = mid + '%';
    p.querySelector('.mark').style[tall ? 'left' : 'top'] = '';
  });
}
function arenaSize(idx) {
  const t = `0${idx + 1} ${ARENAS[idx][0]}`;
  return Math.min(gridW() * .97 / (widthOf(t) + .24), phone.matches ? 999 : innerHeight * .24, 250);
}
function fitArena() {
  const maxSlot = Math.max(...ARENAS.map((_, i) => arenaSize(i)));
  stage.style.setProperty('--slot', maxSlot.toFixed(1) + 'px');
  stage.style.setProperty('--name', arenaSize(arena).toFixed(1) + 'px');
}
function drawArena(a, c) {
  if (a === arena && c === cam) return;
  const first = arena < 0, swap = a !== arena, dir = (swap ? (a > arena || (arena === ARENAS.length - 1 && a === 0)) : c > cam) ? 1 : -1;
  const oldCam = cam;
  arena = a; cam = c;
  arenaTabs.set(a);
  if (first || c !== oldCam) arenaTabs.btns.forEach((p, i) => {
    if (first || i === a) cutTo(p.querySelector('.pan'), el('img', { src: camSrc(i, c), alt: '', decoding: 'async' }), dir, !first);
    else p.stale = true;
  });
  else if (arenaTabs.btns[a].stale) { arenaTabs.btns[a].stale = false; cutTo(arenaTabs.btns[a].querySelector('.pan'), el('img', { src: camSrc(a, c), alt: '', decoding: 'async' }), dir, false); }
  /* Quietly warm just the next camera angle so the upcoming cut is instant without decoding 12 images at once. */
  const nextC = c + 1 < CAMS.length ? c + 1 : 0, nextA = c + 1 < CAMS.length ? a : wrap(a + 1, ARENAS.length);
  new Image().src = camSrc(nextA, nextC);
  if (!swap) return;
  layPanels();
  $$('.sname').forEach(async box => {
    const live = turn(box), old = box.firstElementChild;
    if (old) await anim(old, { transform: ['none', `translateX(${dir * -110}vw)`] }, 190, OUT, { fill: 'forwards' });
    if (!live()) return;
    fitArena();
    const line = el('span', {}, el('span', { className: 'no' }, '0' + (a + 1)), ARENAS[a][0]);
    box.replaceChildren(line);
    if (!first) anim(line, { transform: [`translateX(${dir * 100}vw)`, 'none'] }, 640);
  });
}

/* ---------- 5 balls ----------
   Close-ups only, starting with Doomseed. tint: the colour that floods the stage. */
const BALLS = [
  { name: 'Doomseed', sign: '滅', tint: '#6A2BC4', shade: '#5219A3' },
  { name: 'Black Wick', sign: '黒', tint: '#E0281E', shade: '#B81710' },
  { name: 'Crown Flash', sign: '閃', tint: '#2F5BFF', shade: '#1D42D0' },
  { name: 'Drill Lance', sign: '槍', tint: '#6FA314', shade: '#568209' },
  { name: 'Dune Clasp', sign: '砂', tint: '#B5740F', shade: '#945B04' },
  { name: 'Spiral Drive', sign: '渦', tint: '#F2641A', shade: '#CC4A08' },
  { name: 'Thousand Volts', sign: '雷', tint: '#D98200', shade: '#B56A00' },
  { name: 'Wavebreak', sign: '波', tint: '#0C93A8', shade: '#07748A' },
];
const balls = $('balls'), ring = $('ring'), hold = $('hold');
const orbSrc = b => `assets/balls/${slug(b.name)}.webp`;
let ball = -1;
const film = group($('film'), BALLS, b => key(b.name, el('img', { src: orbSrc(b), alt: '' })), i => { drawBall(i); ballAuto.bump(); });
const makeOrb = b => el('span', { className: 'orb' }, el('img', { src: orbSrc(b), alt: b.name + ' ball, close up' }));
const leaveOrb = d => ({ transform: ['translate(-50%,-50%)', `translate(calc(-50% + ${d * -95}vw),-50%) rotate(${d * -200}deg)`] });
const arriveOrb = d => ({ transform: [`translate(calc(-50% + ${d * 95}vw),-60%) rotate(${d * 300}deg)`, 'translate(-50%,-50%)'] });
function fitBall() {
  const words = BALLS[ball].name.split(' '), w = gridW() * .97, h = ring.clientHeight;
  const widest = Math.max(...words.map(widthOf)) + .12;
  const two = words.length > 1, fs = Math.min(w / widest, two ? h * (innerWidth < 600 ? .34 : .5) : h * .66);
  ring.style.setProperty('--fs', fs.toFixed(1) + 'px');
  /* Always show the ball's Kanji cleanly in the top-right corner on desktop (for both 1-word and 2-word balls). */
  const ks = two ? Math.min(h * .38, 180) : Math.min(h * .28, 140);
  ring.style.setProperty('--ks', ks.toFixed(1) + 'px');
}
async function drawBall(i, d) {
  if (i === ball) return;
  const first = ball < 0, live = turn(ring), b = BALLS[i];
  d = d || (i > ball ? 1 : -1);
  ball = i;
  film.set(i);
  const node = makeOrb(b), old = [...hold.children];
  await ready(node.querySelector('img'));
  if (!live()) return;
  const fl = $('floods'), f = el('i', { style: { background: b.tint } }), under = [...fl.children];
  fl.append(f);
  if (first) under.forEach(n => n.remove());
  else anim(f, { clipPath: CUT[d] }, 460, SLIDE).then(() => under.forEach(n => n.remove()));
  $('ballLive').textContent = b.name;
  balls.style.setProperty('--shade', b.shade);
  const names = $$('.bname');
  if (!first) await Promise.all([
    ...old.map(o => anim(o, leaveOrb(d), 160, OUT, { fill: 'forwards' })),
    ...names.flatMap(n => [...n.children].map((s, k) => anim(s, { transform: ['skewX(-10deg) translateX(0)', `skewX(-10deg) translateX(${(k ? 1 : -1) * 110}vw)`] }, 160, OUT, { fill: 'forwards' }))),
    anim($('kanji'), { clipPath: ['inset(0)', 'inset(0 0 100% 0)'] }, 160, OUT, { fill: 'forwards' }),
  ]);
  if (!live()) return;
  hold.replaceChildren(node);
  fitBall();
  $('kanji').textContent = b.sign;
  $('kanji').getAnimations().forEach(a => a.cancel());
  names.forEach(n => n.replaceChildren(...b.name.split(' ').map(t => el('span', {}, t))));
  if (first) return;
  anim(node, arriveOrb(d), 520);
  anim($('kanji'), { clipPath: ['inset(100% 0 0 0)', 'inset(0)'] }, 500);
  names.forEach(n => [...n.children].forEach((s, k) => anim(s, { transform: [`skewX(-10deg) translateX(${(k ? 1 : -1) * 100}vw)`, 'skewX(-10deg) translateX(0)'] }, 480, IN, { delay: k * 45, fill: 'backwards' })));
}
const stepBall = d => { drawBall(wrap(ball + d, BALLS.length), d); ballAuto.bump(); };
$('ballPrev').onclick = () => stepBall(-1);
$('ballNext').onclick = () => stepBall(1);
function swipe(area, step) {
  let x = 0, y = 0;
  area.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  area.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });
}
swipe(ring, stepBall);
const ballAuto = autoCycle(balls, 2800, () => { if (ball >= 0) drawBall(wrap(ball + 1, BALLS.length), 1); }, [$('film'), ring.querySelector('.arrows')]);

/* ---------- 6 lodge ---------- */
const ROOMS = [
  ['Main Hall', 'lodge-interior', 'Leaderboards on the wall. Shops down the halls.'],
  ['Balcony', 'balcony-view', 'Watch the match from up here.'],
  ['Ball Hall', 'ball-hall', 'Signature balls, up on their stands.'],
  ['Finisher Hall', 'finisher-hall', 'Score in style.'],
  ['Style Hall', 'style-hall', 'Styles and abilities.'],
  ['Party Desk', 'party-desk', 'Lobbies and quick play.'],
];
let room = -1;
const posts = group($('posts'), ROOMS, ([n]) => key(n), i => { drawRoom(i); lodgeAuto.bump(); });
function drawRoom(i, d = i > room ? 1 : -1) {
  if (i === room) return;
  const first = room < 0, [name, file, line] = ROOMS[i];
  room = i;
  posts.set(i);
  cutTo($('room'), el('img', { src: `assets/lodge/${file}.webp`, alt: name + ' in the Lodge', decoding: 'async' }), d);
  [[$('roomName'), name], [$('roomLine'), line]].forEach(([n, t], k) => {
    n.textContent = t;
    if (!first) anim(n, { clipPath: ['inset(0 100% 0 0)', 'inset(0)'], transform: ['translateX(-24px)', 'none'] }, 520, IN, { delay: 160 + k * 70, fill: 'backwards' });
  });
}
const stepRoom = d => { drawRoom(wrap(room + d, ROOMS.length), d); lodgeAuto.bump(); };
$('roomPrev').onclick = () => stepRoom(-1);
$('roomNext').onclick = () => stepRoom(1);
swipe($('view'), stepRoom);
const lodgeAuto = autoCycle($('lodge'), 2800, () => { if (room >= 0) drawRoom(wrap(room + 1, ROOMS.length), 1); }, [$('posts'), $('view').querySelector('.arrows')]);

/* ---------- 7 pfp studio ----------
   at: centre x and top y of the character in its picture, then scale and top y on the 1024 canvas.
   Every scale is big enough to run the body past the bottom edge, so no cut line shows. */
const S = 1024;
const GEAR = [
  ['Crown', 'crown', [440, 73, 1.32, 82]],
  ['Angel wings', 'angel-wings', [452, 130, 1.68, 236]],
  ['Dragon wings', 'dragon-wings', [462, 164, 1.72, 262]],
  ['Crown + Wings', 'crown-angel-wings', [452, 148, 1.66, 240]],
  ['Headphones + Dragon', 'headphones-dragon-wings', [424, 189, 1.72, 262]],
  ['Headphones + Shades', 'headphones-prism-shades', [440, 122, 1.46, 92]],
  ['Captain Crown + Chain', 'captain-crown-chain', [470, 125, 1.66, 152]],
  ['Gold chain', 'gold-chain', [440, 53, 1.36, 84]],
  ['Headphones', 'headphones', [440, 151, 1.44, 104]],
  ['Prism shades', 'prism-shades', [440, 174, 1.48, 112]],
  ['Round shades', 'round-shades', [440, 174, 1.48, 112]],
  ['Star shades', 'star-shades', [440, 174, 1.48, 112]],
  ['Volleyball pendant', 'volleyball-pendant', [440, 53, 1.42, 84]],
  ['Blue Jersey', 'blue-front', [440, 73, 1.54, 100]],
  ['Red Jersey', 'red-front', [440, 73, 1.54, 100]],
  ['Wave', 'latest-model-wave', [478, 92, 1.24, 158]],
];
const poly = (c, color, ...pts) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
const fillAll = (c, color) => { c.fillStyle = color; c.fillRect(0, 0, S, S); };
/* A spiky impact star */
function star(c, color, x, y, r, n, seed, dip = .55) {
  const k = seeded(seed), pts = [];
  for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? r * dip * (.8 + k() * .3) : r * (.72 + k() * .5); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  poly(c, color, ...pts);
}
/* edge: the colour of the thick line drawn round the character on this backdrop */
const DROPS = [
  { name: 'Shonen Orange Slash', short: 'Orange Slash', edge: '#F6ECDC', draw(c) {
    fillAll(c, '#FA7921');
    poly(c, '#FAA823', [0, 0], [560, 0], [0, 720]);
    halftone(c, S, S, 34, '#C93F00', (u, v) => u * .9 + v * .9 - .98);
    poly(c, '#0E1014', [-40, 900], [1064, 250], [1064, 520], [-40, 1100]);
    poly(c, '#F6ECDC', [-40, 838], [1064, 188], [1064, 218], [-40, 872]);
    poly(c, '#E0261F', [-40, 940], [1064, 300], [1064, 336], [-40, 1000]);
    poly(c, '#F6ECDC', [560, 0], [596, 0], [0, 768], [0, 720]);
  } },
  { name: 'Moonfall Midnight', short: 'Moonfall', edge: '#F6ECDC', draw(c) {
    const r = seeded(21);
    fillAll(c, '#1C1650');
    poly(c, '#2A2175', [0, 0], [S, 0], [S, 300], [0, 640]);
    for (let i = 0; i < 46; i++) { const x = r() * S, y = r() * 700, q = 3 + r() * 9; poly(c, '#F6ECDC', [x, y - q * 1.6], [x + q * .5, y], [x, y + q * 1.6], [x - q * .5, y]); }
    c.fillStyle = '#F6ECDC'; c.beginPath(); c.arc(590, 400, 372, 0, 7); c.fill();
    c.save(); c.beginPath(); c.arc(590, 400, 372, 0, 7); c.clip(); halftone(c, S, S, 26, '#D9C6A8', (u, v) => u * .8 + v * 1.5 - 1.05); c.restore();
    poly(c, '#3C2F96', [0, 700], [230, 540], [420, 760], [660, 600], [1024, 800], [1024, 1024], [0, 1024]);
    poly(c, '#120E36', [0, 860], [180, 760], [420, 900], [760, 740], [1024, 900], [1024, 1024], [0, 1024]);
    for (let i = 0; i < 34; i++) { const x = r() * S, y = r() * S, a = r() * 6, q = 12 + r() * 16; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = i % 3 ? '#FF9EC6' : '#FF6FA8'; c.beginPath(); c.moveTo(-q, 0); c.quadraticCurveTo(0, -q, q, 0); c.quadraticCurveTo(0, q * .55, -q, 0); c.fill(); c.restore(); }
  } },
  { name: 'Harbor Blue', short: 'Harbor Blue', edge: '#F6ECDC', draw(c) {
    fillAll(c, '#37B3F2');
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = a + Math.PI / 12; poly(c, '#7FD2FA', [512, 470], [512 + Math.cos(a) * 1500, 470 + Math.sin(a) * 1500], [512 + Math.cos(b) * 1500, 470 + Math.sin(b) * 1500]); }
    for (let j = 0; j < 7; j++) for (let i = -1; i < 7; i++) {
      const x = i * 176 + (j % 2 ? 88 : 0) + 40, y = 690 + j * 58;
      [['#F6ECDC', 96], ['#123A9C', 86], ['#F6ECDC', 62], ['#2F5BFF', 52], ['#F6ECDC', 28], ['#123A9C', 18]].forEach(([k, q]) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); });
    }
  } },
  { name: 'Crimson Finisher', short: 'Crimson', edge: '#F6ECDC', draw(c) {
    fillAll(c, '#A80F12');
    focusLines(c, S, S, { hole: .3, color: '#0E1014', n: 90, seed: 5, fat: 2.6, y: .46 });
    star(c, '#0E1014', 512, 470, 560, 19, 12);
    star(c, '#E0261F', 512, 470, 500, 19, 12);
    star(c, '#FA7921', 512, 470, 390, 19, 12);
    star(c, '#FAA823', 512, 470, 290, 19, 12);
  } },
  { name: 'Manga Halftone', short: 'Halftone', edge: '#FFFFFF', draw(c) {
    fillAll(c, '#F6ECDC');
    halftone(c, S, S, 30, '#0E1014', (u, v) => Math.hypot(u - .5, v - .45) * 1.75 - .36);
    poly(c, '#0E1014', [0, 0], [300, 0], [0, 210]);
    poly(c, '#E0261F', [328, 0], [372, 0], [0, 262], [0, 231]);
    poly(c, '#0E1014', [1024, 1024], [700, 1024], [1024, 800]);
    poly(c, '#E0261F', [672, 1024], [628, 1024], [1024, 748], [1024, 779]);
  } },
  { name: 'Speedlines Dark', short: 'Speedlines', edge: '#FA7921', draw(c) {
    fillAll(c, '#0E1014');
    focusLines(c, S, S, { hole: .5, color: '#F6ECDC', n: 170, seed: 9, fat: 1.25, y: .46 });
    focusLines(c, S, S, { hole: .72, color: '#FA7921', n: 34, seed: 31, fat: 1.7, y: .46 });
  } },
];
const STAMPS = ['None', 'ACED!', 'Stripe'];
const look = { gear: 0, drop: 0, stamp: 0, place: 0, shape: 0 };
const pics = GEAR.map(([, f]) => el('img', { src: `assets/gear/${f}.webp`, alt: '' }));
const aced = el('img', { src: 'assets/cutouts/aced-gold.webp', alt: '' });
const layer = () => el('canvas', { width: S, height: S });
const dropArt = [], bodyArt = [];
function backdrop(i) {
  if (!dropArt[i]) { dropArt[i] = layer(); DROPS[i].draw(dropArt[i].getContext('2d')); }
  return dropArt[i];
}
/* The character with a thick ink line, then a second line in the backdrop's edge colour. */
function body(g, edge) {
  const key = g + edge;
  if (bodyArt[key]) return bodyArt[key];
  const [cx, top, k, y] = GEAR[g][2], img = pics[g], base = layer(), b = base.getContext('2d');
  const H = S + 240, tall = el('canvas', { width: S, height: H }), t = tall.getContext('2d');
  if (!img.naturalWidth || !img.naturalHeight) return tall;
  base.height = H;
  b.imageSmoothingQuality = 'high';
  b.drawImage(img, 512 - cx * k, y - top * k, img.naturalWidth * k, img.naturalHeight * k);
  const flat = color => { const f = el('canvas', { width: S, height: H }), c = f.getContext('2d'); c.drawImage(base, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, S, H); return f; };
  const ringed = (f, r, n) => { for (let a = 0; a < n; a++) t.drawImage(f, Math.cos(a / n * Math.PI * 2) * r, Math.sin(a / n * Math.PI * 2) * r); };
  ringed(flat(edge), 19, 16);
  ringed(flat('#0E1014'), 8, 12);
  t.drawImage(base, 0, 0);
  const keys = Object.keys(bodyArt);
  if (keys.length > 8) delete bodyArt[keys[0]];
  return bodyArt[key] = tall;
}
function stamp(c, kind, place, slide = 0) {
  if (!kind) return;
  c.save();
  if (kind === 1) {
    const w = 640, h = w * 291 / 946;
    c.translate(512 + slide, place ? 838 : 168);
    c.drawImage(aced, -w / 2, -h / 2, w, h);
  } else {
    c.translate(512 + slide, place ? 838 : 178);
    c.rotate(-.09);
    c.fillStyle = '#F6ECDC'; c.fillRect(-900, -84, 1800, 168);
    c.fillStyle = '#FA7921'; c.fillRect(-900, -74, 1800, 148);
    c.fillStyle = '#0E1014'; c.fillRect(-900, -58, 1800, 116);
    c.transform(1, 0, -.14, 1, 0, 0);
    c.font = '96px Anton'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#F6ECDC';
    c.fillText('NEO VOLLEYBALL', 0, 41);
    c.fillStyle = '#FA7921';
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) c.fillRect(s * (330 + i * 34) - 9, -30, 18, 60);
  }
  c.restore();
}
/* t runs 0 to 1. from is the look being replaced. The export calls this with t at 1. */
function compose(c, L, t = 1, from = null) {
  const go = 1 - Math.pow(1 - t, 4), room = l => l.stamp && !l.place ? 116 : 0;
  c.clearRect(0, 0, S, S);
  if (from && from.drop !== L.drop && t < 1) {
    c.drawImage(backdrop(from.drop), 0, 0);
    const x = -300 + go * 1700;
    c.save(); c.beginPath(); c.moveTo(-400, 0); c.lineTo(x, 0); c.lineTo(x - 300, S); c.lineTo(-700, S); c.closePath(); c.clip();
    c.drawImage(backdrop(L.drop), 0, 0); c.restore();
    poly(c, '#0E1014', [x, 0], [x + 46, 0], [x - 254, S], [x - 300, S]);
  } else c.drawImage(backdrop(L.drop), 0, 0);
  const fresh = from && from.gear !== L.gear ? (1 - go) * 1100 : 0, a = from ? room(from) : room(L);
  c.drawImage(body(L.gear, DROPS[L.drop].edge), fresh, a + (room(L) - a) * go);
  const newStamp = from && (from.stamp !== L.stamp || from.place !== L.place);
  stamp(c, L.stamp, L.place, newStamp ? (go - 1) * 1100 : 0);
}
const glass = $('pfpCanvas').getContext('2d'), mini = $('pfpMini').getContext('2d');
mini.imageSmoothingQuality = 'high';
function show(L, t, from) {
  compose(glass, L, t, from);
  mini.drawImage($('pfpCanvas'), 0, 0, 112, 112);
}
let shown = null, artReady = false;
async function drawPfp(change = {}) {
  const from = shown && { ...shown };
  Object.assign(look, change);
  shown = { ...look };
  gearTabs.set(look.gear); dropTabs.set(look.drop); stampTabs.set(look.stamp); placeTabs.set(look.place); shapeTabs.set(look.shape);
  $('places').classList.toggle('off', !look.stamp);
  placeTabs.btns.forEach(b => { b.disabled = !look.stamp; });
  $('glass').classList.toggle('round', !!look.shape);
  $('pfpNow').textContent = GEAR[look.gear][0];
  $('pfpCanvas').setAttribute('aria-label', `Your PFP: ${GEAR[look.gear][0]} on ${DROPS[look.drop].name}`);
  const live = turn(glass), L = { ...look };
  await Promise.all([ready(pics[L.gear]), L.stamp === 1 ? ready(aced) : 0, (document.fonts && document.fonts.load ? document.fonts.load('96px Anton').catch(() => {}) : 0)]);
  if (!live()) return;
  artReady = true;
  if (!from || calm.matches) return show(L);
  body(L.gear, DROPS[L.drop].edge);
  const t0 = performance.now();
  (function step(now) {
    if (!live()) return;
    const t = Math.min(1, Math.max(0, now - t0) / 560);
    show(L, t, from);
    if (t < 1) requestAnimationFrame(step);
  })(t0);
}
/* Small pictures reuse the big ones: 'at' says where the character is. */
const gearTabs = group($('gears'), GEAR, ([name, f, [cx, top, k]], i) => {
  const wave = f === 'latest-model-wave', w = wave ? 1024 : 880, z = (k > 1.6 ? 1.42 : k > 1.3 ? 1.5 : 1.3) * (wave ? 1.16 : 1);
  return el('button', { 'aria-label': name }, el('span', { className: 'face' }, el('span', { className: 'pic' }, el('span', { className: 'un' }, el('img', { src: `assets/gear/${f}.webp`, alt: '', decoding: 'async', style: { width: z * 100 + '%', left: 50 - cx / w * z * 100 + '%', top: 8 - top / w * z * 100 + '%' } }))),
    el('span', { className: 'nm' }, el('span', {}, name.replace('Headphones', 'Phones').replace('Captain Crown + Chain', 'Captain').replace('Volleyball pendant', 'Pendant')))));
}, i => drawPfp({ gear: i }), 'frame');
const dropTabs = group($('drops'), DROPS, d => el('button', { 'aria-label': d.name }, el('span', { className: 'face' }, el('span', { className: 'pic' }, el('canvas', { width: 300, height: 220 })), el('span', { className: 'nm' }, el('span', {}, d.short)))), i => drawPfp({ drop: i }), 'frame');
const stampTabs = group($('stamps'), STAMPS, segBtn, i => drawPfp({ stamp: i }));
const placeTabs = group($('places'), ['Top', 'Bottom'], segBtn, i => drawPfp({ place: i }));
const shapeTabs = group($('shapes'), ['Square', 'Circle'], segBtn, i => drawPfp({ shape: i }));
look.place = 1;
$('dice').onclick = () => {
  const other = (n, cur) => (cur + 1 + Math.floor(Math.random() * (n - 1))) % n;
  drawPfp({ gear: other(GEAR.length, look.gear), drop: other(DROPS.length, look.drop), stamp: Math.floor(Math.random() * 3), place: Math.floor(Math.random() * 2) });
};
/* Drawn fresh at full size, so a download in the middle of a transition is still finished art. */
async function pfpBlob() {
  await Promise.all([ready(pics[look.gear]), ready(aced), document.fonts.load('96px Anton')]);
  const out = layer();
  compose(out.getContext('2d'), look);
  return new Promise((yes, no) => out.toBlob(b => b ? yes(b) : no(new Error('empty picture')), 'image/png'));
}
const saveText = $('save').querySelector('.face>span');
$('save').onclick = async () => {
  try {
    const url = URL.createObjectURL(await pfpBlob()), a = el('a', { href: url, download: 'neo-volleyball-pfp.png' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    saveText.textContent = 'Saved';
  } catch { saveText.textContent = 'Try again'; }
  const live = turn(saveText);
  await wait(1800);
  if (live()) saveText.textContent = 'Download PNG';
};

/* ---------- 8 page ---------- */
const reveal = n => { n.classList.add('in'); setTimeout(() => n.classList.add('done'), 1300); };
if (typeof IntersectionObserver === 'function') {
  const seen = new IntersectionObserver(l => l.forEach(e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    reveal(e.target);
  }), { threshold: .05 });
  $$('[data-watch]').forEach(n => seen.observe(n));
} else $$('[data-watch]').forEach(reveal);
/* Safety net: never leave any heading clipped invisible on quirky browsers. */
setTimeout(() => $$('[data-watch]').forEach(n => { if (!n.classList.contains('in')) reveal(n); }), 1800);

const links = $$('#links a');
/* One marker slides along the nav to the section on screen, and folds away over the hero and the end. */
const markNav = () => {
  const a = links.find(n => n.classList.contains('on')), m = $('ind');
  if (a) { if (!m.classList.contains('go')) { m.style.transition = 'clip-path .4s ' + IN; } m.style.width = a.offsetWidth + 'px'; m.style.transform = `translateX(${a.offsetLeft}px) skewX(-10deg)`; m.offsetWidth; m.style.transition = ''; }
  m.classList.toggle('go', !!a);
};
if (typeof IntersectionObserver === 'function') {
  const here = new IntersectionObserver(l => l.forEach(e => links.forEach(a => { if (a.hash === '#' + e.target.id) a.classList.toggle('on', e.isIntersecting); markNav(); })), { rootMargin: '-50% 0px -49% 0px' });
  links.forEach(a => here.observe(document.querySelector(a.hash)));
}

const shutMenu = () => { $('links').classList.remove('open'); $('menu').setAttribute('aria-expanded', 'false'); };
$('menu').onclick = () => $('menu').setAttribute('aria-expanded', String($('links').classList.toggle('open')));
addEventListener('keydown', e => { if (e.key === 'Escape') shutMenu(); });

/* In-page links use a speed cut: bars cover the screen, the page jumps, the bars leave. */
$$('a[href^="#"]').forEach(a => a.addEventListener('click', async e => {
  e.preventDefault();
  shutMenu();
  const cut = a.hash === '#arenas' ? document.documentElement.clientWidth * .05 + 13 : 0;
  const top = a.hash === '#top' ? 0 : document.querySelector(a.hash).getBoundingClientRect().top + scrollY + cut - $('nav').offsetHeight;
  const live = turn(document), box = $('speedcut'), bars = [...box.children];
  history.replaceState(null, '', a.hash === '#top' ? ' ' : a.hash);
  if (calm.matches) return scrollTo(0, top);
  box.style.visibility = 'visible';
  const T = x => `translateX(${x}%) skewX(-10deg)`;
  await Promise.all(bars.map((b, i) => anim(b, { transform: [T(-110), T(0)] }, 230, OUT, { delay: i * 45, fill: 'both' })));
  scrollTo(0, top);
  if (!live()) return;
  await Promise.all(bars.map((b, i) => anim(b, { transform: [T(0), T(110)] }, 480, IN, { delay: (2 - i) * 55, fill: 'both' })));
  if (live()) box.style.visibility = '';
}));

/* popup */
const soon = $('soon');
$$('[data-soon]').forEach(b => b.onclick = () => { if (typeof soon.showModal === 'function') soon.showModal(); else soon.setAttribute('open', ''); anim(soon, { clipPath: ['polygon(-10% -10%,-10% -10%,-30% 115%,-30% 115%)', 'polygon(-10% -10%,140% -10%,120% 115%,-30% 115%)'], transform: ['translateX(-60px)', 'none'] }, 480); });
const shutSoon = () => anim(soon, { clipPath: ['polygon(-10% -10%,140% -10%,120% 115%,-10% 115%)', 'polygon(140% -10%,140% -10%,120% 115%,120% 115%)'] }, 190, OUT).then(() => { if (typeof soon.close === 'function') soon.close(); else soon.removeAttribute('open'); });
$('soonX').onclick = shutSoon;
soon.addEventListener('cancel', e => { e.preventDefault(); shutSoon(); });
soon.addEventListener('click', e => { if (e.target === soon) shutSoon(); });

/* The hero ape leans with the mouse, slowly, and settles back. */
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !calm.matches) {
  const ape = $('heroApe').firstElementChild;
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
  const run = () => {
    x += (tx - x) * .08; y += (ty - y) * .08;
    ape.style.transform = `translate(${x * -16}px,${y * -10}px)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .002 ? requestAnimationFrame(run) : 0;
  };
  $('top').firstElementChild.addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; raf = raf || requestAnimationFrame(run); });
}

/* Initialize all sections immediately so blocked fonts or lazy IntersectionObservers can never leave a section blank. */
[
  () => showClip(0),
  () => drawArena(0, cam),
  () => drawBall(0),
  () => drawRoom(0),
  () => {
    $$('#drops canvas').forEach((c, i) => c.getContext('2d').drawImage(backdrop(i), 0, 110, S, S * 220 / 300, 0, 0, 300, 220));
    drawPfp();
  },
  () => $$('canvas[data-lines],canvas[data-tone]').forEach(paint),
].forEach(fn => { try { fn(); } catch (err) { console.error(err); } });

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    if (arena >= 0) { layPanels(); fitArena(); }
    if (ball >= 0) fitBall();
    if (artReady) drawPfp();
  }).catch(() => {});
}
let sizing;
addEventListener('resize', () => { clearTimeout(sizing); sizing = setTimeout(() => {
  markNav();
  if (arena >= 0) { layPanels(); fitArena(); }
  if (ball >= 0) fitBall();
}, 80); });
