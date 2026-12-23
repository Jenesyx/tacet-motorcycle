import '@fontsource-variable/mona-sans/standard.css';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import speakerOn from '@phosphor-icons/core/assets/regular/speaker-high.svg?raw';
import speakerOff from '@phosphor-icons/core/assets/regular/speaker-slash.svg?raw';
import caret from '@phosphor-icons/core/assets/regular/caret-down.svg?raw';
import checkIcon from '@phosphor-icons/core/assets/bold/check-bold.svg?raw';
import { buildFilm, playIntro, CHAPTERS, RESERVE_SHOT } from './film.js';
import { P } from './scene/params.js';
import { split, lettersIn, lettersOut } from './ui/split.js';
import { createSound } from './ui/sound.js';
import { setupFinish, setupForm } from './ui/forms.js';

gsap.registerPlugin(ScrollTrigger);
history.scrollRestoration = 'manual';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICONS = { 'speaker-slash': speakerOff, 'caret-down': caret, check: checkIcon };
$$('[data-icon]').forEach((el) => {
  el.innerHTML = ICONS[el.dataset.icon];
  el.setAttribute('aria-hidden', 'true');
});

// --- scrolling ------------------------------------------------------------
const lenis = new Lenis({ autoRaf: false, lerp: reduced ? 1 : 0.1, smoothWheel: !reduced, anchors: false });
window.__lenis = lenis;
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
lenis.stop();

const story = $('#story');
const STORY_UNITS = 13.6; // hero 1 + build 10.6 + finish 2, in viewport heights (see style.css)
const FILM_LENGTH = STORY_UNITS - 1;
const unit = () => story.offsetHeight / STORY_UNITS;

function goTo(target) {
  lenis.scrollTo(target, { duration: 1.8, immediate: reduced, easing: (t) => 1 - Math.pow(1 - t, 4), lock: false });
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-goto], a[href^="#"]');
  if (!el) return;
  e.preventDefault();
  if (el.dataset.goto) return goTo(CHAPTERS.find((c) => c.id === el.dataset.goto).at * unit());
  const id = el.getAttribute('href');
  if (id === '#top') return goTo(0);
  const node = $(id);
  // the finish stage is pinned one viewport in, land where it has settled
  goTo(id === '#finish' ? node.offsetTop + story.offsetTop + unit() * 0.35 : node);
  if (el.classList.contains('skip')) $('input', node)?.focus({ preventScroll: true });
});

// --- chapters -------------------------------------------------------------
const chapters = CHAPTERS.map((c) => {
  const el = $(`[data-chapter="${c.id}"]`);
  return { ...c, el, letters: split($('h2', el)), text: $('p', el), rail: $(`#rail [data-goto="${c.id}"]`) };
});
const heroLetters = split($('#hero-title'));
gsap.set(heroLetters, { yPercent: 118 });
gsap.set('[data-rise]', { autoAlpha: 0, y: reduced ? 0 : 26 });

let current = -1;
function showChapter(next, dir) {
  if (next === current) return;
  const old = chapters[current];
  const now = chapters[next];
  current = next;
  if (old) {
    old.rail.removeAttribute('aria-current');
    lettersOut(old.letters, dir, reduced);
    gsap.to(old.text, {
      autoAlpha: 0,
      duration: reduced ? 0 : 0.35,
      overwrite: true,
      onComplete: () => chapters[current] !== old && old.el.classList.remove('is-on'),
    });
    gsap.delayedCall(reduced ? 0 : 0.65, () => chapters[current] !== old && old.el.classList.remove('is-on'));
  }
  if (now) {
    now.rail.setAttribute('aria-current', 'step');
    now.el.classList.add('is-on');
    lettersIn(now.letters, dir, reduced, old ? 0.3 : 0);
    gsap.fromTo(
      now.text,
      { autoAlpha: 0, y: reduced ? 0 : 20 * dir },
      { autoAlpha: 1, y: 0, duration: reduced ? 0 : 0.9, ease: 'expo.out', delay: reduced ? 0 : 0.42, overwrite: true },
    );
  }
}

