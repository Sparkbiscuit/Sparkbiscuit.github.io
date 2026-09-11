// One scroll engine for every page: the Filuma sunrise, parallax on boxed elements, reveals, and scrubbed progress.
// Each frame measures every active element first, then writes; only transform and opacity change on scroll.
import './landscape.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const root = document.documentElement;

const effects = new Map();
const active = new Set();
const watcher = new IntersectionObserver(entries => {
  entries.forEach(entry => (entry.isIntersecting ? active.add(entry.target) : active.delete(entry.target)));
  request();
}, { rootMargin: '25% 0px' });

function on(element, update, reset) {
  if (!element) return;
  effects.set(element, { update, reset });
  watcher.observe(element);
}

// Boxed elements drift a little against the scroll. The element's own offset is removed before measuring.
document.querySelectorAll('[data-parallax]').forEach(element => {
  const amount = Number(element.dataset.parallax) || 36;
  let offset = 0;
  on(element, (rect, vh) => {
    const center = rect.top - offset + rect.height / 2;
    offset = clamp((center - vh / 2) / (vh / 2 + rect.height / 2), -1, 1) * amount;
    element.style.setProperty('--parallax', `${offset.toFixed(1)}px`);
  }, () => { offset = 0; element.style.removeProperty('--parallax'); });
});

// data-scrub="start end" runs --progress from the element's top crossing `start` (a fraction of the viewport height)
// to its center reaching `end`. Add "center" to measure both from the center, so tall figures play while they're read.
// Progress eases toward the scroll position, so coarse wheel steps still read as continuous motion.
document.querySelectorAll('[data-scrub]').forEach(element => {
  const tokens = element.dataset.scrub.split(/\s+/).filter(Boolean);
  const [start = .92, end = .5] = tokens.filter(token => !Number.isNaN(Number(token))).map(Number);
  const fromCenter = tokens.includes('center');
  let shown = null;
  on(element, (rect, vh, blend) => {
    const target = fromCenter
      ? clamp((vh * start - (rect.top + rect.height / 2)) / (vh * (start - end)))
      : clamp((vh * start - rect.top) / (vh * (start - end) + rect.height / 2));
    shown = shown === null ? target : shown + (target - shown) * blend;
    if (Math.abs(target - shown) < .0015) shown = target;
    element.style.setProperty('--progress', shown.toFixed(4));
    return shown !== target;
  }, () => { shown = null; element.style.removeProperty('--progress'); });
});

// A statement that brightens word by word as it's read.
document.querySelectorAll('[data-words]').forEach(paragraph => {
  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let index = 0;
  nodes.forEach(node => {
    const fragment = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (!part.trim()) return fragment.append(part);
      const word = document.createElement('span');
      word.className = 'word';
      word.style.setProperty('--i', index++);
      word.textContent = part;
      fragment.append(word);
    });
    node.replaceWith(fragment);
  });
  paragraph.style.setProperty('--count', index);
});

// The Filuma opening: the title lifts away, the sun rises, and morning comes while the story scrolls over it.
const journey = document.querySelector('.hero-journey');
if (journey) {
  const scene = journey.querySelector('landscape-scene');
  const opening = journey.querySelector('.hero-opening');
  const pinned = journey.querySelector('.landscape-sticky');
  let pinnedHeight = pinned.offsetHeight;
  addEventListener('resize', () => { pinnedHeight = pinned.offsetHeight; });
  on(journey, rect => {
    const progress = clamp(-rect.top / pinnedHeight);
    scene.style.setProperty('--day', smooth(progress / .78).toFixed(4));
    scene.style.setProperty('--rise', smooth(progress / .95).toFixed(4));
    opening.style.setProperty('--opening', (1 - smooth(progress / .34)).toFixed(4));
    opening.style.setProperty('--opening-lift', `${(-smooth(progress / .5) * 56).toFixed(1)}px`);
  }, () => {
    ['--day', '--rise'].forEach(name => scene.style.removeProperty(name));
    ['--opening', '--opening-lift'].forEach(name => opening.style.removeProperty(name));
  });
}

// Smaller landscapes (the home page) let the sun climb a little as they pass.
document.querySelectorAll('landscape-scene[data-rise]').forEach(scene => {
  const amount = Number(scene.dataset.rise) || .3;
  on(scene, (rect, vh) => {
    scene.style.setProperty('--rise', (clamp((vh - rect.top) / (vh + rect.height)) * amount).toFixed(4));
  }, () => scene.style.removeProperty('--rise'));
});

let frame = 0;
let last = 0;
function request() {
  if (!frame) frame = requestAnimationFrame(run);
}
function run(now) {
  frame = 0;
  if (reduce.matches) return;
  const vh = innerHeight;
  // A frame-rate independent easing step: the same feel at 60Hz and 120Hz.
  const blend = 1 - .78 ** (clamp(last ? now - last : 16.7, 1, 64) / 16.7);
  const measured = [...active].map(element => [element, element.getBoundingClientRect()]);
  let settling = false;
  measured.forEach(([element, rect]) => {
    if (effects.get(element).update(rect, vh, blend)) settling = true;
  });
  last = settling ? now : 0;
  if (settling) request();
}

addEventListener('scroll', request, { passive: true });
addEventListener('resize', request);
reduce.addEventListener('change', () => {
  if (reduce.matches) effects.forEach(effect => effect.reset?.());
  request();
});

// Content is visible without JavaScript. Reveals opt in only once they can be observed.
const reveal = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    reveal.unobserve(entry.target);
  });
}, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element));
document.addEventListener('focusin', event => event.target.closest?.('[data-reveal]')?.classList.add('is-visible'));
root.classList.add('motion-ready');
request();
