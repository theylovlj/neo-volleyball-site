'use strict';
/* Neo Volleyball. No dependencies.
   1 helpers   2 sliding groups   3 picture wipes   4 pointer drift   5 buttons   6 rise text and reveals
   7 clips   8 arenas   9 balls   10 lodge   11 moves and gear   12 popup   13 nav   14 start */

/* ---------- 1 helpers ---------- */
const KIT = './assets/';
const kit = p => encodeURI(KIT + p);
const $ = id => document.getElementById(id);
const slug = s => s.toLowerCase().replace(/ /g, '-');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const wrapTo = (i, n) => (i + n) % n;

const IN = 'cubic-bezier(.16,1,.3,1)';      // arrive fast, brake to a stop
const OUT = 'cubic-bezier(.5,0,1,.7)';      // leave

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
function icon(id) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  u.setAttribute('href', '#' + id);
  s.setAttribute('aria-hidden', 'true');
  s.append(u);
  return s;
}
/* Resolves when the animation ends, is cancelled, or motion is off. */
function anim(node, frames, ms, easing = IN, more = {}) {
  if (calm.matches) return Promise.resolve();
  return node.animate(frames, { duration: ms, easing, ...more }).finished.catch(() => {});
}
const ready = img => Promise.race([img.decode().catch(() => {}), wait(2500)]);

/* ---------- 2 sliding groups ----------
   A row or column of buttons with one slider that glides to the chosen one.
   glide: 'bar' (thin line), 'frame' (outline) or 'copy' (solid, carries its own flipped labels). */
const groups = [];
function group(box, items, { make, pick, glide, spot = b => b }) {
  const g = { cur: 0, set };
  const btns = g.btns = items.map((it, i) => {
    const b = make(it, i);
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => pick(i));
    box.append(b);
    return b;
  });
  let ind, copy;
  if (glide) {
    ind = el('span', { className: 'glide ' + glide, 'aria-hidden': 'true' });
    if (glide === 'copy') {
      copy = el('span', { className: 'copy' }, ...btns.map(b => {
        const c = el('span', { className: b.className });
        c.append(...[...b.childNodes].map(n => n.cloneNode(true)));
        return c;
      }));
      ind.append(copy);
    }
    box.append(ind);
    new ResizeObserver(() => place(true)).observe(box);
    groups.push(() => place(true));
  }
  function place(snap) {
    const a = box.getBoundingClientRect(), t = spot(btns[g.cur]).getBoundingClientRect();
    if (!a.width) return;
    const x = t.left - a.left - box.clientLeft, y = t.top - a.top - box.clientTop;
    ind.classList.toggle('snap', !!snap);
    ind.style.width = t.width + 'px';
    if (glide !== 'bar') ind.style.height = t.height + 'px';
    ind.style.transform = `translate(${x}px,${y}px)`;
    if (copy) {
      copy.style.width = box.clientWidth + 'px';
      copy.style.height = box.clientHeight + 'px';
      copy.style.transform = `translate(${-x}px,${-y}px)`;
    }
    if (snap) { ind.offsetWidth; ind.classList.remove('snap'); }
  }
  function set(i) {
    g.cur = i;
    btns.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    if (ind) place(false);
  }
  box.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const at = btns.indexOf(e.target.closest('button'));
    if (!d || at < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const to = wrapTo(at + d, btns.length);
    btns[to].focus({ preventScroll: true });
    pick(to);
  });
  return g;
}

/* ---------- 3 picture wipes ----------
   The new picture is uncovered on top of the old one by a solid edge, and both slide a little the same way.
   A newer click always wins. */
