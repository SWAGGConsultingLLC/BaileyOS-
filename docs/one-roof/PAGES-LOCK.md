# GitHub Pages lock

This file stays in the repository. Pages does not serve `docs/`.

## How Pages is published

`https://swaggconsultingllc.github.io/BaileyOS-/` is the Pages site for this repository. Pages uses a GitHub Actions workflow, not a branch folder. The **Publish Bailey OS** workflow in `.github/workflows/pages.yml` runs on a push to `main`, and it can be started by hand. The deploy job runs only when `github.ref` is `refs/heads/main`. The `github-pages` environment also allows only `main`.

The workflow checks out the repository, runs `scripts/assemble_pages.py`, and uploads the `_site` folder. That folder is an allowlist. The rest of the repository stays in git and is not part of the Pages artifact.

## What Pages serves after the lock

- the launcher, `index.html`
- the 81 Canon, `canon/`, which stays free
- the public ARK log, `mission-control/ark-dashboard.html`
- `favicon.ico`, `robots.txt`, `sitemap.xml`, and `.nojekyll`
- short redirect pages at the old ungated room URLs
- a Mission Control service worker that clears the old cache and unregisters

Pages does not serve:

- `docs/one-roof/ENTER-DOMAIN.md`
- `docs/one-roof/PAGES-LOCK.md`
- `docs/AG-ISOLATION-001.md`
- `README.md`
- `supabase/schema.sql`
- the Signal Ark source in `signal-ark/`
- the Landing Stone source, prototype, and simulation in `landing-stone/`
- Mission Control and the Living Archive sources in `mission-control/`, except the public ARK log

## Old room URLs

GitHub Pages cannot send an HTTP redirect. Each old room path is a short HTML page that sends the visitor to the gated app:

- `signal-ark/` goes to `https://baileyos-app.vercel.app/signal-ark`
- `landing-stone/` goes to `https://baileyos-app.vercel.app/landing-stone`
- `landing-stone/prototype/` goes to `https://baileyos-app.vercel.app/landing-stone/prototype`
- `landing-stone/simulation/` goes to `https://baileyos-app.vercel.app/landing-stone`
- `mission-control/` goes to `https://baileyos-app.vercel.app/mission-control`
- `mission-control/living-archive.html` goes to `https://baileyos-app.vercel.app/living-archive`
- the other Mission Control worksheets go to `https://baileyos-app.vercel.app/mission-control`

Unsigned visitors then meet `/gate` on the app. The room source files stay in this repository.

## Custom domain

`os.swaggconsulting.com` is served from `SWAGGConsultingLLC/BaileyOS-Public`. That site currently sends `/signal-ark/` to the github.io copy. After this lock, that hop lands on the github.io redirect, then on the gated app. The lasting fix in BaileyOS-Public is to point `/signal-ark/` at `https://baileyos-app.vercel.app/signal-ark`.
