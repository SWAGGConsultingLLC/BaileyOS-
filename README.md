# BaileyOS

This repository holds the BaileyOS pages for operation Red Robin: **Landing Stone**, **Signal Ark**, and the **81 Canon** Bible. The home screen links to each app.

Signal Finder stays a separate tool at [signal-beacon-compass.lovable.app](https://signal-beacon-compass.lovable.app/). Landing Stone and Signal Finder used to share one app. They are now separate. Landing Stone stays in this repo.

Expected home URL: [https://swaggconsultingllc.github.io/BaileyOS-/](https://swaggconsultingllc.github.io/BaileyOS-/)

## Apps

- **Landing Stone**: continuity module for operation Red Robin, with an agent simulation. [`landing-stone/`](landing-stone/). App: [https://baileyos-app.vercel.app/landing-stone](https://baileyos-app.vercel.app/landing-stone)
- **Signal Ark**: beneficiary dashboard and built-in 81 Canon reader. Beneficiary records need a sign-in. [`signal-ark/`](signal-ark/). App: [https://baileyos-app.vercel.app/signal-ark](https://baileyos-app.vercel.app/signal-ark)
- **81 Canon** — the broader canon, $0.00. Sixty-seven books are the public-domain King James text. Fourteen books stay descriptions because no public-domain English text is included. [`canon/`](canon/). Pages: [https://swaggconsultingllc.github.io/BaileyOS-/canon/](https://swaggconsultingllc.github.io/BaileyOS-/canon/)
- **Signal Finder** — compass, bearing, about 500 m range, device orientation, and signal simulation. It is not in this repository. [https://signal-beacon-compass.lovable.app/](https://signal-beacon-compass.lovable.app/)

## Landing Stone agent simulation

[`landing-stone/simulation/`](landing-stone/simulation/) is a drill, not the live alert page. Live weather and road alerts are on Data Nest. The continuity readout stays on [`landing-stone/`](landing-stone/). It shows three lights from `GET /api/data-nest/continuity` when that endpoint answers. If it does not, the lights stay PENDING. If fewer than 3 AI seats are configured or responding, Consensus stays QUORUM INCOMPLETE. Chain Integrity reads RECORD INTACT when the seals recompute. That is not a road clearance. The overall line stays PENDING until an independent witness has the head. A Git repository we control is not enough. **Slot A is Grok (xAI)** and **Slot B is Gemini (Google)**. **Slot C is optional GitHub Models.** The turn order is A, then B, then C when Slot C is included.

The written ruleset is `SIM_CONFIG` at the top of [`landing-stone/simulation/simulation.js`](landing-stone/simulation/simulation.js). The page shows those rules and enforces them: scenario and objective, strict turn order through the included slots, a round limit, per-turn word and character limits, a referee check after every turn, and one shared log that every included slot sees. Start, pause, step, and reset control the run. Export writes the transcript as JSON and as text, without API keys or tokens.

Open it locally from `landing-stone/simulation/index.html`. There is no build step. GitHub Pages no longer serves the simulation. The old Pages URL sends the visitor to gated Landing Stone at `https://baileyos-app.vercel.app/landing-stone`.

**Demo mode** runs the full order with placeholder lines labeled `[DEMO PLACEHOLDER · NOT A LIVE MODEL]`, including Slot C when it is included. With the default word limit, the round-2 Slot A line is over the limit so the referee flag shows up.

**Live mode** does not ask a visitor for a key. Each turn POSTs to `https://baileyos-app.vercel.app/api/oracle` (`PROXY_BASE` in `simulation.js`) with `{ provider, model, system, messages }`. `provider` is `grok`, `gemini`, or `github`. The reply text comes back from that route. The keys stay in the baileyos-app Vercel project. A **429** pauses the run and says so; Step or Start tries the same slot again after a wait. **Use my own key** is collapsed on each slot. Opening it sends that slot from the browser instead: Slot A to `https://api.x.ai/v1/chat/completions` (default `grok-4.7`), Slot B to Generative Language `generateContent` (default `gemini-3.8-flash`), Slot C to `https://models.github.ai/inference/chat/completions` (default `openai/gpt-4o-mini`). A key typed there stays in tab memory and is written to `localStorage` only if **Remember on this device** is ticked. A missing key, CORS failure, auth failure, or rate limit shows inline on that slot. GitHub retired the Models catalog on July 30, 2026, so a direct Slot C call can fail even when the proxy path is the one a visitor uses.

The referee and turn order can be checked locally with `node --test landing-stone/simulation/engine.test.mjs`.

## GitHub Pages

Pages is published by the **Publish Bailey OS** workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml). It runs on every push to `main`, and it can be started by hand on `main`. The job checks out the repository, runs [`scripts/assemble_pages.py`](scripts/assemble_pages.py), and uploads only that allowlisted `_site` folder. [`.nojekyll`](.nojekyll) is copied into the artifact, so Pages serves those files as they are.

The published site is the home screen, the 81 Canon, the public ARK log, and short redirect pages. Signal Ark, Mission Control, the Living Archive, and Landing Stone stay in this repository as source. Pages does not serve those room files. Each old room URL sends the visitor to the gated app at `https://baileyos-app.vercel.app/`. Internal docs, this README, and `supabase/schema.sql` stay in the repository and are not part of the Pages upload.

Open [`index.html`](index.html) in a browser for the same home screen locally.

## Signal Ark sign-in

Beneficiary records are private. They are stored in Supabase (table `ark_beneficiaries`) and are only shown after sign-in. Anyone can view the scripture and signal pages without signing in.

To use the beneficiary dashboard, a person needs two things:

1. **A Supabase account (email + password)** in the BaileyOS Supabase project. The project owner adds it in the Supabase dashboard under *Authentication → Users → Add user*.
2. **A role in the `user_roles` table** set to `owner` or `steward`, linked to that account's user ID. Without that row, the person can sign in but sees no data.

Then open Signal Ark, go to the **Dashboard** tab, and sign in with that email and password. The page uses only the public Supabase key. Database rules allow access only for signed-in owners and stewards.

## Supabase

The 81 Canon reading log uses the project **BaileyOS Signal Finder Compass** (`rxckxwdvhjszzuqsvxdk`). Opening a chapter writes a row to `public.canon_reads`. The table has row-level security: anyone may insert and read that log, and nothing else. The publishable key is in [`canon/config.js`](canon/config.js).
