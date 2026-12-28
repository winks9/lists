"""Redraws the icons from icon.svg and the link preview from og.html. Run only after changing either."""
import os
from playwright.sync_api import sync_playwright
T = os.path.dirname(os.path.abspath(__file__)); A = os.path.dirname(T)
with sync_playwright() as p:
    b = p.webkit.launch(); pg = b.new_page()
    for n in (180, 192, 512):
        pg.set_viewport_size({'width': n, 'height': n})
        pg.set_content('<style>*{margin:0}svg{display:block;width:100vw}</style>' + open(A + '/icon.svg').read())
        pg.screenshot(path=f'{A}/icon-{n}.png')
    pg.set_viewport_size({'width': 1200, 'height': 630}); pg.set_content(open(T + '/og.html').read())
    pg.screenshot(path=A + '/preview.jpg', type='jpeg', quality=88); b.close()
