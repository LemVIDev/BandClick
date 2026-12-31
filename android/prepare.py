"""Generate Android assets from the web client and the verified, public RC6 baseline."""
import base64
import os
import gzip
import hashlib
import re
import sys
import subprocess
import urllib.request
import zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
assets = here / "app/src/main/assets"
assets.mkdir(parents=True, exist_ok=True)
url = "https://raw.githubusercontent.com/LemVIDev/BandClick/a3a2d9b4d21e2ca5fc782a1f0043f488a33affba/BandClick.apk"
digest = "98739b4e717a20392273f8af3769d8c668e862160f270c9afdfb5c755fe521a7"
baseline = Path(sys.argv[1]) if len(sys.argv)>1 else here/"build/RC6.apk"
if not baseline.exists() and len(sys.argv)==1:
    baseline.parent.mkdir(exist_ok=True)
    with urllib.request.urlopen(url,timeout=90) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest()!=digest:
        sys.exit("Unexpected RC6 download")
    baseline.write_bytes(data)
if hashlib.sha256(baseline.read_bytes()).hexdigest()!=digest:
    sys.exit("Wrong baseline APK. Supply the original signed RC6.")
with zipfile.ZipFile(baseline) as z:
    old = z.read("assets/index.html").decode()
    # Android's asset packager strips .gz. Use the final name even in local tests.
    ocr = assets / "ocr"
    ocr.mkdir(exist_ok=True)
    (ocr / "eng.traineddata.gz").unlink(missing_ok=True)
    (ocr / "eng.traineddata").write_bytes(gzip.decompress(z.read("assets/ocr/eng.traineddata.gz")))
    for name in z.namelist():
        if name.startswith("assets/ocr/") and not name.endswith(".gz"):
            z.extract(name, assets.parent)
page = subprocess.check_output(["node", str(here.parent/"scripts/compose.cjs")]).decode()
def replace_once(src,dst):
    global page
    if page.count(src)!=1:
        sys.exit("Review Android template marker: "+src[:70])
    page = page.replace(src,dst)
# Keep the WebView storage origin stable across APK upgrades.
origin = os.environ.get("BANDCLICK_ORIGIN", "")
if origin:
    if not re.fullmatch(r"https://[a-z0-9-]+(?:\.[a-z0-9-]+)+", origin):
        sys.exit("Expected an HTTPS host without a path for BANDCLICK_ORIGIN")
    replace_once("const serviceOrigin = location.origin;", f"const serviceOrigin = '{origin}';")
replace_once("const androidBuild = false;", "const androidBuild = true;")
replace_once("const BC_CONFIG=null;",re.search(r"const BC_CONFIG=\{.*?\};",old)[0])
replace_once(re.search(r'<p class="note"><a href="https://raw.githubuser[^\n]+?</a></p>(?=<button id="tourAgain")',page)[0],"")
# Android ships smaller posters and offline audio/video copies.
items = re.findall(r"\{poster:'[^']+',clip:'[^']+'\}",old)
if len(items)!=3:
    sys.exit("Missing offline media")
for name,item in zip(["Host","Click-Track","Import"],items):
    online = re.search(r"\{poster:'[^']+',name:'"+name+r"'\}",page)[0]
    replace_once(online,item[:-1]+",name:'"+name+"'}")
# Hash the final Android scripts after all offline substitutions.
policy = " ".join((here.parent / "document-policy.txt").read_text().split())
scripts = re.findall(r"<script>(.*?)</script>", page, re.S)
if not scripts:
    sys.exit("Expected inline BandClick scripts")
hashes = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(src.encode()).digest()).decode() + "'"
                  for src in scripts)
policy = policy.replace("{scripts}", hashes)
replace_once('<meta charset="utf-8">', '<meta charset="utf-8">\n'
             '<meta name="referrer" content="no-referrer">\n'
             f'<meta http-equiv="Content-Security-Policy" content="{policy}">')
(assets/"index.html").write_text(page)
print("Prepared Android client with offline tutorials and OCR.")