const turns = new WeakMap();
const cover = { x: { 1: 'inset(0 0 0 100%)', '-1': 'inset(0 100% 0 0)' }, y: { 1: 'inset(100% 0 0 0)', '-1': 'inset(0 0 100% 0)' } };
async function wipe(box, node, { dir = 1, axis = 'x', ms = 720, blade = true, delay = 0 } = {}) {
  const id = (turns.get(box) || 0) + 1;
  turns.set(box, id);
  const img = node.querySelector('img');
  if (img) await ready(img);
  if (turns.get(box) !== id) return;
  const old = [...box.children].filter(n => !n.classList.contains('blade'));
  box.querySelectorAll(':scope>.blade').forEach(b => b.remove());
  box.append(node);
  if (!old.length || calm.matches) return old.forEach(n => n.remove());
  const T = axis === 'x' ? 'translateX' : 'translateY', more = { delay, fill: 'backwards' };
  const run = [anim(node, { clipPath: [cover[axis][dir], 'inset(0)'] }, ms, IN, more)];
  const inner = node.firstElementChild;
  if (inner && !node.classList.contains('crop')) run.push(anim(inner, { transform: [`${T}(${dir * 9}%)`, 'none'] }, ms, IN, more));
  old.forEach(o => anim(o, { transform: ['none', `${T}(${dir * -5}%)`] }, ms, IN, { ...more, fill: 'both' }));
  if (blade) {
    const b = el('span', { className: 'blade' + (axis === 'y' ? ' flat' : '') });
    const size = axis === 'x' ? box.clientWidth : box.clientHeight;
    box.append(b);
    run.push(anim(b, { transform: dir > 0 ? [`${T}(${size}px)`, `${T}(-14px)`] : [`${T}(-10px)`, `${T}(${size + 4}px)`] }, ms, IN, more).then(() => b.remove()));
  }
  await Promise.all(run);
  old.forEach(n => n.remove());
}
const shot = (src, alt = '') => el('span', { className: 'shot' }, el('img', { src, alt }));

/* Words leave upwards, the new ones rise from under the same line. */
async function swapText(node, text) {
  if (node.textContent === text) return;
  const id = (turns.get(node) || 0) + 1;
  turns.set(node, id);
  if (node.textContent) await anim(node, { transform: 'translateY(-110%)' }, 110, OUT, { fill: 'forwards' });
  if (turns.get(node) !== id) return;
  node.textContent = text;
  node.getAnimations().forEach(a => a.cancel());
  anim(node, { transform: ['translateY(110%)', 'none'] }, 420);
}

/* ---------- 4 pointer drift ----------
   Follows the mouse with a lag and settles back to zero when it leaves. x and y run from -1 to 1. */
const canHover = matchMedia('(hover:hover) and (pointer:fine)');
function drift(area, paint) {
  let tx = 0, ty = 0, x = 0, y = 0, raf = 0, last = 0;
  function run(now) {
    const k = 1 - Math.exp(-Math.min(50, now - last) / 110);
    last = now;
    x += (tx - x) * k; y += (ty - y) * k;
    const going = Math.abs(tx - x) + Math.abs(ty - y) > .002;
    if (!going) { x = tx; y = ty; }
    paint(x, y);
    raf = going ? requestAnimationFrame(run) : 0;
  }
  const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
  area.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || calm.matches || !canHover.matches) return;
    const r = area.getBoundingClientRect();
    tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
    ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
    go();
  });
  area.addEventListener('pointerleave', () => { tx = ty = 0; go(); });
  return () => paint(x, y);
}
function swipe(area, step) {
  let sx = 0, sy = 0;
  area.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  area.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });
}

/* ---------- 5 buttons ----------
   The page holds plain buttons. This adds the moving layers. */
document.querySelectorAll('.btn').forEach(b => {
  const text = b.textContent.trim();
  const face = el('span', { className: 'face' });
  if (b.classList.contains('btn-main')) {
    face.append(
      el('span', { className: 'slot' }, el('span', {}, text), el('span', { 'aria-hidden': 'true' }, text)),
      ...(b.dataset.soon ? [el('span', { className: 'slot ico', 'aria-hidden': 'true' }, el('span', {}, icon('i-arrow')), el('span', {}, icon('i-arrow')))] : []));
  } else {
    face.append(icon('i-discord'), el('span', {}, text),
      el('span', { className: 'fill', 'aria-hidden': 'true' }, icon('i-discord'), el('span', {}, text)));
  }
  b.setAttribute('aria-label', text);
  b.replaceChildren(face);
});

