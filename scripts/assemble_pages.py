#!/usr/bin/env python3
"""Build the GitHub Pages artifact from an allowlist.

The repository keeps internal docs and the static room sources. This script
copies only the files Pages is allowed to serve, then writes short redirect
pages at the old ungated room URLs.
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

APP = "https://baileyos-app.vercel.app"

# Files and directories copied as-is from the repository root.
ALLOWLIST = (
    "index.html",
    "favicon.ico",
    "robots.txt",
    "sitemap.xml",
    ".nojekyll",
    "canon",
    "mission-control/ark-dashboard.html",
)

# Old Pages paths and the gated app URL each visitor should open.
REDIRECTS = {
    "signal-ark/index.html": f"{APP}/signal-ark",
    "landing-stone/index.html": f"{APP}/landing-stone",
    "landing-stone/prototype/index.html": f"{APP}/landing-stone/prototype",
    # The app has no simulation route. Send visitors to gated Landing Stone.
    "landing-stone/simulation/index.html": f"{APP}/landing-stone",
    "mission-control/index.html": f"{APP}/mission-control",
    "mission-control/living-archive.html": f"{APP}/living-archive",
    "mission-control/burst-preview.html": f"{APP}/mission-control",
    "mission-control/intent-engineering.html": f"{APP}/mission-control",
    "mission-control/alignment-compass.html": f"{APP}/mission-control",
}

SW_KILL = """// Clear the old Mission Control cache, then unregister.
self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(key => caches.delete(key)));
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window' });
    for (const client of windows) {
      client.navigate(client.url);
    }
  })());
});
"""


def redirect_page(target: str, title: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="refresh" content="0; url={target}">
<link rel="canonical" href="{target}">
<title>{title}</title>
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    background: #000;
    color: #e8d6b0;
    font-family: 'Space Mono', ui-monospace, monospace;
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 2rem 1.25rem;
  }}
  main {{ width: 100%; max-width: 34rem; text-align: center; }}
  h1 {{ color: #C9943A; font-size: 1.3rem; letter-spacing: 0.12em; margin: 0 0 1rem; }}
  p {{ font-size: 1rem; line-height: 1.6; margin: 0 0 1.5rem; }}
  a {{
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 0.7rem 1rem;
    border: 1px solid #C9943A;
    color: #C9943A;
    text-decoration: none;
  }}
  a:hover {{ background: rgba(201,148,58,0.12); }}
  a:focus-visible {{ outline: 3px solid #C9943A; outline-offset: 3px; }}
</style>
<script>window.location.replace("{target}");</script>
</head>
<body>
<main>
  <h1>{title}</h1>
  <p>This room now opens in the BaileyOS app. Sign-in is required. SWAGG Consulting LLC, Grand Junction, CO.</p>
  <a href="{target}">Continue to the app</a>
</main>
</body>
</html>
"""


def copy_allowlisted(root: Path, dest: Path) -> None:
    for relative in ALLOWLIST:
        source = root / relative
        if not source.exists():
            raise FileNotFoundError(f"Allowlisted path is missing: {relative}")
        target = dest / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, target)
        else:
            shutil.copy2(source, target)


def write_redirects(dest: Path) -> None:
    titles = {
        "signal-ark/index.html": "SIGNAL ARK",
        "landing-stone/index.html": "LANDING STONE",
        "landing-stone/prototype/index.html": "LANDING STONE",
        "landing-stone/simulation/index.html": "LANDING STONE",
        "mission-control/index.html": "MISSION CONTROL",
        "mission-control/living-archive.html": "LIVING ARCHIVE",
        "mission-control/burst-preview.html": "MISSION CONTROL",
        "mission-control/intent-engineering.html": "MISSION CONTROL",
        "mission-control/alignment-compass.html": "MISSION CONTROL",
    }
    for relative, target in REDIRECTS.items():
        path = dest / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(redirect_page(target, titles[relative]), encoding="utf-8")


def assemble(root: Path, dest: Path) -> None:
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    copy_allowlisted(root, dest)
    write_redirects(dest)
    sw_path = dest / "mission-control" / "sw.js"
    sw_path.parent.mkdir(parents=True, exist_ok=True)
    sw_path.write_text(SW_KILL, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Assemble the GitHub Pages allowlist.")
    parser.add_argument("--root", default=".", help="Repository root")
    parser.add_argument("--dest", default="_site", help="Output directory")
    args = parser.parse_args()
    assemble(Path(args.root).resolve(), Path(args.dest).resolve())


if __name__ == "__main__":
    main()
