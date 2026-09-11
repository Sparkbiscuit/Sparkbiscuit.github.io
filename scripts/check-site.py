"""Dependency-free static checks for the GitHub Pages routes, their references, and the site's copy rules."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import re

ROOT = Path(__file__).resolve().parents[1]
PAGES = ['index.html', 'filuma/index.html', 'meds/index.html', 'privacy/index.html',
         'filuma/privacy/index.html', 'meds/privacy/index.html', 'meds/support/index.html']
PRODUCT_PAGES = {'index.html', 'filuma/index.html', 'meds/index.html'}
# Copy that shouldn't come back: outdated release wording, helper captions,
# and the site named as anything other than its address.
BANNED = [r'\bpreview\b', r'\bNick Christoforakis\b', r'Made by Sparkbiscuit', r'upcoming.*?1\.4',
          r'sparkbiscuit(?!\.me)', r'Follow the thread', r'little space changes everything',
          r'Explore the screens', r'Try a little what-if', r'Tap a day', r'Swipe the week']


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path, self.ids, self.refs, self.text, self.meta = path, set(), [], [], []
        self.h1, self.canonical, self.title, self.duplicates, self.eyebrows = 0, False, False, [], 0
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            if attrs['id'] in self.ids:
                self.duplicates.append(attrs['id'])
            self.ids.add(attrs['id'])
        if tag == 'h1':
            self.h1 += 1
        if tag == 'title':
            self.title = True
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical = True
        if tag == 'meta' and attrs.get('content'):
            self.meta.append(attrs['content'])
        if 'eyebrow' in (attrs.get('class') or '').split():
            self.eyebrows += 1
        for attr in ('src', 'href'):
            if attrs.get(attr):
                self.refs.append(attrs[attr])
        if tag == 'img':
            assert 'alt' in attrs, f'{self.path}: image without alternative text'

    def handle_data(self, data):
        self.text.append(data)


pages = {ROOT / name: Page(ROOT / name) for name in PAGES}
errors, checked = [], 0
for path, page in pages.items():
    relative = path.relative_to(ROOT)
    if not page.title or not page.canonical:
        errors.append(f'{relative}: missing title/canonical')
    if str(relative) != 'filuma/privacy/index.html' and page.h1 != 1:
        errors.append(f'{relative}: expected one h1, found {page.h1}')
    if page.duplicates:
        errors.append(f'{relative}: duplicate IDs {page.duplicates}')
    if str(relative) in PRODUCT_PAGES and page.eyebrows:
        errors.append(f'{relative}: {page.eyebrows} eyebrow caption(s); name features inline instead')
    copy = ' '.join(page.text + page.meta)
    for pattern in BANNED:
        match = re.search(pattern, copy, re.I)
        if match:
            errors.append(f'{relative}: copy rule "{pattern}" matched "{match.group(0)}"')
    for ref in page.refs:
        url = urlsplit(ref)
        if url.scheme or url.netloc:
            continue
        target = ROOT / unquote(url.path.lstrip('/')) if url.path.startswith('/') else path.parent / unquote(url.path)
        if not url.path:
            target = path
        if target.is_dir():
            target /= 'index.html'
        if not target.is_file():
            errors.append(f'{relative}: missing {ref}')
        elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
            errors.append(f'{relative}: missing anchor {ref}')
        checked += 1

for path in ROOT.rglob('*.css'):
    if '.git' in path.parts:
        continue
    for ref in re.findall(r'url\([\'\"]?([^\)\'\"]+)', path.read_text()):
        url = urlsplit(ref)
        if url.scheme or url.netloc or ref.startswith('#'):
            continue
        target = ROOT / url.path.lstrip('/') if url.path.startswith('/') else path.parent / url.path
        if not target.is_file():
            errors.append(f'{path.relative_to(ROOT)}: missing {ref}')
        checked += 1

if errors:
    raise SystemExit('\n'.join(errors))
print(f'PASS: {len(pages)} routes, {checked} local references, headings, canonical URLs, image alt text, and copy rules.')