/* ---------- 6 rise text and reveals ---------- */
const pen = document.createElement('canvas').getContext('2d');
/* Letters in their own boxes lose their kerning, so it is measured and put back. */
function splitRise(node) {
  if (node.classList.contains('split')) return;
  const text = node.textContent.trim();
  const target = node.matches('h2') ? el('span', { 'aria-hidden': 'true' }) : node;
  if (target !== node) { node.setAttribute('aria-label', text); node.replaceChildren(target); }
  pen.font = '200px Anton';
  const w = s => pen.measureText(s).width;
  let i = 0;
  const parts = text.split(' ').map(word => {
    const up = word.toUpperCase();
    return el('span', { className: 'rise-word' }, ...[...word].map((c, n) => {
      const kern = n ? (w(up[n - 1] + up[n]) - w(up[n - 1]) - w(up[n])) / 200 : 0;
      return el('span', { style: { '--i': i++, 'margin-left': kern.toFixed(4) + 'em' } }, c);
    }));
  });
  target.replaceChildren(...parts.flatMap((p, n) => n ? [' ', p] : [p]));
  node.classList.add('split');
}
/* Finds the lines the browser chose, then puts each one behind its own edge. */
function splitLines(node) {
  if (node.classList.contains('split')) return;
  const html = node.innerHTML, words = node.textContent.trim().split(/[ \n]+/);
  node.replaceChildren(...words.flatMap(w => [el('span', {}, w), ' ']));
  const lines = [];
  let top = null;
  for (const s of [...node.children]) {
    if (top === null || Math.abs(s.offsetTop - top) > 4) { lines.push([]); top = s.offsetTop; }
    lines.at(-1).push(s.textContent);
  }
  node.replaceChildren(...lines.map((l, i) => el('span', { className: 'line' }, el('span', { style: { '--i': i } }, l.join(' ') + ' '))));
  node.classList.add('split');
  node.whole = html;       // put back afterwards so the text can wrap again
}
const PARTS = '[data-rise],[data-wipe],[data-up],[data-lines]';
function reveal(box) {
  if (box.classList.contains('in')) return;
  const parts = [...box.querySelectorAll(PARTS)];
  if (box.matches(PARTS)) parts.push(box);
  box.offsetWidth;
  [box, ...parts].forEach(n => n.classList.add('in'));
  setTimeout(() => [box, ...parts].forEach(n => {
    n.classList.add('done');
    if (n.whole) n.innerHTML = n.whole;
  }), 2400);
}
const watched = new Set(document.querySelectorAll('[data-watch]'));
const seen = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) show(e.target); }), { threshold: .12 });
function show(box) { watched.delete(box); seen.unobserve(box); reveal(box); }
/* Safety net: anything on screen, or already scrolled past, is shown even if the observer missed it. */
function sweep() { for (const b of watched) if (b.getBoundingClientRect().top < innerHeight * .8) show(b); }

/* ---------- 7 clips ----------
   Each clip has its label in a different place, so each has its own region.
   from: where it first starts. end: where it loops. */
