// Real screenshots in a native scrolling rail, a light and dark switch, and a native dialog, with plain links as the fallback.
const rail = document.querySelector('.gallery-rail');
const controls = document.querySelector('.gallery-controls');
const appearance = document.querySelector('.appearance');
const viewer = document.querySelector('.viewer');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...document.querySelectorAll('[data-screenshot]')];
const variant = (source, mode) => source.replace(/-1\.4(?:-light)?\.png$/, mode === 'light' ? '-1.4-light.png' : '-1.4.png');
let mode = 'dark';
let current = 0;
let show = () => {};

if (rail && controls) {
  const [previous, next] = controls.querySelectorAll('[data-rail-step]');
  const update = () => {
    previous.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  };
  [previous, next].forEach(button => button.addEventListener('click', () => {
    const item = rail.querySelector('.gallery-item');
    const stride = item.getBoundingClientRect().width + (parseFloat(getComputedStyle(rail).columnGap) || 0);
    const count = Math.max(1, Math.floor(rail.clientWidth * .8 / stride));
    rail.scrollBy({ left: Number(button.dataset.railStep) * stride * count, behavior: reduce.matches ? 'auto' : 'smooth' });
  }));
  rail.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  controls.hidden = false;
  update();
}

if (appearance) {
  const buttons = [...appearance.querySelectorAll('[data-appearance]')];
  buttons.forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.appearance;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    document.querySelectorAll('[data-appearance-image]').forEach(image => { image.src = variant(image.getAttribute('src'), mode); });
    links.forEach(link => { link.href = variant(link.getAttribute('href'), mode); });
    if (viewer?.open) show(current);
  }));
  appearance.hidden = false;
}

if (viewer && typeof viewer.showModal === 'function') {
  const image = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption');
  const error = viewer.querySelector('.viewer-error');
  const original = viewer.querySelector('.viewer-original');
  const count = viewer.querySelector('.viewer-count');
  const [previous, next] = viewer.querySelectorAll('[data-image-step]');
  show = index => {
    current = Math.max(0, Math.min(links.length - 1, index));
    const link = links[current];
    error.hidden = true;
    image.hidden = false;
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    original.href = link.href;
    caption.textContent = link.dataset.screenshot;
    count.textContent = `${current + 1} of ${links.length}`;
    previous.disabled = current === 0;
    next.disabled = current === links.length - 1;
  };
  image.addEventListener('error', () => {
    error.hidden = false;
    image.hidden = true;
  });
  links.forEach((link, index) => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(index);
    viewer.showModal();
  }));
  [previous, next].forEach(button => button.addEventListener('click', () => show(current + Number(button.dataset.imageStep))));
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
  // A click on the backdrop closes the viewer; clicks inside its own padding don't.
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (outside) viewer.close();
  });
}
