#!/bin/bash
set -euo pipefail
# Smoke-test on one of the simulator runtimes installed by Xcode.
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
groups=json.load(sys.stdin)["devices"]
print(next(d["udid"] for runtime in sorted(groups,reverse=True) if ".iOS-" in runtime
    for d in groups[runtime] if d["name"].startswith("iPhone")))')
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" build/Build/Products/Release-iphonesimulator/BandClick.app
bundle=com.lemvi.bandclick.ios
xcrun simctl launch "$device" "$bundle"
sleep 10
xcrun simctl io "$device" screenshot Welcome.png
xcrun simctl terminate "$device" "$bundle"
xcrun simctl launch "$device" "$bundle" -tourDone YES
sleep 7
xcrun simctl io "$device" screenshot Play.png
xcrun simctl terminate "$device" "$bundle"
xcrun simctl launch "$device" "$bundle" -tourDone YES --check-tabs
docs=$(xcrun simctl get_app_container "$device" "$bundle" data)/Documents
for n in {1..60}; do
  if test -f "$docs/tabs.txt"; then break; fi
  sleep 1
done
cat "$docs/tabs.txt"
cp "$docs"/Tab*.png .
test -s TabStage.png
python3 - "$docs/tabs.txt" <<'PY'
import json, sys
tabs = [json.loads(line) for line in open(sys.argv[1])]
assert [x['selected'] for x in tabs] == ['play','songs','tuner','band']
assert all(x['visible'] and x['ready'] and x['secure'] and not x['overflow'] for x in tabs)
assert tabs[2]['tools'] >= 8
PY
xcrun simctl terminate "$device" "$bundle"
