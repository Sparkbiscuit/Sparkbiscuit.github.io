import './landscape.js';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const journey = document.querySelector('.hero-journey');
const opening = document.querySelector('.hero-opening');
const scene = journey?.querySelector('landscape-scene');
const driftItems = new Set();
const focusStage = document.querySelector('.focus-stage');
const weaveStage = document.querySelector('.weave-story');
const medsHero = document.querySelector('.meds-hero');
const driftObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => entry.isIntersecting ? driftItems.add(entry.target) : driftItems.delete(entry.target));
  requestFrame();
}, { rootMargin: '100px' });
document.querySelectorAll('[data-drift]').forEach(item => driftObserver.observe(item));
let frame = 0;
function requestFrame() { if (!frame && !document.hidden) frame = requestAnimationFrame(update); }
function update() {
  frame = 0;
  if (reduce.matches) {
    scene?.style.removeProperty('--daylight');
    scene?.style.removeProperty('--sun-rise');
    opening?.style.removeProperty('--opening-opacity');
    opening?.style.removeProperty('--opening-y');
    driftItems.forEach(item => item.style.removeProperty('--drift'));
    focusStage?.style.removeProperty('--focus-progress');
    weaveStage?.style.removeProperty('--weave-progress');
    return;
  }
  const vh = innerHeight;
  if (journey) {
    const rect = journey.getBoundingClientRect();
    const sceneHeight = journey.querySelector('.landscape-sticky').offsetHeight;
    const progress = clamp(-rect.top / sceneHeight);
    scene.style.setProperty('--daylight', smooth(progress / .72).toFixed(4));
    scene.style.setProperty('--sun-rise', `${-sceneHeight * .28 * smooth(progress)}px`);
    opening.style.setProperty('--opening-opacity', (1 - smooth(progress / .42)).toFixed(4));
    opening.style.setProperty('--opening-y', `${-Math.min(progress, .5) * 65}px`);
  }
  driftItems.forEach(item => {
    const rect = item.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    const amount = Number(item.dataset.drift) || 24;
    item.style.setProperty('--drift', `${clamp((center - vh / 2) / vh, -1, 1) * amount}px`);
  });
  if (focusStage) {
    const p = clamp((vh - focusStage.getBoundingClientRect().top) / (vh * .9));
    focusStage.style.setProperty('--focus-progress', 1 - p);
  }
  if (weaveStage) {
    const p = clamp((vh - weaveStage.getBoundingClientRect().top) / (vh * 1.1));
    weaveStage.style.setProperty('--weave-progress', 1 - p);
  }
  if (medsHero) {
    const progress = clamp(-medsHero.getBoundingClientRect().top / medsHero.offsetHeight);
    medsHero.style.setProperty('--meds-turn', `${progress * 16}deg`);
    medsHero.style.setProperty('--meds-lift', `${-progress * 80}px`);
  }
}
addEventListener('scroll', requestFrame, { passive: true });
addEventListener('resize', requestFrame);
reduce.addEventListener('change', requestFrame);
document.addEventListener('visibilitychange', requestFrame);
requestFrame();

// Content starts visible. Only opt in to reveals after observation is available.
const reveals = [...document.querySelectorAll('[data-reveal]')];
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: .08 });
reveals.forEach(item => revealObserver.observe(item));
document.documentElement.classList.add('motion-ready');
// Keyboard navigation never lands on an invisible, not-yet-revealed link.
document.addEventListener('focusin', event => event.target.closest('[data-reveal]')?.classList.add('is-visible'));

// One brief, continuous drawing. The thread's last loop becomes a scroll arrow.
const thread = document.querySelector('.hero-thread');
if (thread) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs = {}) => {
    const element = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => element.setAttribute(key, value));
    thread.append(element);
    return element;
  };
  const halo = make('path', { class: 'thread-halo' });
  const core = make('path', { class: 'thread-core' });
  const arrow = make('path', { class: 'thread-core' });
  const knots = [.14, .32, .51, .68].map(at => ({ at, circle: make('circle', { class: 'thread-knot', r: 0 }), ring: make('circle', { class: 'thread-knot-ring', r: 0 }) }));
  const leader = make('circle', { class: 'thread-leader', r: 4 });
  let length = 0;
  let start;
  let drawingFrame = 0;
  let completed = false;
  function layout() {
    const { width: w, height: h } = thread.getBoundingClientRect();
    thread.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const mobile = w < 640;
    const baseline = mobile ? .64 : .61;
    const d = `M-20 ${h * baseline} C${w * .13} ${h * (baseline + .12)} ${w * .29} ${h * (baseline - .06)} ${w * .44} ${h * (baseline + .04)} S${w * .72} ${h * (baseline - .04)} ${w * .87} ${h * (baseline + .01)} C${w * 1.03} ${h * (baseline + .06)} ${w * .87} ${h * .79} ${w * .68} ${h * .76} S${w * .38} ${h * .73} ${w * .44} ${h * .81} Q${w * .5} ${h * .855} ${w * .5} ${h * .875}`;
    core.setAttribute('d', d); halo.setAttribute('d', d);
    arrow.setAttribute('d', `M${w * .5 - 7} ${h * .875 - 7} L${w * .5} ${h * .875} L${w * .5 + 7} ${h * .875 - 7}`);
    length = core.getTotalLength();
    [halo, core].forEach(path => path.style.strokeDasharray = length);
    knots.forEach(knot => {
      const point = core.getPointAtLength(length * knot.at);
      [knot.circle, knot.ring].forEach(dot => { dot.setAttribute('cx', point.x); dot.setAttribute('cy', point.y); });
    });
    if (completed || reduce.matches) paint(1);
  }
  function paint(progress) {
    [halo, core].forEach(path => path.style.strokeDashoffset = length * (1 - progress));
    arrow.style.opacity = clamp((progress - .97) / .03);
    const point = core.getPointAtLength(length * progress);
    leader.setAttribute('cx', point.x); leader.setAttribute('cy', point.y);
    leader.style.opacity = progress < .98 ? '1' : String((1 - progress) / .02);
    knots.forEach(knot => {
      const local = clamp((progress - knot.at) / .065);
      const settle = local === 1 ? 1 : 1 - Math.exp(-6 * local) * Math.cos(local * 8);
      knot.circle.setAttribute('r', 3.4 * settle);
      knot.ring.setAttribute('r', 4 + local * 11);
      knot.ring.style.opacity = local > 0 && local < 1 ? String((1 - local) * .5) : '0';
    });
  }
  function draw(now) {
    drawingFrame = 0;
    start ??= now;
    const progress = clamp((now - start) / 2600);
    // Almost linear while painting, decelerating only into the arrow.
    paint(progress < .8 ? progress : .8 + .2 * (1 - (1 - (progress - .8) / .2) ** 2));
    if (progress < 1 && !reduce.matches && !document.hidden) drawingFrame = requestAnimationFrame(draw);
    else { paint(1); completed = true; }
  }
  layout();
  if (reduce.matches || scrollY > 100) { paint(1); completed = true; }
  else drawingFrame = requestAnimationFrame(draw);
  addEventListener('resize', layout);
  reduce.addEventListener('change', () => {
    if (reduce.matches) { cancelAnimationFrame(drawingFrame); paint(1); completed = true; }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(drawingFrame); paint(1); completed = true; }
  });
}
