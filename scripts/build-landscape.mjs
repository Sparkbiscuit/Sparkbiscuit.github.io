// Regenerates assets/landscape.svg: the dusk scene shown before JavaScript draws the live one, and without it.
// Usage: node scripts/build-landscape.mjs
import { writeFileSync } from 'node:fs';
import { drawFallback } from '../landscape-art.mjs';

const file = new URL('../assets/landscape.svg', import.meta.url);
const svg = drawFallback(1200, 750);
writeFileSync(file, `${svg}\n`);
console.log(`Built ${file.pathname} (${Math.round(svg.length / 1024)} KB)`);
