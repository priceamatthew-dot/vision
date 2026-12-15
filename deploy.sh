#!/usr/bin/env bash
# Publishes viƨion to GitHub Pages. Safe to run again any time you change the app.
set -e
cd "$(dirname "$0")"
OWNER="priceamatthew-dot"
REPO="vision"

if ! command -v gh >/dev/null 2>&1; then
  echo "The GitHub CLI (gh) isn't installed. Run this, then run this script again:"
  echo "  sudo apt install gh"
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "You're not logged in to GitHub yet. Run this, then run this script again:"
  echo "  gh auth login"
  echo "(choose GitHub.com, then HTTPS, then log in with your web browser)"
  exit 1
fi

gh auth setup-git >/dev/null 2>&1 || true
[ -d .git ] || git init -b main
git add -A
git -c user.name="$OWNER" -c user.email="$OWNER@users.noreply.github.com" commit -m "viƨion" >/dev/null 2>&1 || echo "(nothing new to commit)"

if gh repo view "$OWNER/$REPO" >/dev/null 2>&1; then
  git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$OWNER/$REPO.git"
  git branch -M main
  git push -u origin main
else
  gh repo create "$REPO" --public --source=. --remote=origin --push
fi

gh api -X POST "repos/$OWNER/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 \
  || echo "(GitHub Pages was already switched on)"

echo
echo "Done. In about a minute it will be live at:"
echo "  https://$OWNER.github.io/$REPO/"
