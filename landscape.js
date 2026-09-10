// A shared vector landscape; the static SVG is also the no-JavaScript fallback.
let landscapeSource;
class LandscapeScene extends HTMLElement {
  async connectedCallback() {
    if (this.dataset.initialized) return;
    this.dataset.initialized = 'true';
    try {
      landscapeSource ||= fetch('/assets/landscape.svg').then(response => {
        if (!response.ok) throw new Error('Landscape unavailable');
        return response.text();
      });
      const source = await landscapeSource;
      if (!this.isConnected) return;
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
      // IDs stay unique if a page ever hosts more than one landscape.
      const prefix = `landscape-${crypto.randomUUID().slice(0, 8)}-`;
      svg.querySelectorAll('[id]').forEach(node => {
        const oldId = node.id;
        svg.querySelectorAll(`[fill="url(#${oldId})"]`).forEach(shape => shape.setAttribute('fill', `url(#${prefix}${oldId})`));
        node.id = prefix + oldId;
      });
      const atmosphere = document.createElement('div');
      atmosphere.className = 'scene-dawn';
      const sun = document.createElement('div');
      sun.className = 'scene-sun';
      const illumination = document.createElement('div');
      illumination.className = 'scene-illumination';
      const vignette = document.createElement('div');
      vignette.className = 'scene-vignette';
      this.append(atmosphere, sun, document.importNode(svg, true), illumination, vignette);
      this.querySelector('.landscape-fallback')?.remove();
      this.classList.add('is-ready');
    } catch {
      // The already-rendered image and product content remain usable.
    }
  }
}
customElements.define('landscape-scene', LandscapeScene);