const CLIPS = [
  { name: 'Spike', file: 'spike-replay.mp4', sw: 1280, sh: 912, x: 5, y: 0, w: 1269.3, h: 714, from: 10.45 },
  { name: 'Finisher', file: 'finisher-midnight-snatch.mp4', sw: 1280, sh: 720, x: 73, y: 0, w: 1134.2, h: 638, from: 0, end: 9.7 },
  { name: 'Signature balls', file: 'signature-balls-replay.mp4', sw: 1600, sh: 900, x: 110, y: 124, w: 1379.6, h: 776, from: 2.9 },
];
const crop = (c, node) => {
  node.className = 'src';
  for (const [k, v] of Object.entries({ sw: c.sw, sh: c.sh, x: c.x, y: c.y, w: c.w, h: c.h })) node.style.setProperty('--' + k, v);
  return el('span', { className: 'shot' }, el('span', { className: 'crop' }, node));
};
let clip = -1, wantPlay = !calm.matches, sound = false, reelSeen = true, reelTurn = 0;
const vids = CLIPS.map(c => {
  const v = el('video', { muted: true, playsInline: true, preload: 'none', loop: !c.end, 'aria-label': c.name + ' gameplay clip' });
  v.setAttribute('muted', '');
  v.setAttribute('playsinline', '');
  const box = crop(c, v);
  $('reel').append(box);
  return { v, box, bar: el('i') };
});
const clipTabs = group($('clips'), CLIPS, {
  make: (c, i) => el('button', { className: 'cell d', style: { '--n': i } }, vids[i].bar, el('span', {}, c.name)),
  pick: i => { wantPlay = true; play(i); },
});
function load(i) { if (!vids[i].v.src) vids[i].v.src = kit('08 Gameplay/' + CLIPS[i].file) + '#t=' + CLIPS[i].from; }
function play(i) {
  const c = CLIPS[i], { v, box } = vids[i];
  if (i !== clip) {
    const was = clip, dir = i > was ? 1 : -1, id = ++reelTurn;
    clip = i;
    clipTabs.set(i);
    if (v.src) v.currentTime = c.from; else load(i);
    v.muted = !sound;
    if (was < 0) box.classList.add('on');
    else {
      const old = vids[was];
      old.v.pause();
      old.bar.style.transformOrigin = 'right';
      const from = old.bar.style.transform || 'scaleX(0)';
      old.bar.style.transform = 'scaleX(0)';
      anim(old.bar, { transform: [from, 'scaleX(0)'] }, 140, OUT).then(() => { old.bar.style.transformOrigin = ''; });
      vids.forEach(o => { o.box.classList.toggle('under', o === old); if (o !== old) o.box.classList.remove('on'); });
      old.box.classList.remove('on');
      const framed = v.readyState >= 2 && !v.seeking ? Promise.resolve() : new Promise(r => { v.addEventListener('loadeddata', r, { once: true }); v.addEventListener('seeked', r, { once: true }); });
      Promise.race([framed, wait(900)]).then(async () => {
        if (id !== reelTurn) return;
        box.classList.remove('under');
        box.classList.add('on');
        const size = $('reel').clientWidth, blade = el('span', { className: 'blade' });
        $('reel').append(blade);
        anim(blade, { transform: dir > 0 ? [`translateX(${size}px)`, 'translateX(-14px)'] : ['translateX(-10px)', `translateX(${size + 4}px)`] }, 720).then(() => blade.remove());
        anim(box.firstElementChild, { transform: [`translateX(${dir * 9}%)`, 'none'] }, 720);
        await anim(box, { clipPath: [cover.x[dir], 'inset(0)'] }, 720);
        if (id === reelTurn) old.box.classList.remove('under');
      });
    }
  }
  if (wantPlay && reelSeen) v.play().catch(() => {});
  else v.preload = 'auto';
  mark();
}
function mark() {
  $('toggle').classList.toggle('paused', !wantPlay);
  $('toggle').setAttribute('aria-label', wantPlay ? 'Pause clip' : 'Play clip');
  $('sound').setAttribute('aria-pressed', String(sound));
  $('sound').setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on');
}
$('toggle').onclick = () => {
  wantPlay = !wantPlay;
  if (wantPlay) play(clip); else { vids[clip].v.pause(); mark(); }
};
$('sound').onclick = () => { sound = !sound; vids[clip].v.muted = !sound; mark(); };
new IntersectionObserver(([e]) => {
  reelSeen = e.isIntersecting;
  if (clip < 0) return;
  if (!reelSeen) vids[clip].v.pause(); else if (wantPlay) play(clip);
}).observe($('reel'));
(function tick() {
  if (clip >= 0 && reelSeen) {
    const { v, bar } = vids[clip], c = CLIPS[clip], len = c.end || v.duration;
    if (c.end && v.currentTime >= c.end) v.currentTime = 0;
    /* measured from where the clip started, so the line always begins empty */
    if (len) bar.style.transform = `scaleX(${Math.min(1, wrapTo(v.currentTime - c.from, len) / len).toFixed(4)})`;
  }
  requestAnimationFrame(tick);
})();

/* ---------- 8 arenas ---------- */
const ARENAS = ['Beacon Harbor', 'Moonfall Sanctuary', 'Observatory Valley'];
const CAMS = [['Wide', 'wide'], ['Overview', 'overview'], ['Endline', 'endline'], ['Court north', 'court-north']];
let arena = 0, cam = 1;
const camSrc = (a, c) => kit(`03 Arenas/${ARENAS[a]}/${CAMS[c][1]}.png`);
const arenaTabs = group($('arenaTabs'), ARENAS, { glide: 'copy', make: a => el('button', { className: 'tab' }, el('span', {}, a)), pick: i => drawArena(i, cam) });
const camTabs = group($('camRail'), CAMS, {
  glide: 'frame',
  make: ([name]) => el('button', { className: 'cam' }, el('span', { className: 'lift' }, el('span', { className: 'shot thumbs' }), el('b', {}, name))),
  pick: i => drawArena(arena, i),
});
function drawArena(a, c, first) {
  if (!first && a === arena && c === cam) return;
  const swap = first || a !== arena, dir = swap ? (a > arena ? 1 : -1) : (c > cam ? 1 : -1);
  arena = a; cam = c;
  arenaTabs.set(a);
  camTabs.set(c);
  if (swap) camTabs.btns.forEach((b, i) => wipe(b.querySelector('.thumbs'), shot(camSrc(a, i)), { dir, blade: false, delay: i * 45 }));
  wipe($('arenaScreen').firstElementChild, shot(camSrc(a, c), `${ARENAS[a]}, ${CAMS[c][0].toLowerCase()} camera`), { dir, axis: swap || innerWidth < 1100 ? 'x' : 'y' });
}
const look = screen => drift(screen, (x, y) => { screen.firstElementChild.style.transform = `translate(${x * -1.6}%,${y * -1.6}%) scale(1.04)`; });
look($('arenaScreen'));
swipe($('arenaScreen'), d => drawArena(arena, wrapTo(cam + d, CAMS.length)));

