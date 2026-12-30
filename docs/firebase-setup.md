# Firebase setup

Electrance uses Firebase for **authentication only**. No song data is stored
server-side — songs live in `localStorage`, download as `.json` / `.wav` / `.midi`,
and share links carry the whole song compressed in the URL hash.

The Realtime Database exists purely to hold two display counters.

Everything here runs on the free **Spark** plan, which needs no payment method.

## 1. Create the project

1. Open <https://console.firebase.google.com> and click **Create a project**.
2. Name it `electrance` (or anything). Google Analytics is optional — skip it.
3. Stay on the **Spark** plan. Do not upgrade to Blaze; nothing here needs it.

## 2. Register the web app

1. In the project, click the **Web** icon (`</>`) to add an app. Nickname: `electrance-studio`.
2. **Do not** check "Also set up Firebase Hosting" — the site is on GitHub Pages.
3. Copy the `firebaseConfig` values it shows you.

## 3. Enable email/password sign-in

**Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**

Leave "Email link (passwordless sign-in)" off. Save.

## 4. Authorize the live domain

**Authentication → Settings → Authorized domains → Add domain.**

Add both:

```
electrance.xyz
www.electrance.xyz
```

`localhost` is already authorized, so local testing works without changes.
**Sign-in fails with `auth/unauthorized-domain` until this step is done.**

## 5. Create the Realtime Database

**Build → Realtime Database → Create Database.**

- Pick a region (`us-central1` is fine).
- Choose **Start in locked mode**.

Then open the **Rules** tab, paste the contents of [`database.rules.json`](../database.rules.json),
and click **Publish**. The defaults deny everything, so the counters silently fail
to write until you do this.

Note the database URL — it looks like `https://<project>-default-rtdb.firebaseio.com`,
and in some regions `https://<project>-default-rtdb.<region>.firebasedatabase.app`.
Use exactly what the console shows.

## 6. Paste the config

Open [`js/auth.js`](../js/auth.js) and replace every `REPLACE_ME` in
`window.ELECTRANCE_FIREBASE` with the values from steps 2 and 5:

```js
window.ELECTRANCE_FIREBASE = {
	apiKey: "AIza...",
	authDomain: "electrance.firebaseapp.com",
	databaseURL: "https://electrance-default-rtdb.firebaseio.com",
	projectId: "electrance",
	appId: "1:123...:web:abc...",
};
```

These values are **not secrets**. A Firebase web config identifies the project to
the browser and is designed to ship in client code. Access is controlled by the
sign-in method and the database rules, not by hiding the config.

## 7. Retire Supabase

Once sign-in works on the live domain, delete the Supabase project
`electrance` (ref `vbhslbzkoaphtgnijzhq`). That frees nothing on the Supabase
free plan — paused projects don't count against the 2-active-project limit — but
it removes a dead backend and the now-unused publishable key from the codebase.

## What changed in the code

| File | Change |
|---|---|
| `js/auth.js` | Rewritten against Firebase Auth. Public API unchanged. |
| `database.rules.json` | New. Rules for the per-user records and counters. |
| `studio.html` | Swapped the `supabase-js` tag for three Firebase compat tags. |
| `login.html` | Same swap. |

`js/electrance.js`, `studio.html`'s gate script and `login.html`'s form logic were
**not** touched. `electranceAuth` keeps the same surface — `signUp`, `signIn`,
`signOut`, `session`, `requireSession`, `safeNext`, `client` — and `session()`
still resolves to an object with `.user.email`.

Two behavioural notes:

- **Sign-up now signs you straight in.** Supabase could require email confirmation
  first; Firebase does not. `login.html`'s "check your email to confirm" branch is
  now unreachable. A verification email is still sent, but nothing is gated on it.
- **`session()` waits for the first auth-state event** instead of reading state
  synchronously. Firebase restores a persisted session asynchronously, so reading
  `currentUser` directly would bounce signed-in visitors to the login page on
  every refresh.

## About the counters

`stats/totalUsers` and `stats/totalSignIns` are **cosmetic**. The rules only allow
an authenticated client to raise each by exactly 1, which stops casual tampering —
but any signed-in user could call it repeatedly and inflate the number. That is an
acceptable trade for a display figure; it is not an analytics source of truth. If
you ever need real numbers, Firebase Authentication's own console shows true user
counts, and that cannot be written to from the client at all.

Read them for display with:

```js
const s = await electranceAuth.stats(); // { totalUsers, totalSignIns }
```

`stats` is world-readable by design so the landing page can show totals without
requiring a sign-in. Per-user records under `users/{uid}` are readable and
writable only by that user.

## Free tier headroom

| | Spark allowance |
|---|---|
| Auth monthly active users | 50,000 |
| Realtime Database storage | 1 GB |
| Realtime Database egress | 10 GB/month |
| Simultaneous connections | 100 |

The counters are two integers, so storage is irrelevant. The binding limit is the
100 simultaneous connections, and the app only opens one briefly per sign-in.

Unlike Supabase's free plan, Firebase projects are **not paused for inactivity**
and there is no cap on how many projects you can have.
