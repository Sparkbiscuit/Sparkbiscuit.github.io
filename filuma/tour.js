// Real screenshots, native scrolling, and a native dialog with ordinary links as fallback.
const rail = document.querySelector('.screen-rail');
const controls = document.querySelector('.tour-controls');
const dialog = document.querySelector('.screenshot-dialog');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const links = [...document.querySelectorAll('[data-screenshot]')];
let appearance = 'dark';
let selectedImage = 0;

if (rail && controls) {
  controls.hidden = false;
  const updateControls = () => {
    controls.querySelector('[data-tour-direction="-1"]').disabled = rail.scrollLeft <= 1;
    controls.querySelector('[data-tour-direction="1"]').disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  };
  rail.addEventListener('scroll', updateControls, { passive: true });
  window.addEventListener('resize', updateControls);
  updateControls();
  controls.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      rail.scrollBy({ left: Number(button.dataset.tourDirection) * rail.clientWidth * .8, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  });
}

const appearanceControl = document.querySelector('.appearance-control');
if (appearanceControl) {
  appearanceControl.hidden = false;
  appearanceControl.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      appearance = button.dataset.appearance;
      appearanceControl.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      document.querySelectorAll('.filuma-page .screen-image, .screen-rail img').forEach(image => {
        const source = image.getAttribute('src').replace(/-1\.4(?:-light)?\.png$/, appearance === 'light' ? '-1.4-light.png' : '-1.4.png');
        image.src = source;
        const link = image.closest('[data-screenshot]');
        if (link) link.href = source;
      });
    });
  });
}

if (dialog && typeof dialog.showModal === 'function') {
  const image = dialog.querySelector('img');
  const title = dialog.querySelector('#screenshot-title');
  const error = dialog.querySelector('.image-error');
  const original = dialog.querySelector('.original-image');
  const previous = dialog.querySelector('[data-image-direction="-1"]');
  const next = dialog.querySelector('[data-image-direction="1"]');
  function showImage(index) {
    selectedImage = Math.max(0, Math.min(links.length - 1, index));
    const link = links[selectedImage];
    error.hidden = true;
    image.hidden = false;
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    original.href = link.href;
    title.textContent = `${link.dataset.screenshot} · ${appearance} appearance · Filuma 1.4 preview`;
    dialog.querySelector('#image-position').textContent = `${selectedImage + 1} / ${links.length}`;
    previous.disabled = selectedImage === 0;
    next.disabled = selectedImage === links.length - 1;
  }
  image.addEventListener('error', () => { error.hidden = false; image.hidden = true; });
  image.addEventListener('load', () => { error.hidden = true; image.hidden = false; });
  links.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showImage(index);
      dialog.showModal();
    });
  });
  previous.addEventListener('click', () => showImage(selectedImage - 1));
  next.addEventListener('click', () => showImage(selectedImage + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showImage(selectedImage + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
