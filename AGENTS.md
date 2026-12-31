# BandClick maintenance

Read BandClick-Memory.md first. Check remote main and releases for changes from other workspaces. Keep that handoff current with releases. Use a feature branch for work awaiting publication. Production Render follows main. Do not publish an app update without user authorization.

## Build and test
- Run npm ci, node --test test/*.js, and npm start for the web app. Check the actual mobile views, fresh launch, saved data, tutorial replay and changed controls. Verify synchronization with two clients for timing changes.
- Edit src/ for shared client behavior and index.html for composition order, server.js for the web service, community/ for the shared library, tutorials/ for streamed media and android/app/src/main for native behavior. Keep public client configuration separate from privileged server credentials.
- Android uses JDK 17, SDK 35 and Gradle 8.11.1. From the repository root run python3 android/prepare.py followed by gradle -p android :app:assembleRelease. The script downloads a checksum-pinned public RC6 APK for offline media, OCR and client configuration. You can pass that signed APK path for offline preparation. Review the transform if tutorial code or assets change, especially offline clips and posters. Never commit generated assets.
- Alternatively dispatch gh workflow run android.yml --ref BRANCH -f sign=false and verify the run commit. Use gh run download RUN_ID -n unsigned. A fresh chat needs repository and Actions access.
- Before Android distribution, increment versionCode above the latest published build, update versionName in android/app/build.gradle.kts and align the display version. Keep com.lemvi.bandclick and the original signing lineage.

## Release
- Only request signing after checking the main commit, workflow and release changes. Verify android-release requires LemVIDev review and only permits main. If this cannot be confirmed, stay unsigned. Never approve signing on the owner's behalf. Dispatch gh workflow run android.yml --ref main -f sign=true only after setup. The owner approves each run on GitHub. Download the signed artifact and verify package, version, alignment, checksum and both certificates before release.
- If signing is unavailable, hand off the unsigned APK, commit ID, change notes and SHA-256. The trusted owner workspace can run bash android/sign-release.sh INPUT.apk OUTPUT.apk with Android Build Tools 35 on PATH. Do not generate new signing keys.
- Publish the approved signed BandClick.apk and SHA256SUMS.txt on android-downloads, update its README, then pin the new download commit in src/pages/band/screen.html and README.md on main. Create the corresponding GitHub prerelease. Verify the public binary byte-for-byte and check the live Render site. Never overwrite concurrent work. Report any physical-device checks still outstanding.

## Cloudflare development
Follow CLOUDFLARE.md for build, staging, verification and rollback. Use src/ for shared edits. Treat generated Android assets and dist as build outputs. Keep new handwritten client files under 300 lines. Check for existing helpers before adding code. For staging, run scripts/check-worker.cjs against local Wrangler in addition to Node and Community tests.
