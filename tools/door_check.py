# A real browser at the door and in the admin's access page, on the local preview (tools/preview.mjs).
import sys, re, json
from playwright.sync_api import sync_playwright
BASE, ADMIN = sys.argv[1], sys.argv[2]
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-background-networking', '--disable-sync', '--no-first-run', '--disable-component-update'])
    # the door at three widths: nothing may be wider than the screen
    for w, h in ((320, 640), (393, 852), (1280, 800)):
        pg = b.new_page(viewport={'width': w, 'height': h}); pg.goto(BASE + '/'); pg.wait_for_timeout(200)
        out[f'door-{w}'] = {'status': pg.evaluate('document.title'), 'wider': pg.evaluate('document.documentElement.scrollWidth') - w,
                            'small_targets': pg.evaluate('''[...document.querySelectorAll('a,button,input[type=text],input[type=password]')].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44; }).map(e => e.tagName + ':' + Math.round(e.getBoundingClientRect().height))''')}
        pg.screenshot(path=f'shots/door-{w}.png'); pg.close()
    ctx = b.new_context(viewport={'width': 393, 'height': 852}); pg = ctx.new_page(); errors = []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ro'); out['ro'] = pg.inner_text('h1')
    pg.goto(BASE + '/shop'); pg.fill('#user', 'guest'); pg.fill('#pass', 'wrong-password'); pg.click('button[type=submit]'); pg.locator('[data-status]', has_text='not right').wait_for(timeout=30000)
    out['wrong'] = pg.inner_text('[data-status]'); pg.screenshot(path='shots/door-wrong.png')
    pg.fill('#pass', 'preview-pass'); pg.click('button[type=submit]'); pg.wait_for_load_state('load'); pg.wait_for_timeout(1500)
    out['after_right'] = {'door_cookie': any(c['name'] == 'tcustom-door' for c in ctx.cookies()), 'still_door': pg.locator('[data-door]').count()}
    out['errors_door'] = errors[:5]; ctx.close()
    # the owner's access page: a person is added through the form, with the key made in the browser
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); ctx.add_cookies([{'name': 'tcustom-admin', 'value': ADMIN, 'url': BASE}]); pg = ctx.new_page(); errors = []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/admin/acces'); out['acces_h1'] = pg.inner_text('h1')
    pg.fill('#d-user', 'profesor.test'); pg.fill('#d-parola', 'o-parola-lunga'); pg.fill('#d-nota', 'Profesor, cont de probă'); pg.click('[data-door-add] button[type=submit]')
    pg.wait_for_url(re.compile(r'spus=adaugat'), timeout=30000); out['added'] = 'profesor.test' in pg.content() and 'Profesor, cont de probă' in pg.content()
    pg.screenshot(path='shots/acces-1280.png', full_page=True); out['acces_wider'] = pg.evaluate('document.documentElement.scrollWidth') - 1280
    pg.set_viewport_size({'width': 393, 'height': 852}); pg.reload(); pg.screenshot(path='shots/acces-393.png', full_page=True); out['acces_wider_393'] = pg.evaluate('document.documentElement.scrollWidth') - 393
    out['errors_admin'] = errors[:5]; ctx.close()
    # the person just added signs in at the door with that password
    ctx = b.new_context(viewport={'width': 393, 'height': 852}); pg = ctx.new_page(); pg.goto(BASE + '/'); pg.fill('#user', 'Profesor.Test'); pg.fill('#pass', 'o-parola-lunga'); pg.click('button[type=submit]'); pg.wait_for_load_state('load'); pg.wait_for_timeout(1500)
    out['added_person_in'] = any(c['name'] == 'tcustom-door' for c in ctx.cookies()); ctx.close()
    b.close()
print(json.dumps(out, ensure_ascii=False, indent=1))
