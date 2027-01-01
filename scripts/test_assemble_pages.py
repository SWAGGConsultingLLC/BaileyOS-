#!/usr/bin/env python3
"""Check that the Pages assembler publishes only the allowlisted site."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from assemble_pages import ALLOWLIST, MOON_REDIRECTS, REDIRECTS, assemble

ROOT = Path(__file__).resolve().parents[1]

BLOCKED = (
    "README.md",
    "docs/one-roof/ENTER-DOMAIN.md",
    "docs/one-roof/PAGES-LOCK.md",
    "docs/AG-ISOLATION-001.md",
    "supabase/schema.sql",
    "signal-ark/index.html",
    "landing-stone/simulation/simulation.js",
    "mission-control/living-archive.html",
    "mission-control/alignment-compass.html",
    "baileyos-app/package.json",
)

SENSITIVE = (
    "rxckxwdvhjszzuqsvxdk",
    "AmericasBailey",
    "OPEN THE ARK",
)


class AssemblePagesTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.dest = Path(self._tmp.name) / "_site"
        assemble(ROOT, self.dest)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_allowlisted_public_files_are_copied(self) -> None:
        for relative in ALLOWLIST:
            source = ROOT / relative
            published = self.dest / relative
            self.assertTrue(published.exists(), relative)
            if source.is_file():
                self.assertEqual(published.read_bytes(), source.read_bytes(), relative)
        self.assertTrue((self.dest / "canon" / "index.html").is_file())
        self.assertTrue((self.dest / "mission-control" / "ark-dashboard.html").is_file())

    def test_internal_docs_and_room_sources_are_not_published(self) -> None:
        for relative in BLOCKED:
            published = self.dest / relative
            if relative in REDIRECTS:
                text = published.read_text(encoding="utf-8")
                self.assertIn("window.location.replace", text)
                self.assertNotEqual(text, (ROOT / relative).read_text(encoding="utf-8"))
            else:
                self.assertFalse(published.exists(), relative)

    def test_old_room_urls_redirect_to_the_gated_app(self) -> None:
        for relative, target in REDIRECTS.items():
            text = (self.dest / relative).read_text(encoding="utf-8")
            self.assertIn(target, text)
            self.assertIn("Grand Junction, CO", text)
            self.assertNotIn("\u2014", text)
            if relative == "signal-ark/index.html":
                self.assertNotIn("Sign-in is required", text)
                self.assertIn("No login required", text)
                self.assertIn("Signing in with LinkedIn is optional", text)

    def test_moon_urls_redirect_to_the_public_calendar(self) -> None:
        self.assertEqual(MOON_REDIRECTS["moon/index.html"], "https://baileyos-app.vercel.app/moon")
        self.assertEqual(len(MOON_REDIRECTS), 1 + 28 * 2)
        for relative, target in MOON_REDIRECTS.items():
            text = (self.dest / relative).read_text(encoding="utf-8")
            self.assertIn(f'url={target}', text)
            self.assertIn(f'rel="canonical" href="{target}"', text)
            self.assertIn(f'window.location.replace("{target}")', text)
            self.assertIn("Grand Junction, CO", text)
            self.assertIn("Free to read. No sign-in needed.", text)
            self.assertNotIn("Sign-in is required.", text)
            self.assertNotIn("\u2014", text)
            self.assertNotIn("\u2013", text)
            if target.endswith("/moon"):
                self.assertIn('property="og:image" content="https://baileyos-app.vercel.app/moon/og?day=1"', text)
            else:
                day = target.rsplit("/", 1)[-1]
                self.assertIn(
                    f'property="og:image" content="https://baileyos-app.vercel.app/moon/og?day={day}"',
                    text,
                )
        self.assertTrue((self.dest / "moon" / "day" / "1.html").is_file())
        self.assertTrue((self.dest / "moon" / "day" / "28" / "index.html").is_file())

    def test_published_tree_omits_sensitive_strings_from_blocked_files(self) -> None:
        for path in self.dest.rglob("*"):
            if not path.is_file():
                continue
            if path.suffix.lower() not in {".html", ".md", ".sql", ".txt", ".xml", ".js", ".json"}:
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            for needle in SENSITIVE:
                self.assertNotIn(needle, text, f"{path.relative_to(self.dest)} contains {needle}")

    def test_room_sources_remain_in_the_repository(self) -> None:
        self.assertTrue((ROOT / "signal-ark" / "index.html").is_file())
        self.assertTrue((ROOT / "landing-stone" / "index.html").is_file())
        self.assertTrue((ROOT / "landing-stone" / "simulation" / "index.html").is_file())
        self.assertTrue((ROOT / "mission-control" / "living-archive.html").is_file())
        self.assertTrue((ROOT / "docs" / "one-roof" / "ENTER-DOMAIN.md").is_file())
        self.assertTrue((ROOT / "supabase" / "schema.sql").is_file())


if __name__ == "__main__":
    unittest.main()
