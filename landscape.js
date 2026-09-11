// <landscape-scene> draws the Filuma landscape at its own size.
// Each layer is mounted as an SVG image, so the page stays light and the sunrise is pure compositing:
// motion sets --day (morning light) and --rise (sun height), and only opacity and transform change.
import { drawLandscape } from './landscape-art.mjs';

const LAYERS = ['scene-stars scene-stars-1', 'scene-stars scene-stars-2', 'scene-land scene-land-dusk', 'scene-land scene-land-day'];

class LandscapeScene extends HTMLElement {
  connectedCallback() {
    if (this.resizeObserver) return;
    this.urls = [];
    this.resizeObserver = new ResizeObserver(() => this.schedule());
    this.resizeObserver.observe(this);
    this.draw();
  }

  disconnectedCallback() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    clearTimeout(this.timer);
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.draw(), this.drawn ? 160 : 0);
  }

  async draw() {
    const width = Math.round(this.clientWidth);
    const height = Math.round(this.clientHeight);
    if (!width || !height) return;
    // Phone toolbars nudge the height as they slide; the cover fit absorbs small changes without a redraw.
    if (this.drawn && Math.abs(width - this.drawn.width) < 2 && Math.abs(height - this.drawn.height) < this.drawn.height * .16) return;
    this.drawn = { width, height };
    const token = (this.token = Symbol('draw'));
    const art = drawLandscape(width, height, { seed: Number(this.dataset.seed) || 7 });
    const urls = [...art.stars, art.dusk, art.day].map(source => URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' })));
    const images = urls.map((url, index) => Object.assign(new Image(), { className: LAYERS[index], alt: '', decoding: 'async', src: url }));
    await Promise.all(images.map(image => image.decode().catch(() => {})));
    if (token !== this.token || !this.isConnected) return urls.forEach(url => URL.revokeObjectURL(url));

    const layer = className => Object.assign(document.createElement('div'), { className });
    const [starsA, starsB, dusk, day] = images;
    // Stars fade with the morning as a group, so one layer can still twinkle on its own.
    const starfield = layer('scene-starfield');
    starfield.append(starsA, starsB);
    this.replaceChildren(layer('scene-sky scene-sky-dusk'), layer('scene-sky scene-sky-dawn'), layer('scene-sky scene-sky-day'), starfield, layer('scene-sun-glow'), layer('scene-sun'), dusk, day);
    this.urls.forEach(url => URL.revokeObjectURL(url));
    this.urls = urls;

    const { sun } = art;
    this.style.setProperty('--sun-x', `${sun.x.toFixed(1)}px`);
    this.style.setProperty('--sun-y', `${sun.y.toFixed(1)}px`);
    this.style.setProperty('--sun-size', `${sun.size.toFixed(1)}px`);
    this.style.setProperty('--sun-travel', `${sun.travel.toFixed(1)}px`);
    this.style.setProperty('--land-sink', `${sun.sink.toFixed(1)}px`);
    this.classList.add('is-ready');
  }
}

if (!customElements.get('landscape-scene')) customElements.define('landscape-scene', LandscapeScene);
