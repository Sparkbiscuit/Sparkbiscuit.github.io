// The opening thread: painted once from left to right, looping over itself into the arrow that invites a scroll.
const svgNS = 'http://www.w3.org/2000/svg';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const easeOut = t => 1 - (1 - t) ** 3;
const DRAW = 2400;
const ARROW = 460;
const SETTLE = 820;

// Waypoints as fractions of the opening. The loop crosses its own line, then descends to the arrow.
const LAYOUTS = {
  wide: {
    points: [[-.03, .6], [.15, .64], [.36, .585], [.56, .628], [.71, .612], [.83, .6], [.866, .532], [.8, .47], [.745, .53], [.752, .64], [.7, .758], [.585, .815], [.512, .856], [.5, .905]],
    knots: [1, 2, 3, 7],
    sparkFrom: 9,
  },
  tall: {
    points: [[-.06, .63], [.2, .66], [.45, .615], [.64, .645], [.82, .615], [.93, .555], [.85, .49], [.71, .51], [.68, .585], [.74, .675], [.67, .77], [.56, .83], [.505, .865], [.5, .915]],
    knots: [1, 2, 4, 6],
    sparkFrom: 9,
  },
};

const make = (tag, attributes = {}, parent) => {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  parent?.append(node);
  return node;
};
const f = value => Math.round(value * 10) / 10;

// Catmull-Rom through the waypoints, as cubic Béziers.
function spline(points) {
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let index = 0; index < points.length - 1; index++) {
    const p0 = points[index - 1] || points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] || p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const svg = document.querySelector('.hero-thread');
const cue = document.querySelector('.thread-cue');