// --- film clock -----------------------------------------------------------
const film = buildFilm(FILM_LENGTH);
const clock = { target: 0, now: 0 };
const HOLDS = [0, ...CHAPTERS.map((c) => c.at), FILM_LENGTH - 0.4]; // stills used for reduced motion
let covered = false;
let saved = null;

ScrollTrigger.create({
  trigger: story,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    clock.target = self.progress * FILM_LENGTH;
  },
  onRefresh: (self) => {
    clock.target = self.progress * FILM_LENGTH;
  },
});

// opaque sections hide the canvas: stop drawing while nothing of it can be seen
ScrollTrigger.create({
  trigger: '#numbers',
  start: 'top top',
  endTrigger: '#reserve',
  end: 'top bottom',
  onToggle: (self) => {
    covered = self.isActive;
  },
});

// numbers only: GSAP keeps its own bookkeeping on the objects it animates
const snapshot = (o) =>
  Object.fromEntries(
    Object.entries(o)
      .filter(([k]) => k !== '_gsap')
      .map(([k, v]) => [k, typeof v === 'object' ? snapshot(v) : v]),
  );

// behind the form the bike comes straight at you; swapped while the canvas is covered
ScrollTrigger.create({
  trigger: '.ride',
  start: 'top bottom',
  end: () => ScrollTrigger.maxScroll(window) + 200, // stays active at the very bottom
  onToggle: (self) => {
    if (self.isActive && !saved) {
      saved = snapshot(P);
      const { cam, ...rest } = RESERVE_SHOT;
      Object.assign(P.cam, cam);
      Object.assign(P, rest);
      for (const part of Object.values(P.parts)) Object.assign(part, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 });
      P.lift = 0;
    } else if (!self.isActive && saved) {
      const { cam, parts, ...rest } = saved;
      Object.assign(P.cam, cam);
      Object.assign(P, rest);
      for (const [k, v] of Object.entries(parts)) Object.assign(P.parts[k], v);
      saved = null;
    }
  },
});

const speedBox = $('#speed');
const speedValue = $('#speed-value');
let shownSpeed = -1;
speedBox.hidden = reduced; // the bike stands still for people who prefer less motion

function advanceFilm(dt) {
  if (reduced) clock.now = HOLDS.reduce((a, b) => (Math.abs(b - clock.target) < Math.abs(a - clock.target) ? b : a));
  else clock.now += (clock.target - clock.now) * (1 - Math.exp(-dt * 11));
  if (Math.abs(clock.target - clock.now) < 0.0004) clock.now = reduced ? clock.now : clock.target;
  const before = film.time();
  if (!saved && Math.abs(before - clock.now) > 1e-5) film.time(clock.now);

  const t = clock.now;
  const i = chapters.findIndex((c) => t >= c.from && t < c.to);
  showChapter(i, clock.target >= before ? 1 : -1);

  const v = Math.round((saved ? 0 : P.speed) * 3.6);
  if (v !== shownSpeed) {
    shownSpeed = v;
    speedValue.textContent = v;
  }
  speedBox.style.opacity = gsap.utils.clamp(0, 1, (t - 9.3) * 4) * gsap.utils.clamp(0, 1, (10.75 - t) * 6);
  $('#rail').style.opacity = gsap.utils.clamp(0, 1, (t - 0.85) * 5);
}

