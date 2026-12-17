#!/usr/bin/env python3
"""Generate static 81 Canon book pages for the GitHub Pages site (os.swaggconsulting.com/canon/).

Reads canon/books.json and canon/texts/N.json from the repo and writes
canon/books/<slug>/index.html for each of the 81 books, plus rewrites the
static book directory in canon/index.html and writes robots.txt and sitemap.xml.

Book-level only: no chapter pages and no chapter-level CreativeWork JSON-LD (D5 undecided).
Books with no public-domain English text on the shelf: page exists, noindex,follow, no JSON-LD, not in sitemap.
No logging, no storage, no sign-in (Decision L).
Usage: build-canon-book-pages.py REPO_ROOT [--check]
"""
import json, os, re, sys, html
from html.parser import HTMLParser

ORIGIN = "https://os.swaggconsulting.com"
SHELF = ORIGIN + "/canon/"

def slugify(v):
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", v.lower()))

def shelf_status(note):
    # Same rule as SWAGGConsultingLLC/81 src/lib/text-status.ts
    return "SAMPLE" if note and re.search(r"related material|not a separate", note, re.I) else "LIVE"

def esc(s):
    return html.escape(s, quote=True)

def jdump(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

ORG = {
    "@type": "Organization",
    "@id": "https://www.swaggconsulting.com/#organization",
    "name": "SWAGG Consulting LLC",
    "url": "https://www.swaggconsulting.com/",
    "address": {"@type": "PostalAddress", "addressLocality": "Grand Junction", "addressRegion": "CO", "addressCountry": "US"},
}

CSS = """:root { --parchment:#f3ecdf; --ink:#1c1915; --seal:#8c2f2f; --card:#fffaf3; --muted:#5c564c; --line:#e4d9c8; }
* { box-sizing:border-box; }
body { margin:0; background:var(--parchment); color:var(--ink); font-family:"Source Sans 3",sans-serif; line-height:1.55; }
header { background:var(--ink); color:var(--parchment); }
.wrap { max-width:52rem; margin:0 auto; padding:1.25rem 1rem; }
.eyebrow,.kicker { letter-spacing:.16em; text-transform:uppercase; color:var(--seal); font-size:.75rem; font-weight:600; margin:0; }
header .eyebrow { color:#d9a3a3; }
h1,h2,h3 { font-family:Fraunces,serif; font-weight:560; margin:.2rem 0 .6rem; }
h1 { font-size:clamp(2.2rem,6vw,3.2rem); line-height:1.05; }
a { color:inherit; }
nav.crumbs { font-size:.9rem; margin-bottom:.8rem; }
.card { background:var(--card); border-radius:1.4rem; padding:1.25rem; box-shadow:0 8px 24px rgba(28,25,21,.06); margin:1rem 0; }
.about { font-size:1.05rem; }
.muted { color:var(--muted); font-size:.9rem; }
.status { display:inline-block; border:1px solid var(--line); border-radius:999px; padding:.1rem .6rem; font-size:.75rem; font-weight:600; }
.verse .vn { color:var(--seal); font-size:.75rem; margin-right:.35rem; vertical-align:super; }
.verse { margin:.35rem 0; }
.toc a { display:inline-block; min-width:2.2rem; padding:.2rem .3rem; }
.prevnext { display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap; margin:1.5rem 0; }
ol.books { columns:2; padding-left:2.5rem; }
@media (max-width:640px) { ol.books { columns:1; } }"""

HEAD_FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
              '<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,560&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet">')

