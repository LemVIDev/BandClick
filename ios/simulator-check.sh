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
sleep 5
xcrun simctl io "$device" screenshot Welcome.png
xcrun simctl terminate "$device" "$bundle"
xcrun simctl spawn "$device" defaults write "$bundle" tourDone -bool YES
xcrun simctl launch "$device" "$bundle"
sleep 4
xcrun simctl io "$device" screenshot Play.png
xcrun simctl terminate "$device" "$bundle"
