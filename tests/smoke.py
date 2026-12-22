"""从仓库根目录运行。需要 Python Playwright 和 Chromium。"""
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/?music=off&date=2026-01-01"
errors = []
with sync_playwright() as pw:
    for static in (True, False):
        flag = "--disable-webgl" if static else "--enable-unsafe-swiftshader"
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=[flag])
        page = browser.new_page(viewport={"width":320, "height":568}, is_mobile=True,
                                has_touch=True, reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        assert not errors, errors
        assert page.locator("#particle-still").is_visible() == static
        if static:
            assert page.locator("#particle-still").bounding_box()["width"] > 150
        assert "01 JAN" in page.locator("textPath").first.text_content()
        assert page.evaluate("document.querySelector('#player-audio').paused")
        page.click("#player-toggle")
        page.wait_for_function("document.querySelector('#player-audio').currentTime>0.1")
        page.click("#player-toggle")
        page.wait_for_function("document.querySelector('#player-audio').paused")
        page.click("#help-toggle")
        page.keyboard.press("ArrowRight")
        assert page.locator("html").get_attribute("data-act") == "A"
        page.click("#share-compose")
        page.click("#share-qr")
        assert page.locator("#share-code").is_hidden()
        page.keyboard.press("Escape")
        page.wait_for_function("!document.querySelector('#share-dialog').open && document.activeElement.id==='share-compose'")
        page.keyboard.press("Escape")
        page.wait_for_function("document.querySelector('#help-panel').hidden")
        assert page.evaluate("document.activeElement.id === 'help-toggle'")
        for act in "BCDA":
            page.keyboard.press("ArrowRight")
            assert page.locator("html").get_attribute("data-act") == act
        if static:
            # 同源拦截模拟子目录部署，所有资源均由本地测试服务器提供。
            page.context.route("https://example.org/winter/**",
                lambda r: r.fulfill(response=page.request.get(r.request.url.replace(
                    "https://example.org/winter/", url.split("?")[0]))))
            page.goto("https://example.org/winter/?music=off")
            page.click("#help-toggle")
            page.click("#share-compose")
            page.fill("[name=to]", "小雪")
            page.fill("[name=date]", "2026-01-01")
            page.click("#share-qr")
            assert page.locator("#share-code").is_visible()
            with page.context.expect_page() as preview:
                page.click("#share-preview")
            letter = preview.value
            letter.wait_for_load_state()
            assert letter.url.startswith("https://example.org/winter/?")
            assert "小雪" in letter.locator("#note-dear").text_content()
            assert "01 JAN" in letter.locator("textPath").first.text_content()
        browser.close()
        assert not errors, errors
        print("PASS", flag)
server.shutdown()
