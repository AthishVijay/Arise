#!/usr/bin/env bash
# Install (or update) ARISE as a desktop app on Omarchy.
#
#  - builds the app and copies it to ~/.local/share/arise/app
#  - serves it on http://127.0.0.1:4747 via a systemd *user* service (local only)
#  - creates an "ARISE" launcher entry (Super+Space) using Omarchy's web-app installer
#
# Re-run after pulling/editing code to update the installed app. Your data lives in
# the browser profile for http://127.0.0.1:4747 and is kept across updates.
set -euo pipefail

PORT=4747
URL="http://127.0.0.1:${PORT}/"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$HOME/.local/share/arise"
UNIT_DIR="$HOME/.config/systemd/user"
UNIT="arise.service"

echo "→ Building ARISE"
cd "$ROOT"
npm run build --silent

echo "→ Installing to $DEST/app"
mkdir -p "$DEST"
rm -rf "$DEST/app.new"
cp -r "$ROOT/dist" "$DEST/app.new"
rm -rf "$DEST/app.old"
[[ -d $DEST/app ]] && mv "$DEST/app" "$DEST/app.old"
mv "$DEST/app.new" "$DEST/app"
rm -rf "$DEST/app.old"

echo "→ Rendering icon"
rsvg-convert -w 256 -h 256 "$ROOT/scripts/arise-icon.svg" -o "$DEST/arise.png"

echo "→ Writing systemd user service ($UNIT)"
mkdir -p "$UNIT_DIR"
cat >"$UNIT_DIR/$UNIT" <<EOF
[Unit]
Description=ARISE fitness app (local web server, 127.0.0.1 only)

[Service]
ExecStart=/usr/bin/python3 -m http.server ${PORT} --bind 127.0.0.1 --directory ${DEST}/app
Restart=on-failure

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now "$UNIT" >/dev/null
systemctl --user restart "$UNIT"

echo "→ Creating launcher entry"
omarchy-webapp-install "ARISE" "$URL" "$DEST/arise.png" >/dev/null

for _ in $(seq 20); do curl -fs -o /dev/null "$URL" && break; sleep 0.2; done
curl -fs -o /dev/null "$URL" && echo "✓ ARISE installed — open it from the launcher (Super+Space → ARISE)" || { echo "✗ server did not respond on $URL"; exit 1; }
