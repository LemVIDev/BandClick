"""Run with Python Playwright and Chromium against a built APK, without network access."""
import shutil
import sys
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

origin = 'https://bandclick-rwdl.onrender.com/'
with ZipFile(sys.argv[1]) as apk, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(viewport={'width':360,'height':800}, is_mobile=True,
                            has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(20000)
    missing = []
    def serve(route):
        url = route.request.url
        if url == origin:
            return route.fulfill(body=apk.read('assets/index.html'), content_type='text/html')
        if not url.startswith(origin+'ocr/'):
            return route.abort()
        path = 'assets/'+url[len(origin):]
        if path not in apk.namelist():
            missing.append(path)
            return route.fulfill(status=404,body='')
        mime = 'application/javascript' if path.endswith('.js') else 'application/octet-stream'
        route.fulfill(body=apk.read(path),content_type=mime)

    page.context.route('**/*', serve)
    page.add_init_script("""window.framesSeen=[]
      function frame(){
        const dialog=document.querySelector('.welcome5[open]')
        if(document.body && getComputedStyle(document.body).visibility==='visible')
          framesSeen.push(dialog && getComputedStyle(dialog).display)
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)""")
    page.goto(origin)
    page.wait_for_function('framesSeen.length>=3')
    assert set(page.evaluate('framesSeen')) == {'flex'}, 'Unstyled first frame'
    page.get_by_text('Skip for now').click()
    page.reload()
    page.wait_for_function('framesSeen.length>=3')
    assert page.locator('.welcome5').count()==0
    page.locator('[data-tab=songs]').click()
    # Produce an actual PNG and run the packaged OCR worker on a cold cache.
    sample = browser.new_page(viewport={'width':640,'height':520})
    sample.set_content('<body style="padding:40px;font:36px/2 sans-serif">120 BPM 4/4<br>Intro 4 bars<br>Verse 8 bars<br>Chorus 8 bars</body>')
    page.locator('#scanFile').set_input_files({'name':'sample.png','mimeType':'image/png','buffer':sample.screenshot()})
    page.locator('#readProgress.hide').wait_for(state='attached')
    print('Missing assets:',missing,'Result:',page.locator('#answerStatus').inner_text())
    assert not missing
    assert page.locator('#answerBpm').input_value()=='120'
    assert page.locator('#answerRows input[type=text]').count()>=3
    print('Startup, returning launch and offline screenshot import passed')
    browser.close()
