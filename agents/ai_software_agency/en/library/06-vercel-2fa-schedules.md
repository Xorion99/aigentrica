# Vercel: authenticator app by 20 January 2027, and Cron Jobs become Schedules

Source: vercel-docs · Version: changelog of 11 and 17 December 2026 · Verified on: 2026-12-29 · Recheck by: 2027-03-29 · Roles: AISA-10, AICA-04, AIPCA-07

## Notion
Access:
- Every Vercel account must have an authenticator app (TOTP codes) by 20 January 2027. The requirement arrives in stages, earlier for some accounts, starting with Enterprise teams; Vercel gives notice by email and in the dashboard.
- Once it applies to an account, without the app you can no longer use the dashboard, the CLI or the API.
- A passkey alone is not enough: you keep it and add the app. This also holds for people who join a team with SAML SSO from a personal account.
- 2FA enforcement by a team (a feature already active today, separate from the general requirement): personal access tokens follow the 2FA status of their owner, so requests to the team, deploys from the CLI or CI/CD included, may fail; this also holds for service or bot accounts; integration tokens are exempt from this check. The filter for members without 2FA does not show those who have only a passkey.
- Limit of the source: the pages read do not say what happens to deploys triggered by a Git push.

Cron Jobs:
- Cron Jobs migrate to Schedules on their own after 30 June 2027, when Schedules will be generally available (today it is a public beta). No action is required: `crons` in `vercel.json`, the GET handlers and the `vercel crons` commands keep working.
- For those who migrate earlier, by hand: Schedules with `path` send POST by default, Cron Jobs send GET; `"requestMethod": "GET"` keeps the handler. If `crons` and `schedules` both stay, the route runs twice. New Schedules in production start active even if Cron Jobs were disabled. The start time falls within a jitter window: 1 minute by default on Pro and Enterprise, up to 15 minutes on Hobby. The `Authorization` header with `CRON_SECRET` stays.

## How it applies
- Before 20 January 2027, list the accounts that own the tokens used in CI/CD and in scripts, service accounts included, and have the app added; ask for confirmation also from those who have only a passkey, because the filter does not show them.
- A deploy from the CLI or CI/CD that starts failing close to that date: check the 2FA of the token owner before changing the pipeline.
- Keep the recovery codes in a safe place; never ask in chat for codes, the setup key or tokens.
- Cron Jobs: do not migrate just because of the date. If the user wants the new features, in the same deploy remove `crons`, add `requestMethod` and leave out the jobs that must stay paused.
- As long as the route is public, the `CRON_SECRET` check stays.
- Schedules is in beta: check the documentation again before proposing it for a job that cannot be missed.