def book_page(b, books, data, prev_b, next_b):
    slug = slugify(b["name"]); url = f"{SHELF}books/{slug}/"
    has_text = data is not None
    status = shelf_status(data.get("note")) if has_text else None
    if has_text:
        parts = ", ".join(p["title"] for p in data["parts"])
        nch = sum(len(p["chapters"]) for p in data["parts"])
        title = f"{b['name']} — 81 Canon Bible, Book {b['n']}"
        desc = f"Read {b['name']} (book {b['n']} of 81, {b['division']}) in the 81 Canon, the Ethiopian Orthodox Bible canon. {b['about']} Free, no sign-in."
    else:
        title = f"{b['name']} — 81 Canon, Book {b['n']} (text not yet included)"
        desc = f"{b['name']} is book {b['n']} of 81 in the 81 Canon, the Ethiopian Orthodox Bible canon ({b['division']}). {b['about']} English text not yet included."
    desc = re.sub(r"\s+", " ", desc)
    out = ["<!DOCTYPE html>", '<html lang="en">', "<head>", '<meta charset="UTF-8">',
           '<meta name="viewport" content="width=device-width, initial-scale=1">',
           f"<title>{esc(title)}</title>",
           f'<meta name="description" content="{esc(desc)}">']
    if not has_text:
        out.append('<meta name="robots" content="noindex,follow">')
    out.append(f'<link rel="canonical" href="{url}">')
    if has_text:
        book = {"@type": "Book", "@id": url + "#book", "name": b["name"], "url": url, "description": b["about"],
                "inLanguage": "en", "position": b["n"], "isAccessibleForFree": True, "genre": b["division"],
                "isPartOf": {"@type": "CreativeWork", "name": "81 Canon: the 81-book Ethiopian Orthodox Bible canon", "url": SHELF},
                "publisher": {"@id": ORG["@id"]}}
        out.append('<script type="application/ld+json">' + jdump({"@context": "https://schema.org", "@graph": [book, ORG]}) + "</script>")
    out += [HEAD_FONTS, "<style>", CSS, "</style>", "</head>", "<body>", "<header>", '  <div class="wrap">',
            '    <p class="eyebrow">81 Canon · Ethiopian Orthodox Bible canon · Bailey OS</p>',
            f'    <nav class="crumbs" aria-label="Breadcrumb"><a href="../../">81 Canon shelf</a> › Book {b["n"]}</nav>',
            f'    <h1>{esc(b["name"])}</h1>', "  </div>", "</header>", '<main class="wrap">',
            '  <section class="card">',
            f'    <p class="kicker">{esc(b["division"])} · book {b["n"]} of 81</p>',
            f'    <p class="about">{esc(b["about"])}</p>']
    if has_text:
        out.append(f'    <p><span class="status">{status}</span> <span class="muted">{esc(data["source"])}</span></p>')
        if data.get("note"):
            out.append(f'    <p class="muted">{esc(data["note"])}</p>')
        out.append(f'    <p class="muted"><a href="../../?book={b["n"]}">Open {esc(b["name"])} in the Canon reader</a></p>')
    else:
        out.append(f'    <p>No public-domain English text is on this shelf for {esc(b["name"])}. The line above is only a description.</p>')
    out.append("  </section>")
    if has_text:
        multi = len(data["parts"]) > 1
        toc = []
        for pi, p in enumerate(data["parts"]):
            links = " ".join(f'<a href="#{"p%d-" % (pi+1) if multi else ""}c{ci+1}">{ci+1}</a>' for ci in range(len(p["chapters"])))
            toc.append((f'<p class="kicker">{esc(p["title"])}</p>' if multi else "") + f'<p class="toc">{links}</p>')
        out += ['  <nav class="card" aria-label="Chapters"><h2>Chapters</h2>'] + ["  " + t for t in toc] + ["  </nav>"]
        for pi, p in enumerate(data["parts"]):
            if multi:
                out.append(f'  <h2 id="p{pi+1}">{esc(p["title"])}</h2>')
            for ci, ch in enumerate(p["chapters"]):
                aid = f'{"p%d-" % (pi+1) if multi else ""}c{ci+1}'
                out.append(f'  <section aria-labelledby="{aid}"><h3 id="{aid}">Chapter {ci+1}</h3>')
                for vi, v in enumerate(ch):
                    out.append(f'  <p class="verse"><span class="vn">{vi+1}</span>{esc(v)}</p>')
                out.append("  </section>")
    pn = ['  <nav class="prevnext" aria-label="Previous and next book">']
    pn.append(f'<a href="../{slugify(prev_b["name"])}/" rel="prev">‹ {prev_b["n"]}. {esc(prev_b["name"])}</a>' if prev_b else "<span></span>")
    pn.append('<a href="../../">All 81 books</a>')
    pn.append(f'<a href="../{slugify(next_b["name"])}/" rel="next">{next_b["n"]}. {esc(next_b["name"])} ›</a>' if next_b else "<span></span>")
    pn.append("  </nav>")
    out += pn
    out += ["</main>",
            "<!-- Decision L, 2026-12-09: Canon reading logs are off. This page makes no logging request,",
            "     stores no reading history, and contains no endpoint, browser key, or enable switch. -->",
            "</body>", "</html>", ""]
    return slug, "\n".join(out), has_text, title, desc

