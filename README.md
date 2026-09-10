# sparkbiscuit.me

A static GitHub Pages site for apps by Nicholas Christoforakis.

- `/` — Sparkbiscuit home
- `/filuma/` — Filuma for iPhone and iPad
- `/privacy/` — Filuma privacy policy (established App Store URL)
- `/filuma/privacy/` — redirect to `/privacy/`
- `/meds/` — Meds Ahead for iPhone
- `/meds/privacy/` — Meds Ahead privacy policy
- `/meds/support/` — Meds Ahead support

The repository name remains `Sparkbiscuit.github.io`; `CNAME` configures
`sparkbiscuit.me`. No framework, build step, external font service, or animation
library is needed to serve the site.

## Design and motion

`tokens.css` holds the palette and native typography. `experience.css` adds the
current product presentation over the established base styles. `documents.css`
provides the shared privacy and support reading layout.

Filuma opens in an original vector landscape, with a 2.6-second luminous thread
that resolves into a scroll arrow. Native sticky positioning holds the scenery
while the introduction scrolls over it. Scroll position controls the separate
sun, daylight, mist, and title layers. The scenery leaves with the introduction.
Below it, product screens, a focus ring, and a field of woven threads respond to
scrolling. `motion.js` coalesces scroll work into animation frames and observes
screen elements before updating them. There is no scroll hijacking or autoplay
carousel. The animation clock stops after the drawing finishes.

`assets/landscape.svg` is reproducible with `python3 scripts/build-landscape.py`.
`landscape.js` enhances the static artwork into independently styled layers.
It keeps the image fallback if enhancement fails. Mobile has separately tuned
ridge proportions. The artwork uses no generated raster assets.

Product images are real screenshots. Filuma includes dark and light appearances,
a native screenshot dialog, keyboard navigation, and focus restoration. The
site describes the current app release, as confirmed by Nicholas.

Meds Ahead uses a cooler daylight palette and an interactive supply illustration.
It takes a hypothetical tablet count and displays arithmetic for a fixed example
schedule. It does not solicit, transmit, or store health information.

## Accessibility and fallbacks

Reduced motion uses a static opening, removes sticky scene progression and
spatial effects, and keeps all content and controls available. Content is visible
before JavaScript runs. Without JavaScript, static artwork, app descriptions,
screenshot links, App Store links, and legal/support routes remain available;
interactive illustrations stay hidden. Controls have native keyboard behavior,
visible focus, and text-based result announcements.

## Local development

Run `python3 -m http.server 8766 --bind 127.0.0.1` and open
`http://127.0.0.1:8766/`.

Run `node --test tests/planning.test.mjs` for the scheduling example's 2,560
constraint combinations and boundary cases. Run `python3 scripts/check-site.py`
for route, asset, metadata, and release-language checks.

Visual checks cover 320, 375, 414, 768, and desktop widths, the opening and sunrise,
planning shortfall and reset, supply arithmetic, dark/light screenshots, dialog
arrow keys, Escape, and restored keyboard focus.
