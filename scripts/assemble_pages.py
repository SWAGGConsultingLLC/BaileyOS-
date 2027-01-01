#!/usr/bin/env python3
"""Build the GitHub Pages artifact from an allowlist.

The repository keeps internal docs and the static room sources. This script
copies only the files Pages is allowed to serve, then writes short redirect
pages at the old ungated room URLs.
"""

from __future__ import annotations

import argparse
import html
import shutil
from pathlib import Path

APP = "https://baileyos-app.vercel.app"
MOON_DAY_COUNT = 28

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


def moon_redirects() -> dict[str, str]:
    """Public moon calendar paths and the matching Vercel URLs."""
    pages = {"moon/index.html": f"{APP}/moon"}
    for day in range(1, MOON_DAY_COUNT + 1):
        target = f"{APP}/moon/day/{day}"
        pages[f"moon/day/{day}.html"] = target
        pages[f"moon/day/{day}/index.html"] = target
    return pages


MOON_REDIRECTS = moon_redirects()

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


def moon_og_image(target: str) -> str:
    if target.rstrip("/").endswith("/moon"):
        return f"{APP}/moon/og?day=1"
    day = target.rsplit("/", 1)[-1]
    return f"{APP}/moon/og?day={day}"


def redirect_page(
    target: str,
    title: str,
    *,
    body: str | None = None,
    robots: str | None = "noindex, nofollow",
    og_image: str | None = None,
    og_title: str | None = None,
    og_description: str | None = None,
) -> str:
    safe_target = html.escape(target, quote=True)
    safe_title = html.escape(title)
    robots_tag = f'<meta name="robots" content="{html.escape(robots, quote=True)}">\n' if robots else ""
    share_tags = ""
    if og_image:
        image = html.escape(og_image, quote=True)
        share_title = html.escape(og_title or title, quote=True)
        share_description = html.escape(
            og_description or "A 28-day moon calendar for January 1 to 28, 2027. Open to everyone.",
            quote=True,
        )
        share_tags = (
            f'<meta property="og:title" content="{share_title}">\n'
            f'<meta property="og:description" content="{share_description}">\n'
            f'<meta property="og:type" content="website">\n'
            f'<meta property="og:url" content="{safe_target}">\n'
            f'<meta property="og:image" content="{image}">\n'
            f'<meta property="og:image:width" content="1200">\n'
            f'<meta property="og:image:height" content="630">\n'
            f'<meta name="twitter:card" content="summary_large_image">\n'
            f'<meta name="twitter:title" content="{share_title}">\n'
            f'<meta name="twitter:description" content="{share_description}">\n'
            f'<meta name="twitter:image" content="{image}">\n'
        )
    copy = body or (
        "This room now opens in the BaileyOS app. Sign-in is required. "
        "SWAGG Consulting LLC, Grand Junction, CO."
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{robots_tag}<meta http-equiv="refresh" content="0; url={safe_target}">
<link rel="canonical" href="{safe_target}">
{share_tags}<title>{safe_title}</title>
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
<script>window.location.replace("{safe_target}");</script>
</head>
<body>
<main>
  <h1>{safe_title}</h1>
  <p>{html.escape(copy)}</p>
  <a href="{safe_target}">Continue to the app</a>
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
    signal_ark_body = (
        "Signal Ark opens in the BaileyOS app. "
        "Free to read. No login required. "
        "Signing in with LinkedIn is optional and only adds your personal dashboard. "
        "SWAGG Consulting LLC, Grand Junction, CO."
    )
    for relative, target in REDIRECTS.items():
        path = dest / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        body = signal_ark_body if relative == "signal-ark/index.html" else None
        path.write_text(redirect_page(target, titles[relative], body=body), encoding="utf-8")
    moon_body = (
        "The 28-day moon calendar opens in the BaileyOS app. "
        "Free to read. No sign-in needed. "
        "SWAGG Consulting LLC, Grand Junction, CO."
    )
    for relative, target in MOON_REDIRECTS.items():
        path = dest / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        day = None if relative == "moon/index.html" else int(target.rsplit("/", 1)[-1])
        title = "MOON CALENDAR" if day is None else f"DAY {day} OF 28"
        og_title = "BaileyOS free moon cycle" if day is None else f"Day {day} of 28 · BaileyOS free moon cycle"
        path.write_text(
            redirect_page(
                target,
                title,
                body=moon_body,
                robots=None,
                og_image=moon_og_image(target),
                og_title=og_title,
                og_description="A 28-day moon calendar for January 1 to 28, 2027. One small prompt each day. Open to everyone.",
            ),
            encoding="utf-8",
        )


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