DIR_START = "<!-- canon-book-directory:start (static links for readers without JavaScript and for search engines; generated by build-canon-book-pages.py) -->"
DIR_END = "<!-- canon-book-directory:end -->"

def directory(books, texts):
    lis = []
    for b in books:
        tag = "" if b["n"] in texts else ' <span class="div">text not yet included</span>'
        lis.append(f'    <li><a href="books/{slugify(b["name"])}/">{b["n"]}. {esc(b["name"])}</a>{tag}</li>')
    return "\n".join([DIR_START,
        '<section class="wrap" aria-label="All 81 books" id="all-books" style="padding-top:0">',
        '  <h2>All 81 books</h2>',
        '  <p class="muted">Each book has its own page.</p>',
        '  <ol class="books" style="list-style:none;padding-left:0;columns:2">', *lis, "  </ol>",
        "</section>", DIR_END])

def main():
    root = sys.argv[1]; check = "--check" in sys.argv
    cj = json.load(open(os.path.join(root, "canon/books.json")))
    books = sorted(cj["books"], key=lambda b: b["n"])
    assert len(books) == 81
    texts = {}
    for b in books:
        p = os.path.join(root, f"canon/texts/{b['n']}.json")
        if os.path.exists(p):
            texts[b["n"]] = json.load(open(p))
    changed = []
    sitemap = [SHELF]
    titles, descs = {}, {}
    for i, b in enumerate(books):
        prev_b = books[i-1] if i > 0 else None
        next_b = books[i+1] if i < len(books) - 1 else None
        slug, page, has_text, t, d = book_page(b, books, texts.get(b["n"]), prev_b, next_b)
        titles[t] = titles.get(t, 0) + 1; descs[d] = descs.get(d, 0) + 1
        if has_text:
            sitemap.append(f"{SHELF}books/{slug}/")
        path = os.path.join(root, f"canon/books/{slug}/index.html")
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old != page:
            changed.append(path)
            if not check:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                open(path, "w", encoding="utf-8").write(page)
    assert all(v == 1 for v in titles.values()) and all(v == 1 for v in descs.values()), "titles/descriptions not unique"
    # shelf directory
    sp = os.path.join(root, "canon/index.html"); s = open(sp, encoding="utf-8").read()
    block = directory(books, texts)
    if DIR_START in s:
        s2 = re.sub(re.escape(DIR_START) + r".*?" + re.escape(DIR_END), lambda m: block, s, flags=re.S)
    else:
        s2 = s.replace("</main>\n", "</main>\n" + block + "\n", 1)
        assert s2 != s
    if s2 != s:
        changed.append(sp)
        if not check: open(sp, "w", encoding="utf-8").write(s2)
    robots = "User-agent: *\nAllow: /\n\nSitemap: https://os.swaggconsulting.com/sitemap.xml\n"
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          "  <url><loc>https://os.swaggconsulting.com/</loc></url>",
          "  <url><loc>https://os.swaggconsulting.com/mission-control/</loc></url>"]
    sm += [f"  <url><loc>{u}</loc></url>" for u in sitemap]
    sm += ["</urlset>", ""]
    for name, content in (("robots.txt", robots), ("sitemap.xml", "\n".join(sm))):
        p = os.path.join(root, name)
        old = open(p, encoding="utf-8").read() if os.path.exists(p) else None
        if old != content:
            changed.append(p)
            if not check: open(p, "w", encoding="utf-8").write(content)
    print(f"books={len(books)} with_text={len(texts)} sitemap_canon_urls={len(sitemap)} {'would change' if check else 'changed'}={len(changed)}")
    for c in changed: print("  ", os.path.relpath(c, root))
    return 1 if (check and changed) else 0

if __name__ == "__main__":
    sys.exit(main())
