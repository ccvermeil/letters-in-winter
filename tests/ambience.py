"""触屏、画质降级、短笺和减少动态效果。使用静态服务器地址运行。"""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8080/'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--disable-webgl'])
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url + '?music=off')
    layer = page.locator('#ambience-layer')
    nav = page.locator('#story-navigation button')
    assert not layer.is_visible()
    page.evaluate("async()=>{(await import('./js/state.js')).quality.qualityStep=3}")
    nav.nth(1).tap()
    page.wait_for_function("document.querySelector('#ambience-layer').height===540")
    nav.nth(2).tap()
    page.wait_for_timeout(1900)
    box = page.locator('.note-inlet').bounding_box()
    page.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)
    page.wait_for_selector('.ambience-lake')
    page.locator('.note-gallery').tap()
    page.wait_for_selector('.ambience-reading')
    page.keyboard.press('Escape')
    page.wait_for_selector('.ambience-reading', state='detached')
    nav.nth(3).tap()
    page.wait_for_timeout(600)
    frame = "document.querySelector('#ambience-layer').toDataURL()"
    first = page.evaluate(frame)
    page.wait_for_timeout(400)
    assert page.evaluate(frame) != first
    page.emulate_media(reduced_motion='reduce')
    assert not layer.is_visible()
    page.emulate_media(reduced_motion='no-preference')
    nav.first.tap()
    assert not layer.is_visible()
    assert not errors, errors
    print('PASS ambience')
    browser.close()
