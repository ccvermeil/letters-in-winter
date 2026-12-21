"""验证慢帧自适应、WebGL 中断恢复、虚拟摄像头和权限拒绝。"""
import shutil
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8080/'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream'])
    page = browser.new_page(viewport=dict(width=1080, height=660), permissions=['camera'])
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.goto(url + '?music=off&debug=1')
    assert not errors, errors
    session = page.context.new_cdp_session(page)
    session.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    try:
        page.wait_for_function("document.querySelector('#performance-meter').textContent.includes('FPS')")
        for _ in range(3):
            page.wait_for_timeout(2400)
            print(page.locator('#performance-meter').inner_text(), flush=True)
        # 确保在高速 GPU 上也能稳定复现持续慢帧。
        assert page.evaluate("""async () => {
            const {adapt, desiredCount} = await import('./js/modules/performance.js');
            const {quality} = await import('./js/state.js');
            for (let i=0; i<500; i++) adapt(.05);
            return quality.qualityStep===3 && desiredCount()===9000;
        }""")
    finally:
        session.send('Emulation.setCPUThrottlingRate', {'rate': 1})
    extension = page.evaluate_handle("""document.querySelector('#particle-canvas')
        .getContext('webgl').getExtension('WEBGL_lose_context')""")
    extension.evaluate('ext=>ext.loseContext()')
    page.locator('#particle-still').wait_for(state='visible')
    extension.evaluate('ext=>ext.restoreContext()')
    page.locator('#particle-still').wait_for(state='hidden')
    print('PASS WebGL', flush=True)
    page.emulate_media(reduced_motion='reduce')
    page.reload()
    page.evaluate("""() => {navigator.mediaDevices.getUserMedia=async()=>{
        throw new DOMException('denied','NotAllowedError')
    }}""")
    page.click('#camera-toggle')
    page.wait_for_function("document.querySelector('#camera-status').textContent.includes('未获授权')")
    assert page.locator('#camera-toggle').get_attribute('aria-pressed') == 'false'
    page.reload()
    page.click('#camera-toggle')
    page.wait_for_function("document.querySelector('#camera-status').textContent.includes('请比出')", timeout=45000)
    page.wait_for_function("document.querySelector('#portrait-note').textContent.includes('等待人脸')", timeout=45000)
    track = page.evaluate_handle("document.querySelector('#camera-video').srcObject.getVideoTracks()[0]")
    page.click('#camera-toggle')
    assert track.evaluate("track=>track.readyState") == 'ended'
    assert not errors, errors
    print('PASS camera')
    browser.close()
