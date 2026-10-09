# sparkbiscuit.me

A static GitHub Pages site for apps by Nicholas Christoforakis.

- `/`: home
- `/filuma/`: Filuma for iPhone and iPad
- `/privacy/`: Filuma privacy policy (the established App Store URL)
- `/filuma/privacy/`: redirect to `/privacy/`
- `/meds/`: Meds Ahead for iPhone
- `/meds/privacy/`: Meds Ahead privacy policy
- `/meds/support/`: Meds Ahead support

The repository name remains `Sparkbiscuit.github.io`; `CNAME` configures
`sparkbiscuit.me`. No framework, build step, external font service, or animation
library is needed to serve the site.

## Structure

- `site.css` styles the home page, Filuma, and Meds Ahead: native type, soft
  tonal tiles without outlines, and the hooks the motion script drives.
- `documents.css` styles the privacy and support pages on its own.
- `motion.js` is the one scroll engine. Each animation frame measures the
  elements in view, then writes CSS variables, so scrolling only changes
  `transform` and `opacity`.
  - `data-parallax="n"` lets a boxed element drift up to `n` pixels against the scroll.
  - `data-scrub="start end"` sets `--progress` from the moment the element's top
    crosses `start` (a fraction of the viewport height) to the moment its center
    reaches `end`, so scrubbed motion finishes where it is seen.
    - Add `center` (`data-scrub=".78 .4 center"`) to measure both points from the
      element's center, so tall figures play while their text is being read.
    - Progress eases toward the scroll position over a few frames, so mouse-wheel
      steps still read as continuous motion.
  - `data-words` brightens a statement word by word. `data-reveal` fades content in once.
- `landscape-art.mjs` draws the Filuma landscape as pure functions that return
  SVG, composed for the exact width and height it is shown at. Phones get a
  recomposed scene rather than a stretched one.
- `landscape.js` defines `<landscape-scene>`. It mounts the dusk and morning
  layers as images and exposes `--day` and `--rise` for the sunrise.
- `filuma/thread.js` draws the opening thread:
  - layered strokes for the glow and a leading light
  - knots that settle with a small spring
  - a loop that crosses itself, and an arrow grown from the tip in the same strokes
- `filuma/plan-demo.js` and `filuma/planning.mjs` run the planning example.
  `filuma/tour.js` runs the screenshot gallery, appearance switch, and viewer.
- `meds/supply-demo.js` and `meds/supply-demo.css` run the supply example, modeled on
  the app's Supply card, its low-supply reminder, and its "Why this date?" lines.

## Motion and fallbacks

**The Filuma opening.** The page opens at dusk. The thread draws in about 2.4
seconds and resolves into the scroll arrow. Scrolling then does four things:

1. The title fades.
2. The sun rises, and the sky warms through dawn into morning.
3. The story rises onto the brightening sky. Heading and copy fade in on their
   own positions, so neither is read against dark terrain.
4. The landscape lifts away as a rounded sheet.

**The interactive examples.** The Focus ring and Weave threads are scrubbed to
finish while in view. The planning and supply examples each demonstrate
themselves once, when they first come into view, and any interaction cancels
the demonstration.

**Reduced motion.** The opening appears finished, the content is static, and the
story sits on paper.

**Without JavaScript.** The pages remain complete. `assets/landscape.svg` stands
in for the live scene, screenshots are plain links, and the interactive examples
stay hidden. Regenerate that image with `node scripts/build-landscape.mjs`.

## Local development

Run `python3 -m http.server 8766 --bind 127.0.0.1` and open
`http://127.0.0.1:8766/`.

Run `node --test tests/planning.test.mjs` to check the scheduling example's 2,560
constraint combinations and boundary cases.

Run `python3 scripts/check-site.py` to check routes, local references, headings,
alt text, canonical URLs, and the copy rules:

- the site is named `sparkbiscuit.me`
- no helper captions
- no eyebrow labels on the product pages
