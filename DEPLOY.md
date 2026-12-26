# Publishing SAHI LMS

Read this before pushing or hosting anything. It covers https://sahi-lms.vercel.app.

## What is ready

| | |
|---|---|
| Repository | https://github.com/rajesharumalla/SAHI-LMS |
| Finished version | branch `claude/new-design-and-live-updates` (site code `574bf59`, plus one commit adding this file and `.gitignore` rules) |
| Live now (old version) | `main` at `86ff56d` |
| Hosting | Vercel project `rajesh1104/sahi-lms`, which builds from GitHub. `main` is production; other branches get a preview |
| Build | `npm run build`, output folder `dist` (Vite; see `vercel.json`) |
| Node | tested with 24. The version Vercel uses is in Project Settings and has not been checked |

The branch is ahead of `main` with nothing to resolve, so `main` can simply move forward to it.

## Two things to know first

1. **The local branch called `main` is not GitHub's `main`.** It is an older, separate history with one commit (`04196fe`). Never commit from it, merge it or push it. The steps below never check it out.
2. **`.openai/hosting.json` belongs to a different kind of hosting** (a static site made from `dist`). Using it does not update sahi-lms.vercel.app. To update that address, use the GitHub and Vercel steps below.

## Steps

Run these in the project folder. Stop if any step fails.

1. Check the starting point. The branch must be `claude/new-design-and-live-updates`, with no changed files.

   ```
   git fetch origin
   git status
   git log --oneline -3
   git merge-base --is-ancestor origin/main HEAD
   ```

   The last command prints nothing and succeeds. If it fails, `main` has changed since this was written: stop and look before going on.

2. Install, check and build. Stop the local site first (Ctrl+C) if it is running, because `npm ci` replaces `node_modules`.

   ```
   npm ci
   npx tsc -b
   npm run build
   ```

3. Push the branch. The last commit is only on this computer until you do.

   ```
   git push origin claude/new-design-and-live-updates
   ```

4. Wait for Vercel to finish the preview, then open it while signed in to Vercel and go through the checklist below:
   https://sahi-lms-git-claude-new-design-and-live-updates-rajesh1104.vercel.app

5. Publish by moving GitHub's `main` forward to this commit. No force is needed.

   ```
   git push origin HEAD:main
   ```

   If GitHub refuses it, do not force it. Run step 1 again.

6. Wait for the production build in Vercel, then go through the checklist on https://sahi-lms.vercel.app in a private window.

## Never

- Force-push, or rewrite history on GitHub.
- Commit or push from the local `main` (`04196fe`).
- Commit `.env` files, backup folders, `Claude outputs`, `output`, `tmp` or `.openai`.
- Change the Supabase tables or policies. This version needs no database change.

## Environment variables

Set in Vercel (Project Settings, Environment Variables). Names only; never put values in the repository.

| Name | Use |
|---|---|
| `VITE_SUPABASE_URL` | Address of the Supabase project |
| `VITE_SUPABASE_ANON_KEY` | The publishable key or legacy anon key. Never a secret or service key |
| `VITE_USE_MOCK_API` | Optional. `true` keeps everything in the browser even when Supabase is set |

- **With the first two:** each visitor gets a private workspace saved in Supabase through an anonymous sign-in.
- **With neither:** the site works fully, and saves only in the visitor's browser.
- **With only one:** the build stops with an error on purpose.

The README says they are set for Production only. If so, the preview saves in the browser, and the online database is first used on the live site. Check saving there straight after publishing.

## Checklist

- [ ] Home page opens; every link and button in the header and footer works
- [ ] Login page: "Open the demo account" works for Administrator, Teacher and Student
- [ ] `/login?role=student` opens directly; `/student/fees` still opens after a refresh when signed in
- [ ] An address that does not exist shows "Page not found"
- [ ] Add a notice as administrator, reload, and it is still there
- [ ] Hindi, dark theme, and a real phone
- [ ] Sharing the address in a chat shows the SAHI LMS picture and title
- [ ] No errors in the browser console

## Going back to the old version

**Fastest:** in Vercel, open Deployments, find the production deployment for `86ff56d` (`HqNJie8QWV8hfa4joA4yJnBgUJ9d`) and choose the option to roll back to it or promote it. Afterwards, check whether Vercel still publishes new pushes to `main` automatically.

**In git, without a force-push:** put the old files back as a new commit.

```
git fetch origin
git switch -c rollback origin/main
git rm -rq .
git checkout 86ff56d -- .
git commit -m "Return to the previous version"
git push origin HEAD:main
```

This changes the project folder to the old version. `git switch claude/new-design-and-live-updates` brings the new one back.

## Known limits

- **Not for real student data yet.** Passwords and roles are checked in the browser, not by a server.
- **No sharing between computers.** Each browser has its own workspace, so two people do not see each other's changes.
- **Recorded, not performed:** payments are only recorded, submitted files stay on the student's device, reminders are copied for you to send, and guided lessons have no video. The pages say so.
- **Not tested:** the Vercel preview, the real Supabase database, real phones, Safari and Firefox.
- **Missing:** contact, privacy and terms pages. They need the organisation's name, address, email, phone number and the person responsible for data.
