#!/data/data/com.termux/files/usr/bin/bash
# Green Bus robot -- one-time setup for the Android phone (Termux).
# Downloads the robot + latest site files from the repo, creates the
# run script, schedules it every 4 hours with cron, and arranges for
# cron + wake lock to start at phone boot (Termux:Boot).
# The GitHub token is NOT part of this script; it lives separately in
# ~/.greenline_token on the phone only.
set -e
BASE=https://raw.githubusercontent.com/Teacher96/greenline/main

mkdir -p ~/greenline/tools ~/.termux/boot
cd ~/greenline
curl -fsSL "$BASE/data.js" -o data.js
curl -fsSL "$BASE/index.html" -o index.html
for f in update_timings.py etransit_api.py timetable_parser.py publish.py; do
  curl -fsSL "$BASE/tools/$f" -o "tools/$f"
done

cat > ~/greenline/run_robot.sh <<'EOS'
#!/data/data/com.termux/files/usr/bin/bash
# One robot run: refresh site files + robot code from the repo first
# (so a design change on the site is never overwritten), then fetch
# official timings, validate, and publish if changed.
cd ~/greenline || exit 1
BASE=https://raw.githubusercontent.com/Teacher96/greenline/main
curl -fsSL "$BASE/data.js" -o data.js || exit 1
curl -fsSL "$BASE/index.html" -o index.html || exit 1
for f in update_timings.py etransit_api.py timetable_parser.py publish.py; do
  curl -fsSL "$BASE/tools/$f" -o "tools/$f" || exit 1
done
export GITHUB_REPOSITORY=Teacher96/greenline
export GITHUB_TOKEN="$(cat ~/.greenline_token)"
python tools/update_timings.py && python tools/publish.py
EOS
chmod +x ~/greenline/run_robot.sh

# Schedule: every 4 hours at minute 15 (same rhythm as the PC robot).
( crontab -l 2>/dev/null | grep -v run_robot || true
  echo '15 */4 * * * $HOME/greenline/run_robot.sh >> $HOME/greenline/robot.log 2>&1'
) | crontab -

# At phone boot: hold a wake lock and start cron.
cat > ~/.termux/boot/start-robot <<'EOS'
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
crond
EOS
chmod +x ~/.termux/boot/start-robot

# Start now as well (ignore "already running" errors).
termux-wake-lock || true
crond || true

echo "SETUP DONE"
echo "Next: save your GitHub token into ~/.greenline_token"
