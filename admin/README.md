# Private admin: yazeed.space/admin

A private command center behind your own username and password. This repository is public, so it holds only an empty shell and the server code. Your schedule lives in the private repo `HIH2027/yazeed-command-center`. The server reads it only after you sign in.

## How it is protected

- **Nothing personal in this repo.** The page, its script and its styles contain no dates, names or plans; every label comes from the private data after sign-in. The licensed Thmanyah fonts are served only to a signed-in session.
- **Password.** Only an scrypt hash is stored, in Vercel's environment variables. The password itself is never stored anywhere and never sent to Claude or GitHub.
- **Session.** A signed cookie that is `HttpOnly`, `Secure` and `SameSite=Strict`, and expires after 12 hours. Every change also needs a same-origin header, which blocks cross-site requests.
- **Brute force.** Each failed sign-in waits about a second. After 5 failures an address is locked out, starting at 1 minute and doubling up to 1 hour. Add the Vercel Firewall rule below for a hard limit across all servers.
- **Missing settings fail closed.** If any environment variable is missing, the API answers 503 and shows nothing.
- **Hidden from search.** `/admin` and `/api` send `noindex`, a strict Content-Security-Policy, `X-Frame-Options: DENY` and `no-store`.

## One-time setup (about 10 minutes)

1. **Choose your username and password.** In this folder, run:
   ```
   node tools/admin-setup.mjs
   ```
   It asks for both (the password isn't shown as you type) and prints `ADMIN_USER`, `ADMIN_PASS_HASH` and `SESSION_SECRET`.
2. **Create the GitHub token.** Go to GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token.
   - Repository access: *Only select repositories* → `HIH2027/yazeed-command-center`.
   - Permissions: *Contents → Read and write*. Nothing else.
   - Expiration: up to a year. Note the date so you can renew it.
3. **Add the variables in Vercel.** Go to Vercel → project `yazeed-portfolio` → Settings → Environment Variables, and add these for Production and Preview, marked *Sensitive*:
   - `ADMIN_USER`
   - `ADMIN_PASS_HASH`
   - `SESSION_SECRET`
   - `GITHUB_TOKEN`
   - `DATA_REPO` = `HIH2027/yazeed-command-center`
4. **Redeploy**, then open `https://yazeed.space/admin` and sign in.
5. **Recommended:** add a Vercel Firewall rule. Rate limit `/api/login` to 10 requests per minute per IP, with action *Deny*.

## Changing the password

Run step 1 again, replace `ADMIN_PASS_HASH` in Vercel and redeploy.

To sign out every device, also replace `SESSION_SECRET`.

## Claude Duet

Duet works on the private repo, not on this site. Its rules are in `DUET.md` in that repo:
- **Daily check:** it checks your email and this site's deployments every day.
- **Suggestions:** it writes what it finds to `data/inbox.json`. They show in the admin under *Suggestions*, where you approve or reject them.
- **Direct edits:** it changes `data/schedule.json` only when you tell it to.

## Local testing

Set the same variables in your shell, then run:
```
node tools/dev-server.mjs
```
and open http://localhost:8790/admin/.
