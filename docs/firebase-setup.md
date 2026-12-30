# Firebase setup

Electrance uses Firebase for **authentication only**. No song data is stored
server-side — songs live in `localStorage`, download as `.json` / `.wav` / `.midi`,
and share links carry the whole song deflate-compressed in the URL hash.

The Realtime Database exists purely to hold two display counters.

Everything runs on the free **Spark** plan, which needs no payment method.

## Current project

This is already provisioned. Values below match `window.ELECTRANCE_FIREBASE`
in [`js/auth.js`](../js/auth.js).

| | |
|---|---|
| Project name | `electrance` |
| Project ID | `electrance-3a23e` |
| Project number | `34805023124` |
| Web app | `electrance-studio` |
| Database URL | `https://electrance-3a23e-default-rtdb.firebaseio.com` |
| Database region | `us-central1` |
| Plan | Spark (no-cost) |
| Owner | `royalstopdawg12@gmail.com` |

Console: <https://console.firebase.google.com/project/electrance-3a23e>

Analytics, Gemini in Firebase and the Google Developer Program were all declined
during setup; each was on by default. Firebase Hosting was not set up, since the
site is served by GitHub Pages.

### What is configured

- **Email/Password** sign-in: enabled. Email-link (passwordless) is off.
- **Authorized domains**: `localhost`, `electrance-3a23e.firebaseapp.com`,
  `electrance-3a23e.web.app`, `electrance.xyz`, `www.electrance.xyz`.
- **Realtime Database**: created in locked mode, then the rules in
  [`database.rules.json`](../database.rules.json) were published.

The config values are **not secrets**. A Firebase web config identifies the
project to the browser and is designed to ship in client code. Access is
controlled by the sign-in method and the database rules, not by hiding it.

## Reproducing this from scratch

1. **Create the project** at <https://console.firebase.google.com>. Stay on Spark.
   Decline Analytics, Gemini and the Developer Program unless you want them.
2. **Register a web app** (`</>` icon). Do *not* enable Firebase Hosting.
   Copy the `firebaseConfig` values into `js/auth.js`.
3. **Authentication → Get started → Email/Password → Enable → Save.**
4. **Authentication → Settings → Authorized domains** → add `electrance.xyz`
   and `www.electrance.xyz`.
5. **Realtime Database → Create Database** → pick a region → **Start in locked
   mode**. Then open the **Rules** tab, paste `database.rules.json`, **Publish**.
   The database URL appears once it exists; put it in `js/auth.js` as
   `databaseURL`.

### Gotchas worth knowing

- **The rules linter rejects the ternary operator.** An increment-only rule
  written as `!data.exists() ? newData.val() === 1 : ...` fails to parse with
  misleading errors (`Unknown variable 'newDa'`, `Expected ':'`). The published
  rules use short-circuit `||` instead. Keep it that way.
- **Authorized domains matter for email action links and OAuth redirects**, not
  for `signInWithEmailAndPassword` itself — that call is authenticated by the
  API key and works from any origin. So a missing domain does *not* break
  password sign-in; it breaks the verification and password-reset links, which
  are built against `authDomain`. Add the domains anyway.
- **Locked mode denies everything until you publish rules**, so the counters
  fail silently (they are wrapped in try/catch) if you skip that step.

## Retiring Supabase

Once sign-in works on the live domain, delete the Supabase project `electrance`
(ref `vbhslbzkoaphtgnijzhq`). That frees nothing on the Supabase free plan —
paused projects don't count against the 2-active-project limit — but it removes
a dead backend and an unused publishable key from the codebase.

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
