# Prepare enter.swaggconsulting.com

Nothing in this file changes DNS, Vercel, or Supabase. These are the steps for Brian to approve later. Nothing goes live from the gate pull request.

The app already accepts either host. Canonical links and the sign-in return use the host that served the page. Switching later is adding the domain in Vercel, adding the DNS record below, and adding the Supabase redirect URL. No further code change is required for `enter.swaggconsulting.com`.

## Hosts the app already allows

`baileyos-app/lib/hosts.ts` allows:

- `baileyos-app.vercel.app`
- `360degreebrewing.swaggconsulting.com`
- `enter.swaggconsulting.com`

An unknown host still uses `https://360degreebrewing.swaggconsulting.com` as the canonical origin. A preview hostname is not treated as the public origin.

Extra hosts can be added later with the env var `NEXT_PUBLIC_APP_HOSTS` (comma-separated). This pull request does not set that variable and does not change any Vercel env var.

The LinkedIn return is `window.location.origin + '/suite'`. On the new host that is `https://enter.swaggconsulting.com/suite`.

## Backup before any DNS change

In Hostinger, open the DNS zone for `swaggconsulting.com` and take a DNS snapshot, or export the zone, before adding a record. Keep that snapshot. This pull request does not create one.

Write down the current records for the name `enter`. If there is no record, rollback is deleting the one record you add.

Do not change apex `A`, `AAAA`, `NS`, or `MX` records. The existing site and mail stay as they are. Location for the business remains Grand Junction, CO.

## Vercel domain step, later

Project: **baileyos-app**. Do not change env vars. Do not promote a preview to production.

1. Open the baileyos-app project in Vercel.
2. Go to Settings → Domains.
3. Add `enter.swaggconsulting.com`.
4. Read the DNS record Vercel shows. For this subdomain it is a CNAME.

Do this only when the gate is approved to go live. Adding the domain, together with the DNS record, is what makes the hostname resolve.

## Hostinger DNS record, later

| Type | Name | Target |
| --- | --- | --- |
| CNAME | `enter` | `cname.vercel-dns.com` |

Use the exact target Vercel shows on the domain screen if it differs from `cname.vercel-dns.com`. Vercel's instruction for a subdomain is a CNAME to `cname.vercel-dns.com`.

Leave the record as DNS only. Do not change any other name in the zone.

## Supabase redirect URL, later

Project A is BaileyOS Signal Finder Compass, ref `rxckxwdvhjszzuqsvxdk`.

In Authentication → URL Configuration → Redirect URLs, add both of these and do not remove the URLs already on the list:

- `https://enter.swaggconsulting.com/suite`
- `https://enter.swaggconsulting.com`

Do not change the Site URL as part of this pull request. Leave it until Brian chooses the primary host. This pull request does not change Supabase.

The LinkedIn callback path stays `/suite`.

## Rollback

Code: close the pull request and delete the branch `gate/one-roof`. Production is untouched until that pull request is merged. Do not merge it until Brian says so.

If the later domain steps were already applied:

1. In Vercel, baileyos-app → Settings → Domains, remove `enter.swaggconsulting.com`.
2. In Hostinger DNS, delete the `enter` CNAME.
3. If anything else in the zone changed, restore the DNS snapshot taken before the edit.
4. In Supabase, remove the two redirect URLs added above. Leave the existing Site URL and the existing redirect URLs.

`360degreebrewing.swaggconsulting.com` and `baileyos-app.vercel.app` keep working either way.

## What this pull request does not do

- It does not change DNS.
- It does not add the Vercel domain.
- It does not change env vars.
- It does not write Supabase data, and it does not write an age row.