/* ---------- 9 balls ----------
   bx by br: centre and radius of the ball inside its close-up. mid: where the ball is across the match still. */
const BALLS = [
  { name: 'Black Wick', bx: .498, by: .492, br: .396, mid: 800, tint: '#E8412F' },
  { name: 'Crown Flash', bx: .500, by: .501, br: .416, mid: 800, tint: '#5C9DF7' },
  { name: 'Doomseed', bx: .499, by: .483, br: .416, mid: 820, tint: '#FFD044' },
  { name: 'Drill Lance', bx: .505, by: .500, br: .380, mid: 770, tint: '#A4DC2C' },
  { name: 'Dune Clasp', bx: .497, by: .500, br: .420, mid: 560, tint: '#E0552F' },
  { name: 'Spiral Drive', bx: .500, by: .500, br: .406, mid: 800, tint: '#FAA823' },
  { name: 'Thousand Volts', bx: .500, by: .500, br: .406, mid: 810, tint: '#9B7DFF' },
  { name: 'Wavebreak', bx: .501, by: .499, br: .418, mid: 960, tint: '#3CC8F4' },
];
const VIEWS = ['Close-up', 'In flight', 'On court'];
let ball = 1, view = 0, ballTurn = 0;
const layer = $('ballLayer'), bands = $('bands');
const orb = (b, alt) => el('span', { className: 'orb', style: { '--bx': b.bx, '--by': b.by, '--br': b.br } },
  el('img', { src: kit(`05 Signature Balls/Close-ups/${slug(b.name)}.png`), alt }));
const ballTabs = group($('roster'), BALLS, { glide: 'copy', make: b => el('button', { className: 'rowb d' }, orb(b, ''), el('span', {}, b.name)), pick: i => drawBall(i, view) });
const viewTabs = group($('ballViews'), VIEWS, { glide: 'copy', make: v => el('button', { className: 'tab' }, el('span', {}, v)), pick: i => drawBall(ball, i) });

/* The label ends 115px down the 900px still. The crop starts at 124, so it can never show. */
function still(b) {
  const s = $('ballStage'), h = 776, w = Math.min(1600, h * s.clientWidth / s.clientHeight);
  return crop({ sw: 1600, sh: 900, x: Math.max(0, Math.min(1600 - w, b.mid - w / 2)), y: 124, w, h },
    el('img', { src: kit(`08 Gameplay/Stills/${slug(b.name)}.png`), alt: b.name + ' ball in a match' }));
}
const flight = b => el('img', { className: 'flight', src: kit(`05 Signature Balls/In flight/${slug(b.name)}.png`), width: 900, height: 420, alt: b.name + ' ball in flight with its trail' });

