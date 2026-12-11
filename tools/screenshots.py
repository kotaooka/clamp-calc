from playwright.sync_api import sync_playwright
from qcw_shot import OUT, open_page, serve

URL = serve()


def open_at(b, path='index.html', **ctx):
    pg = open_page(b, URL + path, 'Toggle' if path.startswith('en/') else '締圧力', '1,036', **ctx)
    pg.evaluate("localStorage.removeItem('clamp-calc-inputs')"); pg.reload(); pg.wait_for_load_state('networkidle')
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(300)
    return pg


def shoot(b, path='index.html', pre=''):
    pg = open_at(b, path, viewport={'width': 1100, 'height': 1000}, color_scheme='light')
    pg.screenshot(path=str(OUT / f'{pre}main.png'), full_page=False)
    pg.evaluate("""() => { const a = document.getElementById('ang'); a.value = -2.5; a.dispatchEvent(new Event('input')); }""")
    pg.wait_for_timeout(200)
    pg.evaluate("window.scrollTo(0, document.getElementById('plot').getBoundingClientRect().top + scrollY - 200)")
    pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / f'{pre}plot.png'), full_page=False)
    pg.click('#type button[data-v="base"]'); pg.wait_for_timeout(300)
    pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / f'{pre}base.png'), full_page=False)
    m = open_at(b, path, viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme='dark')
    m.evaluate("window.scrollTo(0, document.getElementById('mech').getBoundingClientRect().top + scrollY - document.querySelector('header.top').offsetHeight - 12)")
    m.wait_for_timeout(300)
    m.screenshot(path=str(OUT / f'{pre}mobile.png'))


with sync_playwright() as p:
    b = p.chromium.launch()
    shoot(b)
    shoot(b, 'en/index.html', 'en-')
    b.close()
print('docs/screenshots/ に保存しました')
