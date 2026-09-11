// The Filuma landscape, composed for the exact size it is shown at.
// Pure functions that return SVG markup, so the live scene and the static fallback share one source.

export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueNoise(seed) {
  const rand = seeded(seed);
  const table = Array.from({ length: 1024 }, () => rand());
  return x => {
    const i = Math.floor(x);
    const f = x - i;
    const a = table[((i % 1024) + 1024) % 1024];
    const b = table[(((i + 1) % 1024) + 1024) % 1024];
    return a + (b - a) * f * f * f * (f * (f * 6 - 15) + 10);
  };
}

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = t => { const v = clamp(t); return v * v * (3 - 2 * v); };
const lerp = (a, b, t) => a + (b - a) * t;
const n1 = value => Math.round(value * 10) / 10;
const point = ([x, y], precise) => (precise ? `${n1(x)} ${n1(y)}` : `${Math.round(x)} ${Math.round(y)}`);
const polyline = (points, precise = true) => 'M' + points.map(p => point(p, precise)).join('L');
const polygon = (points, precise = true) => polyline(points, precise) + 'Z';
const areaBelow = (points, bottom) => polygon([[points[0][0], bottom], ...points, [points.at(-1)[0], bottom]]);
const rgb = color => [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
const mix = (a, b, t) => '#' + rgb(a).map((value, index) => Math.round(lerp(value, rgb(b)[index], t)).toString(16).padStart(2, '0')).join('');
const cubic = (p0, p1, p2, p3, t) => {
  const m = 1 - t;
  return [0, 1].map(axis => m * m * m * p0[axis] + 3 * m * m * t * p1[axis] + 3 * m * t * t * p2[axis] + t * t * t * p3[axis]);
};

function fbm(noise, x, octaves = 4) {
  let sum = 0, weight = .5, frequency = 1, total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += weight * noise(x * frequency + octave * 13.7);
    total += weight;
    weight *= .5;
    frequency *= 2.07;
  }
  return sum / total;
}

// Creased noise: sharp crests where smooth noise folds over, like weathered ridgelines.
function ridged(noise, x, octaves = 4, sharpness = 1.4) {
  let sum = 0, weight = .5, frequency = 1, total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    sum += weight * (1 - Math.abs(noise(x * frequency + octave * 29.3) * 2 - 1)) ** sharpness;
    total += weight;
    weight *= .46;
    frequency *= 2.19;
  }
  return sum / total;
}

// A tiered conifer silhouette, slightly irregular so a forest never repeats.
function pine(x, ground, height, rand, tiers = 4) {
  const width = height * (.3 + rand() * .12);
  const trunk = Math.max(.45, width * .055);
  const rows = Array.from({ length: tiers }, (_, index) => {
    const t = (index + 1) / tiers;
    const spread = width / 2 * (.28 + .72 * t);
    return {
      y: ground - height * (.1 + .9 * (1 - t)),
      left: spread * (.84 + rand() * .32),
      right: spread * (.84 + rand() * .32),
      tuck: height * (.03 + rand() * .03),
    };
  });
  const points = [[x + (rand() - .5) * width * .06, ground - height]];
  rows.forEach((row, index) => {
    points.push([x - row.left, row.y]);
    if (index < rows.length - 1) points.push([x - row.left * .3, row.y - row.tuck]);
  });
  const skirt = rows.at(-1).y;
  points.push([x - trunk, skirt], [x - trunk, ground + 1], [x + trunk, ground + 1], [x + trunk, skirt]);
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index];
    if (index < rows.length - 1) points.push([x + row.right * .3, row.y - row.tuck]);
    points.push([x + row.right, row.y]);
  }
  return polygon(points, height > 16);
}

