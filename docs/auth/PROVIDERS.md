# Sign-in providers for 360° Brewing and BaileyOS

This page is for the owner. It does not change Supabase, Vercel, or the live site by itself.

People can become members by signing in with Google, X, LinkedIn, or Facebook. Each sign-in has equal standing. Signing in is optional. The public pages stay free with no login. Full suite rooms still open only after the Steward approves a seat by name.

LinkedIn already works. Leave LinkedIn as it is. Add the other three only when you are ready.

The callback URL every provider needs is:

`https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1/callback`

That is the Supabase address for project `rxckxwdvhjszzuqsvxdk`. Do not paste the BaileyOS website address into the provider callback box.

After a person finishes Google, X, LinkedIn, or Facebook, Supabase sends them back to the app at `/suite`.

Do not turn a Vercel flag on until that provider is saved in Supabase. A button with no keys behind it will fail.

## Before you start

1. Open [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Open the project named for BaileyOS Signal Finder Compass, ref `rxckxwdvhjszzuqsvxdk`.
3. In the left sidebar, click **Authentication**.
4. Click **URL Configuration**.
5. Confirm **Site URL** is `https://baileyos-app.vercel.app`.
6. Confirm **Redirect URLs** already include `https://baileyos-app.vercel.app/suite` and `https://baileyos-app.vercel.app`.
7. Leave those values as they are unless you later add another public host.

You will also use Vercel for the baileyos-app project. Open [https://vercel.com](https://vercel.com), open **baileyos-app**, then **Settings**, then **Environment Variables**. Add a flag only after the matching provider is saved in Supabase. After you add a flag, redeploy so the new button can appear.

## Google

### Make the Google keys

1. Open [https://console.cloud.google.com/](https://console.cloud.google.com/).
2. Sign in with the Google account that should own this app.
3. At the top, open the project picker and create a project, or pick the one you already use for BaileyOS.
4. Open **APIs & Services**, then **OAuth consent screen** (Google may label this **Google Auth Platform**).
5. Choose **External** if asked, then fill in the app name `360 Brewing` and your support email.
6. On the scopes or **Data Access** screen, keep only:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
7. Save the consent screen.
8. Open **Credentials**, or **Clients** if you are in Google Auth Platform.
9. Click **Create credentials**, then **OAuth client ID**. If you are in Google Auth Platform, click **Create client**.
10. Set the application type to **Web application**.
11. Under **Authorized JavaScript origins**, add `https://baileyos-app.vercel.app`.
12. Under **Authorized redirect URIs**, add exactly:
    `https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1/callback`
13. Click **Create**.
14. Copy the **Client ID** and **Client Secret**. Keep the secret private.

### Put the Google keys in Supabase

1. In Supabase, open **Authentication**, then **Sign In / Providers**.
2. Open **Google**.
3. Turn **Google Enabled** on.
4. Paste the Client ID and Client Secret.
5. Click **Save**.

### Show the Google button

1. In Vercel, baileyos-app, **Settings**, **Environment Variables**.
2. Add `NEXT_PUBLIC_AUTH_GOOGLE` with the value `1`.
3. Apply it to Production, and to Preview if you use preview links.
4. Redeploy baileyos-app.

Until that flag is `1`, the Google button stays hidden.

## X

Use X OAuth 2.0. Do not use the old Twitter OAuth 1.0a keys for this.

### Make the X app

1. Open [https://developer.x.com/](https://developer.x.com/).
2. Sign in.
3. Create a Project, then an App, or open the App you already made.
4. Open the App settings.
5. Find **User authentication settings** and click **Set up**.
6. Turn on **Request email from users**.
7. Set the type of app to **Web App**.
8. Set **Callback URI / Redirect URL** to exactly:
   `https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1/callback`
9. Set **Website URL** to `https://baileyos-app.vercel.app`.
10. Add a terms URL and a privacy URL if X asks for them. The public BaileyOS pages are enough if you do not have separate legal pages yet.
11. Save.
12. Open **Keys and tokens**.
13. Copy the **OAuth 2.0 Client ID**.
14. Click **Regenerate** next to **Client Secret**, confirm, and copy the secret. Keep it private.

The scopes X uses for this sign-in are the ones Supabase requests for X OAuth 2.0, including reading the signed-in user. You do not type those scopes into BaileyOS.

### Put the X keys in Supabase

1. In Supabase, open **Authentication**, then **Sign In / Providers**.
2. Open **X / Twitter (OAuth 2.0)**. Do not use the older Twitter provider.
3. Turn **X / Twitter (OAuth 2.0) Enabled** on.
4. Paste the Client ID and Client Secret.
5. Click **Save**.

### Show the X button

1. In Vercel, add `NEXT_PUBLIC_AUTH_X` with the value `1`.
2. Redeploy baileyos-app.

Until that flag is `1`, the X button stays hidden.

## Facebook

### Make the Facebook app

1. Open [https://developers.facebook.com/](https://developers.facebook.com/).
2. Sign in and open **My Apps**.
3. Click **Create App**.
4. Choose the option that lets people sign in, often named **Authenticate and request data from users with Facebook Login**.
5. Name the app `360 Brewing` and create it.
6. Open **Facebook Login**, then **Settings**. If you do not see Facebook Login, add that product first.
7. Under **Valid OAuth Redirect URIs**, add exactly:
   `https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1/callback`
8. Save the changes.
9. Open **Use cases**, or **App Review** then **Permissions and features**.
10. Make sure both `public_profile` and `email` are added. Email is required.
11. Open **App settings**, then **Basic**.
12. Copy the **App ID** and **App Secret**. Keep the secret private.
13. Add the app domain `baileyos-app.vercel.app` if Facebook asks for it.
14. While the Facebook app is still in development, only people you add as testers can sign in. Switch the app to Live when you are ready for everyone.

### Put the Facebook keys in Supabase

1. In Supabase, open **Authentication**, then **Sign In / Providers**.
2. Open **Facebook**.
3. Turn **Facebook Enabled** on.
4. Paste the App ID as the Client ID, and the App Secret as the Client Secret.
5. Click **Save**.

### Show the Facebook button

1. In Vercel, add `NEXT_PUBLIC_AUTH_FACEBOOK` with the value `1`.
2. Redeploy baileyos-app.

Until that flag is `1`, the Facebook button stays hidden.

## LinkedIn

LinkedIn stays on. You do not need a new LinkedIn flag for the current button to keep working.

If you ever need to hide LinkedIn, set `NEXT_PUBLIC_AUTH_LINKEDIN` to `0` and redeploy. Leave that flag unset to keep LinkedIn exactly as it is now.

The LinkedIn callback URL is the same Supabase address:

`https://rxckxwdvhjszzuqsvxdk.supabase.co/auth/v1/callback`

LinkedIn scopes already used by this app are `openid`, `profile`, and `email`.

## After the buttons work

1. Open [https://baileyos-app.vercel.app/gate](https://baileyos-app.vercel.app/gate) on an iPhone in Safari, on an Android phone in Chrome, and on a desktop browser.
2. Confirm you see only the buttons whose flags you turned on.
3. Sign in with each enabled provider, stay in the same browser, and confirm you return to BaileyOS.
4. A new member can save Signal Fish progress and open a personal dashboard.
5. Full suite rooms still wait for the Steward to approve that person by name.

## Database note

A later migration file, `baileyos-app/supabase/migrations/20270101180000_suite_oauth_providers.sql`, lets the member list store Google, X, and Facebook subjects. This pull request does not run that file on the live database. Until someone applies it, LinkedIn members keep working. After Google, X, or Facebook is live, apply that file in the Supabase SQL editor if new members cannot be recorded.

## Flags

| Flag | Default | What it does |
| --- | --- | --- |
| `NEXT_PUBLIC_AUTH_GOOGLE` | off | Shows **Sign in with Google** when set to `1` |
| `NEXT_PUBLIC_AUTH_X` | off | Shows **Sign in with X** when set to `1` |
| `NEXT_PUBLIC_AUTH_LINKEDIN` | on | Hides LinkedIn only when set to `0` |
| `NEXT_PUBLIC_AUTH_FACEBOOK` | off | Shows **Sign in with Facebook** when set to `1` |
