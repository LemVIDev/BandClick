"""Build iOS resources from the same client and pinned offline data as Android."""
from pathlib import Path
import re
import shutil
import subprocess
import sys

ios = Path(__file__).resolve().parent
root = ios.parent
subprocess.run([sys.executable, str(root/'android/prepare.py'), *sys.argv[1:]], check=True)
assets = root/'android/app/src/main/assets'
out = ios/'Client'
out.mkdir(exist_ok=True)
shutil.copytree(assets/'ocr',out/'ocr',dirs_exist_ok=True)
page = (root/'index.html').read_text()
android = (assets/'index.html').read_text()

def change(old,new):
    global page
    if page.count(old)!=1:
        raise ValueError('Check shared client marker: '+old[:70])
    page=page.replace(old,new)

change("const BC_CONFIG=null;",re.search(r"const BC_CONFIG=\{.*?\};",android)[0])
change(re.search(r'<p class="note"><a href="https://raw.githubuser[^\n]+?</a></p>(?=<button id="tourAgain")',page)[0],"")
change('const androidBuild = false;', '''const androidBuild = true; // shared mobile feature flags
  const ios = window.webkit.messageHandlers.bandclick
  const native = data => ios.postMessage(data)
  if (!navigator.vibrate) navigator.vibrate = ms => { native('0|vibrate|'+ms); return true }
  if (navigator.audioSession) { try { navigator.audioSession.type='playback' } catch {} }''')
change("const homeServer = hosted ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host : settings.server;", "const homeServer = 'wss://bandclick-rwdl.onrender.com';")
change("location.origin+location.pathname+'?track='","'https://bandclick-rwdl.onrender.com/?track='")
change("const base=androidBuild?'https://bandclick-rwdl.onrender.com':''","const base='.'")
change("base+'/tutorials/'+media.name+'.'+ext","base+'/tutorials/'+media.name+'.mp4'")
change("workerPath: '/ocr/worker.min.js', corePath: '/ocr/', langPath: '/ocr/',","workerPath: './ocr/worker.min.js', corePath: './ocr/', langPath: './ocr/',")
change("script.src = '/ocr/tesseract.min.js'","script.src = './ocr/tesseract.min.js'")
change("fetch('/api/song-finder'", "fetch('./api/song-finder'")
change("androidBuild?'Android':'Web'","'iOS'")
change('Use the Android app and keep it open.', 'Keep BandClick open on each device.')
change('if Android warns','if your phone warns')
change('updated Android app','updated BandClick app')
change("window.addEventListener('message', e => {\n    if (e.data !== 'bandclick-local' || !e.ports.length || e.source || localPort) return;\n    localPort = e.ports[0];", """{
    localPort = {postMessage:native}
    window.bandClickReceive = data => localPort.onmessage({data})""")
change("    listHosts();\n  });\n  $('nextIP')", "    listHosts();\n  }\n  $('nextIP')")
change("nativeControl(o.preview?'stopped':'playing')","nativeControl(o.preview?'stopped':settings.awake===false?'background':'playing')")
change("2.0 RC8 · '+('iOS')","2.0 RC8 · iOS'")
change("</style>\n<script>\ndocument.addEventListener('DOMContentLoaded',()=>document.documentElement", """/* iOS uses the same viewport as the Android content area. */
html {-webkit-text-size-adjust:100%}
input,textarea,select {font-size:max(16px,1em)}
</style>
<script>
document.addEventListener('DOMContentLoaded',()=>document.documentElement""")
(out/'index.html').write_text(page)
print("Prepared shared BandClick iOS interface and offline recognition files.")