/* How each view leaves and arrives. d is 1 for the next ball, -1 for the one before. */
const LEAVE = [
  d => ({ transform: `translateX(${d * -150}%) rotate(${d * -110}deg)` }),
  () => ({ transform: 'translateX(115%)' }),
  d => ({ clipPath: d > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' }),
];
const ARRIVE = [
  d => ({ transform: [`translateX(${d * 150}%) rotate(${d * 160}deg)`, 'none'] }),
  () => ({ transform: ['translateX(-70%)', 'none'], clipPath: ['inset(0 0 0 60%)', 'inset(0)'] }),
  d => ({ clipPath: [cover.x[d], 'inset(0)'] }),
];
const SLANT = 'polygon(40% 0,75% 0,60% 100%,25% 100%)';
const BAND = { 1: 'polygon(75% 0,75% 0,60% 100%,60% 100%)', '-1': 'polygon(40% 0,40% 0,25% 100%,25% 100%)' };
let bandTint = '';
function drawBand(tint, dir) {
  if (tint === bandTint) return;
  bandTint = tint;
  const old = [...bands.children];
  if (!tint) return old.forEach(o => anim(o, { clipPath: BAND[-dir] }, 130, OUT, { fill: 'forwards' }).then(() => o.remove()));
  const b = el('i', { style: { background: tint } });
  bands.append(b);
  anim(b, { clipPath: [BAND[dir], SLANT] }, 520).then(() => old.forEach(o => o.remove()));
}
async function drawBall(i, v, dir) {
  const first = !layer.children.length && !ballTurn;
  if (!first && i === ball && v === view) return;
  dir = dir || (i === ball ? (v > view ? 1 : -1) : (i > ball ? 1 : -1));
  const id = ++ballTurn, b = BALLS[i];
  ball = i; view = v;
  document.querySelector('.arsenal').style.setProperty('--accent', b.tint);
  ballTabs.set(i);
  viewTabs.set(v);
  swapText($('ballName'), b.name);
  const node = v === 0 ? orb(b, b.name + ' ball, close up') : v === 1 ? flight(b) : still(b);
  node.dataset.view = v;
  await ready(node.matches('img') ? node : node.querySelector('img'));
  if (id !== ballTurn) return;
  const old = [...layer.children];
  await Promise.all(old.map(o => anim(o, LEAVE[o.dataset.view](dir), 110, OUT, { fill: 'forwards' })));
  if (id !== ballTurn) return;
  old.forEach(o => o.remove());
  layer.append(node);
  paintBall();
  drawBand(v === 0 ? b.tint : '', dir);
  if (!first) anim(node, ARRIVE[v](dir), 380);
}
const stepBall = d => drawBall(wrapTo(ball + d, BALLS.length), view, d);
$('ballPrev').onclick = () => stepBall(-1);
$('ballNext').onclick = () => stepBall(1);
const paintBall = drift($('ballStage'), (x, y) => {
  layer.style.transform = view === 0 ? `translate(${x * 18}px,${y * 12}px) rotateX(${y * -5}deg) rotateY(${x * 7}deg) rotate(${x * 7}deg)`
    : view === 1 ? `translate(${x * 14}px,${y * 9}px)` : `translate(${x * -9}px,${y * -5}px) scale(1.04)`;
  bands.style.transform = `translateX(${x * -14}px)`;
});
swipe($('ballStage'), stepBall);
$('balls').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); e.stopPropagation(); stepBall(d); }
});
/* Left and right also work with nothing focused while the balls fill the screen. */
document.addEventListener('keydown', e => {
  if (document.activeElement !== document.body || !/^Arrow(Left|Right)$/.test(e.key)) return;
  const r = $('ballStage').getBoundingClientRect(), mid = innerHeight / 2;
  if (r.top < mid && r.bottom > mid) stepBall(e.key === 'ArrowRight' ? 1 : -1);
});
/* The match stills are big, so they are fetched when the section is close. */
new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  BALLS.forEach(b => { new Image().src = kit(`05 Signature Balls/In flight/${slug(b.name)}.png`); new Image().src = kit(`08 Gameplay/Stills/${slug(b.name)}.png`); });
}, { rootMargin: '300px' }).observe($('balls'));

/* ---------- 10 lodge ---------- */
const ROOMS = [
  ['Main Hall', 'lodge-interior', 'Leaderboards on the wall. Shops down the halls.'],
  ['Balcony', 'balcony-view', 'Watch the match from up here.'],
  ['Ball Hall', 'ball-hall', 'Signature balls, up on their stands.'],
  ['Finisher Hall', 'finisher-hall', 'Score in style.'],
  ['Style Hall', 'style-hall', 'Styles and abilities.'],
  ['Party Desk', 'party-desk', 'Lobbies and quick play.'],
];
let room = 0;
const roomSrc = i => kit(`04 Lodge/${ROOMS[i][1]}.png`);
const roomTabs = group($('rooms'), ROOMS, {
  glide: 'frame', spot: b => b.firstElementChild,
  make: ([name], i) => el('button', { className: 'room' }, el('span', { className: 'pic' }, el('span', { className: 'lift' }, el('img', { src: roomSrc(i), alt: '' }))), el('b', {}, name)),
  pick: i => drawRoom(i),
});
function drawRoom(i, dir = i > room ? 1 : -1, first) {
  if (!first && i === room) return;
  room = i;
  roomTabs.set(i);
  swapText($('roomName'), ROOMS[i][0]);
  swapText($('roomLine'), ROOMS[i][2]);
  wipe($('roomScreen').firstElementChild, shot(roomSrc(i), ROOMS[i][0] + ' in the Lodge'), { dir, ms: 800 });
}
const stepRoom = d => drawRoom(wrapTo(room + d, ROOMS.length), d);
$('roomPrev').onclick = () => stepRoom(-1);
$('roomNext').onclick = () => stepRoom(1);
look($('roomScreen'));
swipe($('roomScreen'), stepRoom);

/* ---------- 11 moves and gear ----------
   ph: height on the page. pr: width over height. */
