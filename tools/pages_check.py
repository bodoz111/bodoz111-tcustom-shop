# The layout check before a push: every kind of page in a real browser at 320, 393 and 1280 px, on the local preview
# (tools/preview.mjs). It reports what is wider than the screen, what is cut by its box, and links and buttons too
# small for a finger, and keeps a picture of each page in shots/.
# Run: python3 tools/pages_check.py http://localhost:8788 <admin cookie value> [page ...]
import sys, json
from playwright.sync_api import sync_playwright
BASE, ADMIN, ONLY = sys.argv[1], sys.argv[2], sys.argv[3:]
PAGES = [('home', '/'), ('home-ro', '/ro'), ('list', '/shop/ibsb'), ('list-all', '/shop/all'), ('list-2', '/shop/all?pagina=2'), ('department', '/ro/magazin/tricouri?design=stamps'), ('filtered', '/shop/hoodies?culoare=navy&ordine=pret-mare'),
         ('houses', '/shop/houses'), ('house', '/ro/magazin/transilvania'), ('search', '/shop/all?q=mug'), ('none', '/shop/all?q=zzz'), ('product', '/shop/p/146-varsity'), ('product-ro', '/ro/magazin/p/71-t-bear?c=white'), ('product-flat', '/shop/p/19-varsity'),
         ('basket', '/shop/basket'), ('withdrawal', '/shop/withdrawal'), ('gone', '/nope')]
PROBE = '''() => {
  const w = document.documentElement.clientWidth, out = { wider: document.documentElement.scrollWidth - w, over: [], small: [], cut: [] };
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const name = (e) => (e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '') + ' "' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '"');
  for (const e of document.querySelectorAll('body *')) {
    if (!seen(e)) continue;
    const r = e.getBoundingClientRect();
    if ((r.right > w + 1 || r.left < -1) && !e.closest('.depts, .picks, .dz-panel, .scroll, .sr, .skip, .drawer, .facets')) out.over.push(name(e) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    if (e.matches('a, button, select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), summary') && !e.closest('.sr, .skip') && (r.height < 40 || (r.width < 40 && e.matches('button, .ib, .cart'))) && !e.closest('p, .doc, .qty, .what, .dots') ) out.small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 1 && !e.closest('.sr')) out.cut.push(name(e));
  }
  out.over = out.over.slice(0, 6); out.small = [...new Set(out.small)].slice(0, 8); out.cut = out.cut.slice(0, 6); return out; }'''
report = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-background-networking', '--disable-sync', '--no-first-run', '--disable-component-update'])
    for w, h in ((320, 640), (393, 852), (1280, 900)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1); ctx.add_cookies([{'name': 'tcustom-admin', 'value': ADMIN, 'url': BASE}]); pg = ctx.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        failed = []; pg.on('response', lambda r: failed.append(f'{r.status} {r.url.replace(BASE, "")}') if r.status >= 400 and '/nope' not in r.url else None)
        for name, at in PAGES:
            if ONLY and name not in ONLY: continue
            if name == 'basket':   # something in the basket first: a size chosen and added on the product's page
                pg.goto(BASE + '/shop/p/146-varsity'); pg.locator('.chips.sizes .chip').nth(1).click()
                (pg.locator('.buybar .btn') if w < 1000 else pg.locator('.pp-go > .btn')).click(); pg.locator('[data-added] a.btn').click(); pg.wait_for_url('**/shop/basket'); pg.wait_for_selector('.cart-sum', timeout=15000)
            else: pg.goto(BASE + at)
            pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(250)
            # pictures further down load when they come near the screen: the page is walked once, top to bottom
            # (a picture inside something not shown at this width, or inside a closed <details>, is never fetched, and is not waited for)
            pg.evaluate('''async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); await Promise.all([...document.images].filter((i) => i.checkVisibility()).map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))); }'''); pg.wait_for_timeout(150)
            broken = pg.evaluate('[...document.images].filter((i) => i.checkVisibility() && !i.naturalWidth).map((i) => i.getAttribute("src"))')
            r = pg.evaluate(PROBE); fonts = pg.evaluate('[...document.fonts].filter(f => f.status === "loaded").map(f => f.family).filter((x, n, a) => a.indexOf(x) === n)')
            bad = {k: v for k, v in r.items() if v}
            if errors: bad['errors'] = errors[:4]
            if failed: bad['failed'] = failed[:4]
            if broken: bad['pictures'] = broken[:4]
            if 'Archivo' not in ''.join(fonts): bad['fonts'] = fonts
            report[f'{name}-{w}'] = bad or 'ok'; errors.clear(); failed.clear()
            pg.screenshot(path=f'shots/{name}-{w}.png', full_page=True)
        if (not ONLY or 'menu' in ONLY) and w < 1000:
            # the phone's menu and the filters' sheet open over the page and stay inside the screen
            pg.goto(BASE + '/'); pg.click('.menu-btn'); pg.wait_for_timeout(150); report[f'menu-{w}'] = {'open': pg.locator('#drawer .drawer-in').is_visible(), 'wider': pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')}; pg.screenshot(path=f'shots/menu-{w}.png')
            pg.goto(BASE + '/shop/t-shirts'); pg.click('[data-facets-open]'); pg.wait_for_timeout(150); report[f'filters-{w}'] = {'open': pg.locator('.facets.open form').is_visible(), 'wider': pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')}; pg.screenshot(path=f'shots/filters-{w}.png')
            pg.goto(BASE + '/shop/all'); pg.click('.find-btn'); pg.wait_for_timeout(150); report[f'seek-{w}'] = {'open': pg.locator('.find input').is_visible(), 'wider': pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')}; pg.screenshot(path=f'shots/seek-{w}.png')
        ctx.close()
    b.close()
print(json.dumps(report, ensure_ascii=False, indent=1))
