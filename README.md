# sparkbiscuit.me

Source for [sparkbiscuit.me](https://sparkbiscuit.me) — a static GitHub Pages
site for Sparkbiscuit apps.

- `/` — studio home (Filuma and Meds Ahead)
- `/filuma/` — Filuma product page
- `/privacy/` — **Filuma privacy policy** (App Store URL; do not move)
- `/meds/` — Meds Ahead product page
- `/meds/privacy/` — Meds Ahead privacy policy
- `/meds/support/` — Meds Ahead support

The repo name must stay `Sparkbiscuit.github.io`. GitHub Pages serves the apex
domain via `CNAME`.

## Filuma 1.4 preview

The studio and Filuma pages use `tokens.css` and `studio.css`. The approved
landscape artwork appears intact in wide and square formats. Product images
are unretouched simulator screenshots from the 1.4.0 build 10 release package,
with matching dark and light versions. Keep the upcoming-update wording until
1.4 is available on the App Store.

The Filuma page includes an interactive example week, appearance controls, and
a native screenshot dialog. The example is deliberately bounded: one-hour
sessions, two per day, and Sunday as the optional preferred buffer. It does not
run the production Swift scheduler or store visitor input. All product copy,
navigation, screenshot links, and App Store links work without JavaScript.
Reduced motion disables smooth scrolling and decorative transitions.

Preview locally with `python3 -m http.server 8766`, then open
`http://localhost:8766/`. Run the scheduling illustration checks with
`node --test tests/planning.test.mjs` (2,560 constraint combinations plus boundary
examples). Browser verification covers 320, 390, 768, and desktop widths,
keyboard effort changes, capacity shortfall, reset, dark/light images, dialog
arrow keys, Escape, and focus return.
