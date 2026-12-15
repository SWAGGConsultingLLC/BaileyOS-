# GitHub Pages still has no lock

This is a proposal. It does not change `.github/workflows/pages.yml`. The workflow still runs only when `main` is pushed, or when someone starts it by hand. Editing it on this branch would not publish until a merge, and a hand start of this branch would still upload the current site if the workflow itself were changed to lock pages. So the lock stays out of the workflow until a later change is merged on purpose.

## What is public today

`https://swaggconsultingllc.github.io/BaileyOS-/` is the Pages site. The workflow checks out the repo, removes `baileyos-app`, and uploads the rest. With no sign-in, that still serves:

- the launcher, `index.html`
- Signal Ark, `signal-ark/`
- Mission Control and the Living Archive, `mission-control/`
- Landing Stone, `landing-stone/`
- the 81 Canon, `canon/`, which stays free

The public ARK log, `mission-control/ark-dashboard.html`, is part of that upload. The app treats `/ark` and `/mission-control/ark-dashboard` as open if they are ever served from the Next app. Pages does not.

## Why a merge of the gate is not the Pages lock

The Pages Landing Stone reads `https://baileyos-app.vercel.app/api/data-nest/continuity` on the production app. This pull request gates that route on the preview. Production is unchanged until merge. Merging the gate before a Pages lock means those public lights would get "Sign-in required" from production. The same is true for the other gated Data Nest and Landing Stone routes the public pages call.

`/api/oracle` stays open, so the Pages Signal Ark oracle proxy keeps its current path.

## Follow-up to lock or redirect Pages

Do this in its own change, after Brian wants the gate to be the front door.

1. Keep `canon/` on Pages, still free, still linked beside the gate.
2. Keep `mission-control/ark-dashboard.html` public if the public ARK log should stay public.
3. Replace the launcher, Signal Ark, the rest of Mission Control, the Living Archive, and Landing Stone with a short page. That page links to the gated app (`https://enter.swaggconsulting.com/gate` after that host is approved, or `https://baileyos-app.vercel.app/gate` until then) and to the Canon.
4. Leave the workflow trigger on `main` only, so the lock cannot publish from an unmerged branch.

Until that follow-up is merged, the Pages copy is the unlocked copy.