if (svg) {
  make('defs', {}, svg).innerHTML = '<radialGradient id="thread-light"><stop offset="0" stop-color="#fff3de" stop-opacity=".95"/><stop offset=".24" stop-color="#ffc98a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9e57" stop-opacity="0"/></radialGradient>';
  // Three strokes of the same path, wide and faint to fine and bright, read as emitted light without blur filters.
  const layers = ['halo', 'glow', 'core'].map(name => {
    const group = make('g', { class: `thread-${name}` }, svg);
    return { main: make('path', {}, group), barbs: [make('path', { pathLength: 1 }, group), make('path', { pathLength: 1 }, group)] };
  });
  const sparks = ['spark-halo', 'spark-glow', 'spark-core'].map(name => make('path', { class: `thread-spark ${name}`, pathLength: 100 }, svg));
  const knots = [0, 1, 2, 3].map(() => ({
    ring: make('circle', { class: 'knot-ring', r: 0 }, svg),
    glow: make('circle', { class: 'knot-glow', r: 0 }, svg),
    dot: make('circle', { class: 'knot-dot', r: 0 }, svg),
    at: 0,
    lit: null,
  }));
  const leaderGlow = make('circle', { class: 'thread-leader-glow', r: 0 }, svg);
  const leader = make('circle', { class: 'thread-leader', r: 0 }, svg);
  const main = layers[2].main;
  let length = 0;
  let scale = 1;
  let start = null;
  let frame = 0;
  let done = false;

  const drawCurve = t => { const v = clamp(t); return v * .55 + v * v * (3 - 2 * v) * .45; };

  function paint(elapsed) {
    if (!length) return;
    const drawn = length * drawCurve(elapsed / DRAW);
    const arrow = easeOut(clamp((elapsed - DRAW + 40) / ARROW));
    layers.forEach(layer => {
      layer.main.style.strokeDashoffset = f(length - drawn);
      layer.barbs.forEach(barb => {
        barb.style.strokeDashoffset = (1 - arrow).toFixed(3);
        barb.style.visibility = arrow > 0 ? 'visible' : 'hidden';
      });
    });
    const point = main.getPointAtLength(drawn);
    const lead = elapsed >= DRAW ? 1 - arrow : clamp(elapsed / 140);
    [leader, leaderGlow].forEach(dot => { dot.setAttribute('cx', f(point.x)); dot.setAttribute('cy', f(point.y)); });
    leader.setAttribute('r', (3.1 * scale * lead).toFixed(2));
    leaderGlow.setAttribute('r', (18 * scale * lead).toFixed(2));
    knots.forEach(knot => {
      if (knot.lit === null && drawn >= knot.at) knot.lit = elapsed;
      const local = knot.lit === null ? 0 : elapsed === Infinity ? 1 : clamp((elapsed - knot.lit) / SETTLE);
      // A small damped spring: the knot overshoots a touch, then rests.
      const spring = local === 0 ? 0 : local === 1 ? 1 : 1 - Math.exp(-6 * local) * Math.cos(9.5 * local);
      knot.dot.setAttribute('r', (3.3 * scale * spring).toFixed(2));
      knot.glow.setAttribute('r', (12 * scale * spring).toFixed(2));
      knot.glow.style.opacity = local === 0 ? '0' : (.5 + .5 * Math.exp(-5 * local)).toFixed(3);
      knot.ring.setAttribute('r', ((4 + 18 * easeOut(local)) * scale).toFixed(2));
      knot.ring.style.opacity = local > 0 && local < 1 ? (.6 * (1 - local) ** 1.6).toFixed(3) : '0';
    });
  }

  function layout() {
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return;
    svg.setAttribute('viewBox', `0 0 ${f(width)} ${f(height)}`);
    const plan = width / height < .9 ? LAYOUTS.tall : LAYOUTS.wide;
    const points = plan.points.map(([x, y]) => [x * width, y * height]);
    const d = spline(points);
    layers.forEach(layer => layer.main.setAttribute('d', d));
    length = main.getTotalLength();
    layers.forEach(layer => { layer.main.style.strokeDasharray = `${f(length)} ${f(length + 60)}`; });

    // Where each waypoint falls along the thread, searched in order so the loop's crossing can't confuse it.
    const samples = [];
    for (let at = 0; at <= length; at += 3) {
      const p = main.getPointAtLength(at);
      samples.push([at, p.x, p.y]);
    }
    let cursor = 0;
    const along = points.map(([x, y]) => {
      let best = cursor;
      let bestDistance = Infinity;
      for (let index = cursor; index < samples.length; index++) {
        const distance = (samples[index][1] - x) ** 2 + (samples[index][2] - y) ** 2;
        if (distance < bestDistance) { bestDistance = distance; best = index; }
        else if (bestDistance < 36 && distance > 3600) break;
      }
      cursor = best;
      return samples[best][0];
    });

    scale = clamp(Math.min(width, height * 1.6) / 1440, .8, 1.15);
    svg.style.setProperty('--thread-scale', scale.toFixed(3));
    knots.forEach((knot, index) => {
      knot.at = along[plan.knots[index]];
      const point = main.getPointAtLength(knot.at);
      [knot.ring, knot.glow, knot.dot].forEach(circle => { circle.setAttribute('cx', f(point.x)); circle.setAttribute('cy', f(point.y)); });
    });

    // The arrowhead is two barbs grown from the tip, drawn by the same three strokes as the thread.
    const tip = [main.getPointAtLength(length).x, main.getPointAtLength(length).y];
    const before = main.getPointAtLength(Math.max(0, length - 8));
    const heading = Math.atan2(tip[1] - before.y, tip[0] - before.x);
    const reach = 15 * scale;
    [-1, 1].forEach((side, index) => {
      const angle = heading + Math.PI + side * .7;
      const end = [tip[0] + Math.cos(angle) * reach, tip[1] + Math.sin(angle) * reach];
      layers.forEach(layer => {
        layer.barbs[index].setAttribute('d', `M${f(tip[0])} ${f(tip[1])}L${f(end[0])} ${f(end[1])}`);
        layer.barbs[index].style.strokeDasharray = '1 2';
      });
    });

    let spark = '';
    for (let at = along[plan.sparkFrom]; at < length; at += 4) {
      const p = main.getPointAtLength(at);
      spark += `${spark ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`;
    }
    spark += `L${f(tip[0])} ${f(tip[1])}`;
    sparks.forEach(path => path.setAttribute('d', spark));

    if (cue) {
      cue.style.left = `${f(tip[0])}px`;
      cue.style.top = `${f(tip[1])}px`;
    }
    paint(done ? Infinity : start === null ? 0 : performance.now() - start);
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    done = true;
    paint(Infinity);
    svg.classList.add('is-drawn');
  }

  function tick(now) {
    frame = 0;
    start ??= now;
    const elapsed = now - start;
    if (elapsed >= DRAW + Math.max(ARROW, SETTLE)) return finish();
    paint(elapsed);
    frame = requestAnimationFrame(tick);
  }

  layout();
  if (reduce.matches || scrollY > innerHeight * .5) finish();
  else frame = requestAnimationFrame(tick);
  new ResizeObserver(() => requestAnimationFrame(layout)).observe(svg);
  reduce.addEventListener('change', () => { if (reduce.matches) finish(); });
}
