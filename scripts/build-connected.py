"""Use the same public Supabase project as the checksum-verified Android client."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

subprocess.run([sys.executable, "android/prepare.py"], check=True)
page = Path("android/app/src/main/assets/index.html").read_text()
public = json.loads(re.search(r"const BC_CONFIG=(.*?);", page)[1])
# community/inject.js also rejects secret keys and malformed project URLs.
subprocess.run(["npm", "run", "build"], check=True, env={
    **os.environ, "SUPABASE_URL": public["url"], "SUPABASE_PUBLISHABLE_KEY": public["key"]
})