const POSES = [
  ['Spike', 'spike', '560px', .942, 'spiking the ball'], ['Block', 'block', '560px', .817, 'blocking with both arms up'],
  ['Dig', 'dig', '520px', 1.134, 'digging the ball low'], ['Celebrate', 'celebrate', '490px', 1.381, 'celebrating with a fist up'],
  ['Game Face', 'portrait', '560px', 1.196, 'staring you down'],
];
let pose = -1, worn = -1;
const poseTabs = group($('poses'), POSES, { glide: 'copy', make: ([n]) => el('button', { className: 'tab' }, el('span', {}, n)), pick: drawPose });
/* One leaves, then the next one arrives, in the same spot. */
async function trade(box, node, leave, arrive, ms) {
  const id = (turns.get(box) || 0) + 1;
  turns.set(box, id);
  await ready(node);
  if (turns.get(box) !== id) return;
  const old = [...box.children];
  if (leave) await Promise.all(old.map(o => anim(o, leave, 120, OUT, { fill: 'forwards' })));
  if (turns.get(box) !== id) return;
  box.replaceChildren(node);
  if (old.length) anim(node, arrive, ms);
}
function drawPose(i) {
  if (i === pose) return;
  pose = i;
  poseTabs.set(i);
  const [, file, ph, pr, what] = POSES[i];
  const n = el('img', { className: 'pose', src: kit(`02 Characters/Transparent cutouts/${file}.png`), alt: 'Blue ape ' + what, 'data-pose': file, style: { '--ph': ph, '--pr': pr } });
  trade($('poseDrift'), n, { transform: 'translateY(60%)', clipPath: 'inset(0 0 60% 0)' },
    { transform: ['scale(.92) translateY(18px)', 'none'], clipPath: ['inset(70% 0 0 0)', 'inset(0)'] }, 560);
}
const GEAR = ['Crown', 'Angel wings', 'Dragon wings', 'Gold chain', 'Headphones', 'Prism shades', 'Star shades'];
const gearTabs = group($('gears'), GEAR, {
  glide: 'frame',
  make: g => el('button', { className: 'gear' }, el('span', { className: 'face' }, el('img', { src: kit(`07 UI and Signs/Gear icons/${slug(g)}.png`), width: 128, height: 128, alt: '' }), g)),
  pick: drawGear,
});
function drawGear(i) {
  if (i === worn) return;
  worn = i;
  gearTabs.set(i);
  trade($('wornDrift'), el('img', { src: kit(`02 Characters/Studio renders/${slug(GEAR[i])}.png`), width: 880, height: 800, alt: 'Ape wearing ' + GEAR[i].toLowerCase() }),
    null, { transform: ['scale(.94)', 'none'] }, 280);
}
/* Scaled from the bottom edge, and only pushed down, so the cut edge of the art stays hidden. */
const lean = (area, node, far) => drift(area, (x, y) => { node.style.transform = `translate(${x * far}px,${(y + 1) * 3}px) scale(1.03)`; });
lean($('posebox').parentElement, $('poseDrift'), 8);
lean($('wornbox').parentElement, $('wornDrift'), 7);
drift(document.querySelector('.end'), (x, y) => { $('waver').style.transform = `translate(${x * 10}px,${y * 5}px)`; });

/* ---------- 12 popup ---------- */
const SOON = {
  quest: ['Coming soon', 'Neo Volleyball is still in development for Meta Quest 3. There is no store page yet.', 'team-coastal-breeze', 'Five apes in team jerseys on a beach court'],
  discord: ['Join Discord', 'The server isn\u2019t open yet. The invite will be right here when it is.', 'team-moonfall', 'Five apes in team jerseys on a court at night'],
};
const box = $('soon');
let closing = false;
async function openSoon(kind) {
  if (box.open) return;
  const [title, text, pic, alt] = SOON[kind];
  $('soonTitle').textContent = title;
  $('soonText').textContent = text;
  $('soonPic').alt = alt;
  $('soonPic').src = kit(`02 Characters/Team scenes/${pic}.png`);
  await ready($('soonPic'));
  if (box.open) return;
  document.documentElement.style.setProperty('--bar', innerWidth - document.documentElement.clientWidth + 'px');
  box.showModal();
  box.classList.add('opening');
  anim(box, { transform: ['scale(.94)', 'none'] }, 320);
  anim(box, { opacity: [0, 1] }, 70, 'linear');
  anim($('soonPic'), { transform: ['scale(1.12)', 'none'] }, 700);
  box.querySelectorAll('[data-step]').forEach((n, i) =>
    anim(n, { transform: ['translateY(34px)', 'none'], clipPath: ['inset(0 -8px 100% -8px)', 'inset(-8px)'] }, 420, IN, { delay: 40 + i * 30, fill: 'backwards' }));
}
async function closeSoon() {
  if (!box.open || closing) return;
  closing = true;
  box.classList.replace('opening', 'closing');
  await anim(box, { transform: ['none', 'scale(.96)'], opacity: [1, 1, 0] }, 140, OUT, { fill: 'forwards' });
  box.close();
}
box.addEventListener('close', () => { closing = false; box.classList.remove('opening', 'closing'); box.getAnimations().forEach(a => a.cancel()); });
box.addEventListener('cancel', e => { e.preventDefault(); closeSoon(); });
box.addEventListener('click', e => {
  const r = box.getBoundingClientRect();
  const outside = e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  if (outside || e.target.closest('[data-close]')) closeSoon();
});
document.querySelectorAll('[data-soon]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.soon === 'discord') window.open('https://discord.gg/7DsqPawPYX', '_blank', 'noopener,noreferrer');
  else openSoon(b.dataset.soon);
}));