export function composeLandscape(W, H, seed = 7) {
  const rand = seeded(seed * 9973 + 11);
  const noise = Array.from({ length: 24 }, (_, index) => valueNoise(seed * 131 + index * 977));
  const aspect = W / H;
  const portrait = aspect < .85;
  // Feature width grows more slowly than the screen, so phones show fewer peaks rather than squeezed ones.
  const u = Math.sqrt(W * 1440);
  // Tall screens get gentler relief instead of vertically stretched mountains.
  const k = Math.sqrt(clamp(aspect / 1.5, .5, 1));
  const detail = clamp(Math.min(W, H * 1.6) / 1440, .55, 1.35);
  const sunX = W * (portrait ? .7 : .74);
  const step = Math.max(2, W / 600);
  const xs = [];
  for (let x = -step * 2; x <= W + step * 2; x += step) xs.push(x);

  // A range: composed summits for the silhouette, weathered in proportion to height,
  // so forested bases stay smooth while crests break into shoulders and crags.
  function range(base, peaks, { floor, crag, n }) {
    const list = peaks.map(([fx, fh, left, right = left, sharp = 1.5]) => ({ x: fx * W, h: fh * H * k, left: left * u, right: right * u, sharp }));
    const tallest = Math.max(...list.map(peak => peak.h));
    const line = xs.map(x => {
      let shape = floor * H * k * fbm(noise[n], x / u * 1.4, 3);
      for (const peak of list) {
        const t = Math.abs(x - peak.x) / (x < peak.x ? peak.left : peak.right);
        if (t < 1) shape = Math.max(shape, peak.h * (1 - t) ** peak.sharp);
      }
      const shoulders = (fbm(noise[n + 1], x / u * 9, 5) - .5) * 1.1;
      const crags = (ridged(noise[n + 2], x / u * 26, 3) - .42) * .34;
      const height = Math.max(0, shape * (1 + crag * (shoulders + crags)));
      return [x, base * H - height, height];
    });
    return { line, base: base * H, top: base * H - tallest * 1.3, tallest };
  }

  const peaks = portrait ? {
    distant: [[.2, .16, .3, .35], [.62, .18, .3], [1, .15, .3]],
    far: [[.08, .13, .22, .25], [.45, .15, .25, .22], [.7, .05, .1], [.92, .13, .22]],
    mid: [[.18, .22, .3, .34], [.6, .07, .14], [.74, .035, .08], [.97, .16, .24, .2]],
  } : {
    distant: [[.18, .15, .16, .2], [.4, .19, .18, .15], [.57, .15, .12, .16], [.8, .12, .14, .12], [.98, .16, .16]],
    far: [[.05, .12, .12, .14], [.21, .13, .12], [.46, .15, .14, .13], [.63, .095, .1, .09], [.745, .055, .07, .06], [.86, .14, .12, .15], [1.03, .1, .1]],
    mid: [[.11, .15, .13, .12], [.29, .245, .17, .22], [.47, .135, .1, .14], [.64, .07, .09, .08], [.765, .04, .06, .06], [.93, .17, .13, .16]],
  };
  const distant = range(.64, peaks.distant, { floor: .05, crag: .7, n: 0 });
  const far = range(.668, peaks.far, { floor: .055, crag: .9, n: 3 });
  const mid = range(.714, peaks.mid, { floor: .035, crag: 1, n: 6 });

  // Rim light belongs only to edges seen against the sky.
  const skyline = xs.map((_, index) => Math.min(distant.line[index][1], far.line[index][1], mid.line[index][1]));
  const rim = ({ line }) => {
    let d = '';
    let open = false;
    line.forEach(([x, y], index) => {
      const onSky = y <= skyline[index] + .5;
      if (onSky) d += `${open ? 'L' : 'M'}${n1(x)} ${n1(y)}`;
      open = onSky;
    });
    return d;
  };

  // Sunlit faces: from each summit down its right-hand slope to the next valley, with a spur back to the base.
  function faces({ line, base }) {
    const reach = Math.max(1, Math.round(u * .012 / step));
    const coarse = [];
    for (let index = 0; index < line.length; index += 2) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, index - reach); j <= Math.min(line.length - 1, index + reach); j++) {
        sum += line[j][1];
        count++;
      }
      coarse.push([sum / count, index]);
    }
    const prominence = H * k * .022;
    const turns = [];
    let seekingPeak = true;
    let best = coarse[0];
    for (const sample of coarse) {
      if (seekingPeak ? sample[0] < best[0] : sample[0] > best[0]) best = sample;
      else if (seekingPeak ? sample[0] > best[0] + prominence : sample[0] < best[0] - prominence) {
        turns.push([seekingPeak, best[1]]);
        seekingPeak = !seekingPeak;
        best = sample;
      }
    }
    turns.push([seekingPeak, best[1]]);
    let d = '';
    turns.forEach(([isPeak, from], index) => {
      if (!isPeak) return;
      const to = turns[index + 1]?.[1] ?? line.length - 1;
      const summit = line[from];
      const drop = base - summit[1];
      if (to - from < 3 || drop < H * k * .03) return;
      d += polygon([...line.slice(from, to + 1), [line[to][0] + drop * .08, base], [summit[0] - drop * (.26 + rand() * .14), base]]);
    });
    return d;
  }

  // Snow hugs the ridgeline near the tallest summits and streaks down the gullies.
  const snow = ({ line, tallest }, n) => {
    const threshold = tallest * .56;
    const upper = [];
    const lower = [];
    line.forEach(([x, y, height]) => {
      const cover = clamp((height - threshold) / (tallest - threshold));
      const streak = .25 + .75 * ridged(noise[n], x / u * 34, 3, 2.4);
      upper.push([x, y - 3 * Math.min(1, cover * 10)]);
      lower.push([x, y + cover * height * .46 * streak]);
    });
    return polygon([...upper, ...lower.reverse()]);
  };

  const waterTop = H * .728;
  const mirror = ({ line }) => polygon([[xs[0], waterTop], ...line.map(([x, y]) => [x, waterTop + (waterTop - y) * .78]), [xs.at(-1), waterTop]]);
  // Ripples: broken, uneven strokes that widen toward the viewer.
  let ripples = '';
  for (let y = waterTop + 5 * detail, gap = 4; y < H; gap *= 1.09, y += gap * detail) {
    const nearness = 1 + (y - waterTop) / (H - waterTop);
    for (let x = -10 + rand() * W * .2; x < W;) {
      const length = W * (.05 + rand() * .2) * nearness;
      ripples += `M${n1(x)} ${n1(y + (rand() - .5) * 1.5)}h${n1(length)}`;
      x += length + W * (.04 + rand() * .14);
    }
  }

  // The far shore: a low, uneven band of forest where the mountains meet the water.
  const shoreY = x => waterTop - H * (.003 + .009 * fbm(noise[9], x / u * 5, 3));
  let shore = polygon([[-10, waterTop + 1.5], ...xs.map(x => [x, shoreY(x)]), [W + 10, waterTop + 1.5]], false);
  for (let x = -4; x < W + 4; x += (2.2 + rand() * 4) * detail) {
    if (rand() < .22) continue;
    shore += pine(x, shoreY(x) + 1, (2.5 + rand() * 5) * detail, rand, 2);
  }

  // A low wooded spit on the right breaks the far shoreline and adds a middle distance.
  const spitFrom = W * (portrait ? .8 : .88);
  const spitEdge = H * .752;
  const spitTop = x => lerp(spitEdge, H * .742 - H * .007 * fbm(noise[10], x / u * 4, 3), smooth((x - spitFrom) / (W * .035)));
  let spit = polygon([[spitFrom - 4, spitEdge], ...xs.filter(x => x >= spitFrom).map(x => [x, spitTop(x)]), [W + 10, spitEdge]]);
  for (let x = spitFrom + W * .012; x < W + 6; x += (3 + rand() * 4.5) * detail) {
    if (rand() < .18) continue;
    spit += pine(x, spitTop(x) + 1, (4 + rand() * 7) * detail, rand, 3);
  }

  // Forest texture: staggered rows of treetops, each row its own strip, drawn from far to near.
  function canopy(edgeAt, fromX, toX, near) {
    const gap = 11 * detail;
    let highest = Infinity;
    for (let x = fromX; x <= toX; x += 16) highest = Math.min(highest, edgeAt(x));
    const count = Math.ceil((H - highest) / gap) + 1;
    const rows = [];
    for (let row = 1; row <= count; row++) {
      const top = [];
      let x = fromX - rand() * 8;
      while (x < toX + 8) {
        const ground = edgeAt(x) + row * gap;
        const width = (5 + rand() * 5) * detail * (1 + row * .035 * near);
        const tip = (7 + rand() * 8) * detail * (1 + row * .05 * near);
        top.push([x, ground], [x + width * .5, ground - tip]);
        x += width * (.78 + rand() * .3);
      }
      top.push([x, edgeAt(x) + row * gap]);
      const below = row * gap + gap * 2.4;
      const bottom = [];
      for (let bx = x; bx > fromX - 8; bx -= 24) bottom.push([bx, edgeAt(bx) + below]);
      bottom.push([fromX - 8, edgeAt(fromX - 8) + below]);
      rows.push({ d: polygon([...top, ...bottom], false), depth: row / count, jitter: rand() });
    }
    return rows;
  }

  // A forested promontory on the left: a rounded headland that curves down to the water.
  const noseX = W * (portrait ? .56 : .5);
  const edgeEnd = noseX - W * .07;
  const promTop = x => H * (.724 + .014 * x / W) - H * .03 * k * fbm(noise[12], x / u * 2.6, 4);
  const promEdge = xs.filter(x => x <= edgeEnd).map(x => [x, promTop(x)]);
  const [ex, ey] = promEdge.at(-1);
  const nose = Array.from({ length: 18 }, (_, index) => cubic([ex, ey], [noseX - W * .01, ey + H * .002], [noseX + W * .012, ey + H * .02], [noseX - W * .004, ey + H * .045], (index + 1) / 18));
  const noseEnd = nose.at(-1);
  const landfall = [W * (portrait ? .22 : .28), H + 12];
  // Below the headland the shore bulges, tucks into a small bay, then runs down behind the rocks.
  const bay = [W * (portrait ? .4 : .38), H * .87];
  const shoreline = [
    ...Array.from({ length: 18 }, (_, index) => cubic(noseEnd, [noseEnd[0] + W * .004, H * .8], [bay[0] + W * .07, H * .82], bay, (index + 1) / 18)),
    ...Array.from({ length: 14 }, (_, index) => cubic(bay, [bay[0] - W * .03, H * .9], [landfall[0] + W * .05, H * .95], landfall, (index + 1) / 14)),
  ];
  const promontory = polygon([...promEdge, ...nose, ...shoreline, [-12, H + 12]]);
  const topLine = [...promEdge, ...nose];
  const promTopAt = x => {
    for (let index = 1; index < topLine.length; index++) {
      const [x1, y1] = topLine[index - 1];
      const [x2, y2] = topLine[index];
      if (x >= Math.min(x1, x2) && x <= Math.max(x1, x2)) return lerp(y1, y2, (x - x1) / (x2 - x1 || 1));
    }
    return x < topLine[0][0] ? topLine[0][1] : noseEnd[1];
  };
  let promPines = '';
  for (let x = -6; x < noseX; x += (3.5 + rand() * 5) * detail) {
    if (rand() < .15) continue;
    promPines += pine(x, promTopAt(x) + 1.5, (7 + rand() * 9) * detail, rand, 3);
  }
  const promRows = canopy(promTopAt, -10, noseX + W * .02, 1);

  // A rounded, wooded hill on the right.
  const rightFrom = W * (portrait ? .8 : .86);
  const rightCrest = x => H * .79 - H * .03 * k * fbm(noise[13], x / u * 2.2 + 20, 4);
  const rightY = x => lerp(H + 10, rightCrest(x), Math.sqrt(1 - (1 - clamp((x - rightFrom) / (W * 1.04 - rightFrom))) ** 2));
  const rightHill = areaBelow(xs.filter(x => x >= rightFrom).map(x => [x, rightY(x)]), H + 12);
  let rightPines = '';
  for (let x = rightFrom + (W - rightFrom) * .08; x < W + 8; x += (4 + rand() * 6) * detail) {
    if (rand() < .15) continue;
    const ground = rightY(x);
    if (ground > H - 4) continue;
    rightPines += pine(x, ground + 1.5, (9 + rand() * 12) * detail, rand, 3);
  }
  const rightRows = canopy(rightY, rightFrom, W + 10, 1.2);

  // Foreground rock: broad angular planes, each shaded by how squarely it faces the sun on the right.
  const knoll = W * (portrait ? .1 : .075);
  const rockTo = W * (portrait ? .48 : .33);
  const ledge = lerp(knoll, rockTo, .5);
  const rockBase = x => (x < knoll
    ? lerp(H * .8, H * .768, smooth((x + W * .03) / (knoll + W * .03)))
    : lerp(H * .768, H + 14, smooth((x - knoll) / (rockTo - knoll)) ** 1.15) - H * .02 * Math.exp(-(((x - ledge) / (W * .035)) ** 2)));
  const rock = [];
  for (let x = -16; x <= rockTo + 30; x += (18 + rand() * 32) * detail) rock.push([x, rockBase(x) - (rand() - .3) * 16 * detail]);
  const spine = rock.map(([x, y]) => [x + (rand() - .5) * 12 * detail, y + (24 + rand() * 28) * detail]);
  const bed = spine.map(([x, y]) => [x + (rand() - .5) * 14 * detail, y + (30 + rand() * 40) * detail]);
  const facets = Array.from({ length: 5 }, () => '');
  for (let index = 0; index < rock.length - 1; index++) {
    const [ax, ay] = rock[index];
    const [bx, by] = rock[index + 1];
    const facing = clamp(.45 + (by - ay) / (bx - ax) * 1.3);
    facets[Math.round(facing * 4)] += polygon([rock[index], rock[index + 1], spine[index + 1], spine[index]]);
    facets[Math.round(facing * 2)] += polygon([spine[index], spine[index + 1], bed[index + 1], bed[index]]);
  }
  const slabs = ['', '', ''];
  const slab = (cx, ground, size) => {
    const a = [cx - size * 1.08, ground];
    const b = [cx - size * .96, ground - size * .5];
    const c = [cx - size * .3, ground - size * .86];
    const d = [cx + size * .58, ground - size * .72];
    const e = [cx + size, ground - size * .3];
    const f = [cx + size * 1.04, ground];
    const inner = [cx + size * .32, ground - size * .38];
    slabs[0] += polygon([a, b, c, d, e, f]);
    slabs[1] += polygon([b, c, d, inner, [cx - size * .38, ground - size * .46]]);
    slabs[2] += polygon([d, e, f, [cx + size * .3, ground], inner]);
  };
  slab(W * (portrait ? .07 : .045), H * 1.01, (portrait ? 58 : 84) * detail);
  const smallSlab = W * (portrait ? .3 : .19);
  slab(smallSlab, rockBase(smallSlab) + 18 * detail, (portrait ? 26 : 38) * detail);
  let pines = '';
  (portrait ? [[-.04, .8], [.035, 1]] : [[-.05, .72], [-.017, 1], [.031, .62]]).forEach(([offset, scale]) => {
    const x = knoll + W * offset;
    pines += pine(x, rockBase(x) + 3, H * .2 * scale * (portrait ? .8 : 1) * (.92 + rand() * .16), rand, 7);
  });

  let glints = '';
  for (let index = 0, count = Math.round(W / 10); index < count; index++) {
    const t = rand() ** 1.5;
    const y = waterTop + 4 + (H - waterTop) * t * .9;
    const spread = u * (.012 + .09 * t) * (rand() < .75 ? 1 : 2.6);
    const x = sunX + (rand() * 2 - 1) * spread;
    const length = (3 + rand() * 18) * (.6 + t * 1.4) * detail;
    glints += `M${n1(x - length / 2)} ${n1(y)}h${n1(length)}`;
  }

  const stars = [[], []];
  for (let index = 0, count = Math.min(240, Math.round(W * H / 7500)); index < count; index++) {
    const x = rand() * W;
    const y = rand() ** 1.5 * H * .5;
    const radius = .45 + rand() ** 4 * 1.2;
    const opacity = (.25 + rand() * .6) * Math.sqrt(1 - y / (H * .56));
    stars[index % 2].push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="${radius.toFixed(2)}" opacity="${opacity.toFixed(2)}"/>`);
  }

  let sunSky = Infinity;
  xs.forEach((x, index) => { if (Math.abs(x - sunX) < u * .02) sunSky = Math.min(sunSky, skyline[index]); });
  const sunSize = clamp(u * .042, 36, 88);

  return {
    W, H, sunX, waterTop,
    ranges: [['distant', distant], ['far', far], ['mid', mid]].map(([name, r]) => ({
      name, top: r.top, base: r.base,
      path: areaBelow(r.line, H + 10), faces: faces(r), rim: rim(r),
      snow: name === 'distant' ? '' : snow(r, name === 'far' ? 15 : 16),
    })),
    reflectFar: mirror(far), reflectMid: mirror(mid), ripples,
    column: { cx: sunX, cy: waterTop + (H - waterTop) * .34, rx: u * .026, ry: (H - waterTop) * .42 },
    glints, shore, spit,
    promontory, promPines, promRows, promEdge: polyline(topLine),
    rightHill, rightPines, rightRows,
    rockMass: areaBelow(rock, H + 14), rockEdge: polyline(rock), facets, slabs, pines,
    stars: stars.map(group => group.join('')),
    sun: { x: sunX, y: sunSky + sunSize * .2, size: sunSize, travel: H * .2, sink: H * .045 },
  };
}

export const palettes = {
  dusk: {
    distant: { fill: ['#7d6a6f', '#64585f'], face: ['#e3a07a', .16], rim: ['#ffc58f', .6] },
    far: { fill: ['#5e5058', '#473f4a'], face: ['#c98a6a', .14], snow: ['#9a8f98', .38], rim: ['#ffb67c', .55] },
    mid: { fill: ['#403b46', '#2c2d37'], face: ['#9c6a58', .13], snow: ['#7f7682', .42], rim: ['#f2a46c', .5] },
    shore: '#23262e', spit: '#1f222a', glare: ['#f0b27e', .3],
    water: ['#c98d60', '#6a5352', '#1f2530'], reflectFar: ['#5a4d55', .42], reflectMid: ['#2b2c36', .55], ripple: ['#9a7462', .22],
    column: ['#ffcf96', .75], glint: ['#ffd3a1', .35],
    prom: '#15181e', promTrees: ['#262a33', '#13161c'], promRim: ['#e89c67', .14],
    right: '#14171d', rightTrees: ['#232730', '#121519'],
    rock: ['#0e1014', '#2c2b30'], rockRim: ['#d58e5c', .12], pine: '#0f1216',
  },
  day: {
    distant: { fill: ['#c9bcc3', '#e3d3cc'], face: ['#fff6ee', .5], rim: ['#fff3dc', .85] },
    far: { fill: ['#ab9ea8', '#cbbbb8'], face: ['#fbf1ea', .45], snow: ['#fbf6f2', .85], rim: ['#fff0d4', .8] },
    mid: { fill: ['#8a808c', '#ad9fa0'], face: ['#f1e5dd', .4], snow: ['#fbf7f4', .92], rim: ['#ffe7c2', .8] },
    shore: '#6f6b72', spit: '#66636b', glare: ['#fffaf0', .65],
    water: ['#fbe4c6', '#d4bfb4', '#7b7881'], reflectFar: ['#cbbab8', .38], reflectMid: ['#958a93', .4], ripple: ['#f6e2cf', .32],
    column: ['#fffaf0', .95], glint: ['#fffdf6', .7],
    prom: '#43414a', promTrees: ['#7a777f', '#44424b'], promRim: ['#ffd9a6', .5],
    right: '#403e47', rightTrees: ['#716e77', '#3e3c45'],
    rock: ['#35333a', '#8f8079'], rockRim: ['#ffcf98', .4], pine: '#37353c',
  },
};

function renderLand(s, p, id) {
  const { W, H, waterTop, column } = s;
  const sunStop = s.sunX / W;
  const gradient = (name, y1, y2, stops) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="${n1(y1)}" x2="0" y2="${n1(y2)}">${stops.map(([offset, color, opacity = 1]) => `<stop offset="${offset}" stop-color="${color}"${opacity < 1 ? ` stop-opacity="${opacity}"` : ''}/>`).join('')}</linearGradient>`;
  const sunward = (name, [color, opacity], reach) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="${clamp(sunStop - reach).toFixed(3)}" stop-color="${color}" stop-opacity="0"/><stop offset="${sunStop.toFixed(3)}" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="${clamp(sunStop + reach).toFixed(3)}" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
  const rows = (list, [far, near]) => list.map(({ d, depth, jitter }) => `<path d="${d}" fill="${mix(mix(far, near, depth), jitter > .5 ? near : far, .14)}"/>`).join('');
  const defs = [];
  const layers = [];
  s.ranges.forEach(r => {
    const c = p[r.name];
    defs.push(
      gradient(r.name, r.top, r.base, [[0, c.fill[0]], [1, c.fill[1]]]),
      gradient(`${r.name}Face`, r.top, r.base, [[0, c.face[0], c.face[1]], [1, c.face[0], 0]]),
      sunward(`${r.name}Rim`, c.rim, .32),
      `<clipPath id="${id}${r.name}Clip"><path d="${r.path}"/></clipPath>`,
    );
    layers.push(`<path d="${r.path}" fill="url(#${id}${r.name})"/>`);
    if (r.faces) layers.push(`<path d="${r.faces}" fill="url(#${id}${r.name}Face)" clip-path="url(#${id}${r.name}Clip)"/>`);
    if (r.snow && c.snow) layers.push(`<path d="${r.snow}" fill="${c.snow[0]}" fill-opacity="${c.snow[1]}" clip-path="url(#${id}${r.name}Clip)"/>`);
    if (r.rim) layers.push(`<path d="${r.rim}" fill="none" stroke="url(#${id}${r.name}Rim)" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>`);
  });
  defs.push(
    gradient('water', waterTop, H, [[0, p.water[0]], [.32, p.water[1]], [1, p.water[2]]]),
    gradient('reflectFar', waterTop, waterTop + H * .17, [[0, p.reflectFar[0], p.reflectFar[1]], [1, p.reflectFar[0], 0]]),
    gradient('reflectMid', waterTop, waterTop + H * .15, [[0, p.reflectMid[0], p.reflectMid[1]], [1, p.reflectMid[0], 0]]),
    `<radialGradient id="${id}column"><stop offset="0" stop-color="${p.column[0]}" stop-opacity="${p.column[1]}"/><stop offset="1" stop-color="${p.column[0]}" stop-opacity="0"/></radialGradient>`,
    `<clipPath id="${id}waterClip"><rect x="-2" y="${n1(waterTop)}" width="${W + 4}" height="${n1(H - waterTop + 2)}"/></clipPath>`,
    `<clipPath id="${id}promClip"><path d="${s.promontory}"/></clipPath><clipPath id="${id}rightClip"><path d="${s.rightHill}"/></clipPath>`,
    sunward('promRim', p.promRim, .6),
  );
  layers.push(
    `<rect x="-2" y="${n1(waterTop)}" width="${W + 4}" height="${n1(H - waterTop + 2)}" fill="url(#${id}water)"/>`,
    `<g clip-path="url(#${id}waterClip)"><path d="${s.reflectFar}" fill="url(#${id}reflectFar)"/><path d="${s.reflectMid}" fill="url(#${id}reflectMid)"/><path d="${s.ripples}" stroke="${p.ripple[0]}" stroke-opacity="${p.ripple[1]}" stroke-width="1.2"/>`
      + `<ellipse cx="${n1(column.cx)}" cy="${n1(column.cy)}" rx="${n1(column.rx)}" ry="${n1(column.ry)}" fill="url(#${id}column)"/>`
      + `<ellipse cx="${n1(column.cx)}" cy="${n1(column.cy * .96 + waterTop * .04)}" rx="${n1(column.rx * .32)}" ry="${n1(column.ry * .8)}" fill="url(#${id}column)"/>`
      + `<path d="${s.glints}" stroke="${p.glint[0]}" stroke-opacity="${p.glint[1]}" stroke-width="1.1" stroke-linecap="round"/></g>`,
    `<path d="${s.shore}" fill="${p.shore}"/>`,
    `<path d="M-2 ${n1(waterTop + 2.2)}H${W + 2}" stroke="${p.glare[0]}" stroke-opacity="${p.glare[1]}" stroke-width="1"/>`,
    `<path d="${s.spit}" fill="${p.spit}"/>`,
    `<path d="${s.promontory}" fill="${p.prom}"/><path d="${s.promPines}" fill="${p.promTrees[0]}"/><g clip-path="url(#${id}promClip)">${rows(s.promRows, p.promTrees)}</g>`,
    `<path d="${s.promEdge}" fill="none" stroke="url(#${id}promRim)" stroke-width="1.2"/>`,
    `<path d="${s.rightHill}" fill="${p.right}"/><path d="${s.rightPines}" fill="${p.rightTrees[0]}"/><g clip-path="url(#${id}rightClip)">${rows(s.rightRows, p.rightTrees)}</g>`,
    `<path d="${s.rockMass}" fill="${p.rock[0]}"/>${s.facets.map((d, level) => (d ? `<path d="${d}" fill="${mix(p.rock[0], p.rock[1], level / 4 * .85)}"/>` : '')).join('')}`,
    `<path d="${s.slabs[0]}" fill="${mix(p.rock[0], p.rock[1], .12)}"/><path d="${s.slabs[1]}" fill="${mix(p.rock[0], p.rock[1], .45)}"/><path d="${s.slabs[2]}" fill="${mix(p.rock[0], p.rock[1], .85)}"/>`,
    `<path d="${s.pines}" fill="${p.pine}"/>`,
    `<path d="${s.rockEdge}" fill="none" stroke="${p.rockRim[0]}" stroke-opacity="${p.rockRim[1]}" stroke-width="1.2" stroke-linejoin="round"/>`,
  );
  return `<defs>${defs.join('')}</defs>${layers.join('')}`;
}

