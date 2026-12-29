#!/usr/bin/env bash
# Run from the repository root. Never echo secrets or put signing material in the project.
set -euo pipefail
umask 077
input=$(realpath "$1")
output=$(realpath -m "$2")
test ! -e "$output" || { echo 'Choose a fresh output path'; exit 1; }
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
if [[ -n ${BANDCLICK_KEYS_B64:-} ]]; then
  printf '%s' "$BANDCLICK_KEYS_B64" | base64 -d > "$temp/keys.zip"
  unzip -qj "$temp/keys.zip" bandclick.p12 legacy.p12 signing.lineage sign.sh -d "$temp/keys"
  printf '%s' "${BANDCLICK_PASSWORD:?}" > "$temp/signing-password.txt"
  unset BANDCLICK_KEYS_B64 BANDCLICK_PASSWORD
  owner=$temp
else
  owner=$(realpath "${BANDCLICK_OWNER_DIR:-/workspace/owner-only}")
fi
test -s "$owner/signing-password.txt"
package=$(aapt dump badging "$input" | sed -n '1p')
[[ $package == "package: name='com.lemvi.bandclick' "* ]]
zipalign -f 4 "$input" "$temp/aligned.apk"
(cd "$owner/keys" && sh sign.sh "$temp/aligned.apk" "$temp/signed.apk" "$owner/signing-password.txt" >/dev/null)
zipalign -c 4 "$temp/signed.apk"
apksigner verify --verbose "$temp/signed.apk"
for api in 26 28 35; do
  expected=5ed8d87d40bb5081bbfc8c1f5984f5709aaa9ee6ea6d08dbae8e605ddf0a3baa
  if [[ $api == 26 ]]; then expected=29037adc4a5882f5d6ff725e6e321bd888b42a12d3515642ab55f360da64615f; fi
  apksigner verify --min-sdk-version "$api" --max-sdk-version "$api" --print-certs "$temp/signed.apk" | grep -F "certificate SHA-256 digest: $expected"
done
cmp <(apksigner lineage --in "$owner/keys/signing.lineage" --print-certs) <(apksigner lineage --in "$temp/signed.apk" --print-certs)
cp "$temp/signed.apk" "$output"
echo "$package"