/* ---------- 13 nav ---------- */
const nav = $('nav'), links = $('links'), menu = $('menu'), under = $('under');
const anchors = [...links.querySelectorAll('a')];
const spots = anchors.map(a => document.querySelector(a.hash));
let here = null, hover = null, lineOn = false;
const openMenu = on => {
  links.classList.toggle('open', on);
  menu.setAttribute('aria-expanded', String(on));
  if (on) anchors.forEach((a, i) => anim(a, { transform: ['translateY(-24px)', 'none'], clipPath: ['inset(100% 0 0 0)', 'inset(0)'] }, 480, IN, { delay: i * 36, fill: 'backwards' }));
};
menu.onclick = () => openMenu(!links.classList.contains('open'));
links.addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { openMenu(false); menu.focus(); } });
document.addEventListener('click', e => { if (!e.target.closest('.nav')) openMenu(false); });
/* The line glides between links. From nothing it grows in place instead of flying in from the side. */
function underline(snap) {
  const a = hover || here;
  if (!a) { under.style.transform = under.style.transform.replace(/scaleX\([^)]*\)/, 'scaleX(0)') || 'scaleX(0)'; lineOn = false; return; }
  const b = links.getBoundingClientRect(), r = a.getBoundingClientRect(), x = r.left - b.left + 16, w = r.width - 32;
  if (!lineOn || snap) {
    under.style.transition = 'none';
    under.style.transform = `translateX(${x}px) scaleX(${lineOn ? w / 100 : 0})`;
    under.offsetWidth;
    under.style.transition = '';
  }
  lineOn = true;
  under.style.transform = `translateX(${x}px) scaleX(${w / 100})`;
}
anchors.forEach(a => {
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = a; underline(); } });
  a.addEventListener('pointerleave', () => { hover = null; underline(); });
});
let scrollRaf = 0;
function onScroll() {
  scrollRaf = 0;
  const y = scrollY, line = innerHeight * .42;
  nav.classList.toggle('small', y > 24);
  let now = null;
  spots.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top <= line && r.bottom > line) now = anchors[i]; });
  if (now !== here) {
    here = now;
    anchors.forEach(a => a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    underline();
  }
  if (y < innerHeight * 1.2) driftApe();
  if (watched.size) sweep();
}
addEventListener('scroll', () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(onScroll); }, { passive: true });
addEventListener('resize', () => { underline(true); onScroll(); });
/* The ape sinks a little slower than the page. His lower edge stays behind the board. */
const driftApe = drift($('hero'), x => {
  const s = calm.matches ? 0 : Math.max(0, Math.min(90, scrollY * .13));
  $('apeDrift').style.transform = `translate(${x * 6}px,${s}px)`;
});

/* ---------- 14 start ---------- */
async function start() {
  await Promise.race([Promise.all([document.fonts.load('40px Anton'), document.fonts.load('600 20px "Barlow Condensed"'), document.fonts.load('700 20px "Barlow Condensed"')]).catch(() => {}), wait(1500)]);
  document.querySelectorAll('[data-rise]').forEach(splitRise);
  document.querySelectorAll('[data-lines]').forEach(splitLines);
  play(0);
  drawArena(0, 1, true);
  drawBall(1, 0);
  drawRoom(0, 1, true);
  drawPose(0);
  drawGear(0);
  groups.forEach(f => f());
  onScroll();
  window.neoReady = true;
  await Promise.race([ready($('ape')), wait(900)]);
  reveal($('hero'));
  watched.forEach(b => seen.observe(b));
  setInterval(() => { if (watched.size) sweep(); }, 1000);
  /* the other clips get their first frame ready once the page is quiet */
  setTimeout(() => [1, 2].forEach(i => { load(i); vids[i].v.preload = 'metadata'; }), 2500);
}
start();