const svg = (W, H, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMax slice">${body}</svg>`;

export function drawLandscape(W, H, { seed = 7 } = {}) {
  const scene = composeLandscape(W, H, seed);
  return {
    dusk: svg(W, H, renderLand(scene, palettes.dusk, 'd')),
    day: svg(W, H, renderLand(scene, palettes.day, 'm')),
    stars: scene.stars.map(group => svg(W, H, `<g fill="#f3ebe2">${group}</g>`)),
    sun: scene.sun,
  };
}

// The same dusk composition as one self-contained image, for the no-JavaScript fallback.
export function drawFallback(W, H, { seed = 7 } = {}) {
  const scene = composeLandscape(W, H, seed);
  const { sun } = scene;
  const sky = `<defs><linearGradient id="fbsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11151f"/><stop offset=".26" stop-color="#1c1f2b"/><stop offset=".44" stop-color="#332d36"/><stop offset=".56" stop-color="#6b4a44"/><stop offset=".64" stop-color="#b3714c"/><stop offset=".71" stop-color="#e59e68"/><stop offset=".76" stop-color="#f2b57f"/></linearGradient>
<radialGradient id="fbglow"><stop offset="0" stop-color="#ffc98e" stop-opacity=".7"/><stop offset=".35" stop-color="#ffab6e" stop-opacity=".22"/><stop offset="1" stop-color="#ffab6e" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#fbsky)"/><g fill="#f3ebe2">${scene.stars.join('')}</g>
<circle cx="${n1(sun.x)}" cy="${n1(sun.y)}" r="${n1(sun.size * 4.5)}" fill="url(#fbglow)"/><circle cx="${n1(sun.x)}" cy="${n1(sun.y)}" r="${n1(sun.size / 2)}" fill="#fff4dc"/>`;
  return svg(W, H, sky + renderLand(scene, palettes.dusk, 'fb'));
}
