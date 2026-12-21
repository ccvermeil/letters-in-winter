"""录制测试只使用合成画面和音轨，不捕获桌面。传入本地静态服务器 URL。"""
import shutil
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8080/'
errors = []
with sync_playwright() as pw, tempfile.TemporaryDirectory() as folder:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 620, 'height': 540}, reduced_motion='reduce')
    page.on('pageerror', lambda err: errors.append(err.stack))
    page.add_init_script("""
    let expected;
    navigator.mediaDevices.setCaptureHandleConfig = cfg => {expected=cfg.handle};
    navigator.mediaDevices.getDisplayMedia = async options => {
      if(window.mode==='deny') throw new DOMException('cancel', 'NotAllowedError');
      const c=document.createElement('canvas'), ctx=c.getContext('2d');
      const stream=window.testStream=c.captureStream(12);
      const track=stream.getVideoTracks()[0];
      track.getCaptureHandle=()=>({handle:window.mode==='wrong'?'other':expected});
      let n=0;
      const id=setInterval(()=>{
        if(track.readyState==='ended') return clearInterval(id);
        ctx.fillRect((n++)%300,0,1,100);
      },70);
      if(options.audio && window.mode!=='silent'){
        const audio=new AudioContext(), dest=audio.createMediaStreamDestination();
        const osc=audio.createOscillator();osc.connect(dest);osc.start();
        stream.addTrack(dest.stream.getAudioTracks()[0]);
      }
      return stream;
    };
    window.scenes=[];
    new MutationObserver(()=>window.scenes.push(document.documentElement.dataset.egg))
      .observe(document,{subtree:true,attributes:true,attributeFilter:['data-egg']});
    """)
    page.goto(url + '?music=off')
    page.click('#cinema-open')
    page.check('#cinema-music')
    page.check('[value="30"]')
    for mode, message in [('deny','取消'), ('wrong','未选中'), ('silent','未收到')]:
        page.evaluate('m=>window.mode=m', mode)
        page.click('#cinema-record')
        assert message in page.inner_text('#cinema-status'), page.inner_text('#cinema-status')
        if mode != 'deny':
            assert page.evaluate("testStream.getTracks().every(t=>t.readyState==='ended')")
    page.evaluate("window.mode='ok'")
    page.click('#cinema-preview')
    page.keyboard.press('Escape')
    page.wait_for_selector('#cinema-panel')
    assert not page.locator('.cinema-playing').count()
    with page.expect_download(timeout=55000) as download:
        page.click('#cinema-record')
        page.wait_for_function("document.querySelector('#player-audio').currentTime>0.2")
        assert page.locator('.story-tools').is_hidden()
    video = Path(folder) / download.value.suggested_filename
    download.value.save_as(video)
    assert video.stat().st_size > 1000
    assert page.evaluate("testStream.getTracks().every(t=>t.readyState==='ended')")
    assert page.evaluate("document.querySelector('#player-audio').paused")
    assert page.locator('#cinema-panel').is_visible()
    assert page.locator('#cinema-status').inner_text() == '录制完成'
    assert set(page.evaluate('window.scenes')) >= {'frost','pulse','letter','tree'}
    assert not errors, errors
    if shutil.which('ffprobe'):
        import subprocess
        streams = subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type',
            '-of','csv=p=0',str(video)], text=True).splitlines()
        assert sorted(streams) == ['audio', 'video'], streams
    print('PASS cinema', video.name, video.stat().st_size)
    browser.close()
