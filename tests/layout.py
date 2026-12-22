"""在静态服务器运行时测试四种视口和四幕彩蛋。"""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8080/'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    for w, h in [(320, 568), (844, 390), (768, 1024), (1200, 740)]:
        p = browser.new_page(viewport=dict(width=w, height=h), has_touch=w < 1000,
                             is_mobile=w < 1000, reduced_motion='reduce')
        p.on('pageerror', lambda e: errors.append(e.stack))
        p.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        p.goto(url + '?music=off')
        p.set_default_timeout(12000)
        p.evaluate('document.fonts.ready')
        assert not errors, errors
        assert p.locator('#particle-canvas').is_visible()
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert p.locator('#story-navigation button').count() == 4
        p.click('#theme-toggle')
        assert p.locator('html').get_attribute('data-theme') == 'light'
        p.click('#theme-toggle')
        for i, (button, egg) in enumerate([('#snow-flip', 'frost'), ('#lights-connect', 'pulse'),
                                           ('.note-gallery', 'letter'), ('#tree-light', 'tree')]):
            p.locator('#story-navigation button').nth(i).click()
            assert p.locator('html').get_attribute('data-act') == 'ABCD'[i]
            if egg == 'pulse':
                assert p.locator(button).is_disabled()
                p.click('[data-heart="left"]')
                assert p.locator(button).is_disabled()
                p.click('[data-heart="right"]')
                assert p.locator(button).is_enabled()
            p.click(button)
            assert not errors, errors
            assert p.locator('html').get_attribute('data-egg') == egg, (w, egg)
            if egg == 'letter':
                assert p.locator('#note-dialog').is_visible()
            if egg == 'tree':
                p.click('#tree-star')
                assert p.locator('#tree-answer').text_content()
            p.keyboard.press('Escape')
            p.wait_for_function('!document.documentElement.dataset.egg')
            assert not errors, errors
        print('PASS', w, h, flush=True)
        p.close()
    browser.close()