// --- everything below the film --------------------------------------------
function setupPage() {
  $$('[data-reveal]').forEach((el) => {
    if (reduced) return;
    gsap.from(el, {
      y: 46,
      autoAlpha: 0,
      duration: 1.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 86%', once: true },
    });
  });
  $$('[data-count]').forEach((el) => {
    if (reduced) return;
    const end = Number(el.dataset.count);
    const o = { v: 0 };
    el.textContent = '0';
    gsap.to(o, {
      v: end,
      duration: 1.6,
      ease: 'expo.out',
      onUpdate: () => (el.textContent = Math.round(o.v)),
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
  if (!reduced) {
    gsap.fromTo(
      '.ride__frame img',
      { yPercent: 0 },
      { yPercent: -13.5, ease: 'none', scrollTrigger: { trigger: '.ride__frame', start: 'top bottom', end: 'bottom top', scrub: true } },
    );
  }
  const nav = $('#nav');
  lenis.on('scroll', ({ direction, scroll }) => {
    if (direction) nav.classList.toggle('is-hidden', direction > 0 && scroll > innerHeight * 0.6);
  });
}

const sound = createSound();
const soundButton = $('#sound');
soundButton.addEventListener('click', async () => {
  const on = await sound.toggle();
  soundButton.setAttribute('aria-pressed', String(on));
  $('.sound__icon', soundButton).innerHTML = on ? speakerOn : speakerOff;
  $('.sound__label', soundButton).textContent = on ? 'Sound on' : 'Sound off';
});
soundButton.setAttribute('aria-label', 'Motor and wind sound');

// --- loader and start -----------------------------------------------------
const loader = $('#loader');
const progress = { real: 0, shown: 0 };
function tickLoader(dt) {
  progress.shown += (progress.real * 100 - progress.shown) * (1 - Math.exp(-dt * 7));
  if (progress.real === 1 && progress.shown > 99.2) progress.shown = 100;
  $('#loader-count').textContent = Math.round(progress.shown);
  $('.loader__mark b').style.setProperty('--p', progress.shown / 100);
  $('#loader-phrase').textContent = progress.shown < 45 ? 'Charging' : progress.shown < 99 ? 'Fitting parts' : 'Ready';
}

function reveal() {
  document.body.classList.remove('is-loading');
  lenis.start();
  ScrollTrigger.refresh();
  if (reduced) {
    playIntro().progress(1);
    gsap.set(heroLetters, { yPercent: 0 });
    gsap.set('[data-rise]', { autoAlpha: 1 });
    loader.remove();
    return;
  }
  gsap
    .timeline({ onComplete: () => loader.remove() })
    .to('.loader__count, .loader__phrase', { autoAlpha: 0, duration: 0.35 })
    .to('.loader__mark', { scale: 1.5, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, '<')
    .to(loader, { autoAlpha: 0, duration: 0.5 }, '>-0.15')
    .add(() => playIntro(), '<')
    .add(() => lettersIn(heroLetters), '<0.75')
    .to('[data-rise]', { autoAlpha: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1 }, '<0.3');
}

async function start() {
  setupPage();
  let stage = null;
  let open = false;
  gsap.ticker.add((time, delta) => {
    const dt = Math.min(delta / 1000, 0.05);
    lenis.raf(time * 1000);
    if (!open) tickLoader(dt);
    advanceFilm(dt);
    if (!stage || document.hidden) return;
    if (!covered) {
      if (reduced) P.speed = 0;
      stage.render(dt);
      stage.watch(delta / 1000);
    }
    sound.update(P.speed, !covered);
  });

  let paint = () => {};
  try {
    const [{ createStage }, { setFinish }] = await Promise.all([import('./scene/stage.js'), import('./scene/bike.js')]);
    stage = await createStage($('#film'), { reduced, onProgress: (v) => (progress.real = Math.max(progress.real, v)) });
    paint = (key, instant) => setFinish(key, gsap, instant);
    window.__hero = { tilt: stage.tilt.now, object: stage.tiltGroup.rotation, bg: stage.backdrop.group.position, P, stage };
  } catch (err) {
    console.error('3D scene unavailable, showing photography instead.', err);
    document.body.classList.add('no-webgl');
    progress.real = 1;
  }
  setupFinish(paint);
  setupForm(reduced);

  const wait = () => {
    if (progress.shown < 100) return requestAnimationFrame(wait);
    open = true;
    reveal();
  };
  wait();
}
start();
