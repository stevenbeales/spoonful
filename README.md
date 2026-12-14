# Spoonful

A gentle social network and pacing tracker for people living with fibromyalgia.

- **Social:** feed with gentle reactions ("Gentle hug", "Me too", "Sending spoons"), replies, content notes, audiences (everyone / followers / only me), groups, follows, blocks, direct messages with live updates, notifications, virtual meetups with RSVP, search, profiles, and a moderation queue with automated screening.
- **Trackers (14):** daily check-in, pain & flare diary, food & vitals log, activity log, envelope log, symptom log, weekly schedule, daily mood chart, energy envelope, CFS/FM rating scale, targets, daily routines, relapse worksheet, special event worksheet. Most are adapted from forms in *The Patient's Guide to Chronic Fatigue Syndrome and Fibromyalgia* by Bruce Campbell (2006).
- **Insights:** 30-day trends, flare triggers and a copyable 14-day appointment summary.
- **SaaS:** Stripe subscriptions (Plus, Care Circle), optional paywall, scheduled email reminders and digests, data export and account deletion.

## Architecture

One Next.js app (App Router, Server Actions) on Vercel, with Supabase for Postgres, auth and realtime.

The app has two halves that never mix:

| | Social data | Health logs |
|---|---|---|
| Tables | profiles, posts, comments, reactions, groups, messages, events… | `tracker_entries` only |
| Who can read | Row-level security by audience, follows and blocks | Owner only, every operation |
| Stored as | Plain rows | AES-256-GCM ciphertext, encrypted in the app with `HEALTH_DATA_KEY` |
| Shared how | — | Only as a **summary card copied into a post**, when the member chooses to share and has turned on sharing consent |

Social queries never read `tracker_entries`. Moderators can hide posts but cannot read health logs.

Consent is recorded separately for **collecting** health logs and **sharing** summaries (Washington's My Health My Data Act requires separate consents). There are no ad pixels or third-party trackers: under the FTC Health Breach Notification Rule, sharing health data without authorization counts as a breach.

```
src/
  app/
    (app)/           signed-in pages: home, track, insights, groups, messages, events, notifications, u/[handle], account, plans, admin
    actions/         server actions: social, trackers, account, admin, auth
    api/             export, stripe (checkout, portal, webhook), cron (reminders, digest)
    login, welcome, auth/callback, privacy, terms, page.tsx (landing)
  components/trackers/  editor (autosave + fields) and the 14 tracker screens
  lib/               supabase clients, crypto, tracker definitions and store, insights, session
  proxy.ts           refreshes the Supabase session; redirects signed-out visitors
supabase/
  migrations/        schema, row-level security, triggers
  seed.sql           starter groups
  tests/             RLS tests that run on plain Postgres
```

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Apply the schema. Either use the CLI:
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
   or paste `supabase/migrations/20261213000000_init.sql` and then `supabase/seed.sql` into the SQL editor.
3. **Authentication › URL configuration:** set the Site URL to your app's URL and add `https://YOUR-DOMAIN/auth/callback` (and `http://localhost:3000/auth/callback`) to the redirect URLs.
4. **Authentication › Emails:** the default email templates work. For production, set up custom SMTP so sign-in links aren't rate-limited.
5. Make yourself a moderator after you first sign in:
   ```sql
   update profiles set role = 'admin' where handle = 'your_handle';
   ```

### 2. Environment

Copy `.env.example` to `.env.local` and fill it in. Generate the health data key with:

```bash
openssl rand -base64 32
```

**Back up `HEALTH_DATA_KEY` somewhere safe (a password manager).** If it is lost, every health log becomes unreadable. If it leaks, rotate it. Keep it out of the database.

### 3. Run locally

```bash
npm install
npm run dev
```

### 4. Deploy on Vercel

1. Import this repo in Vercel.
2. Add the same environment variables (Production and Preview). Set `NEXT_PUBLIC_SITE_URL` to your production URL.
3. Set `CRON_SECRET` to a random string. Vercel sends it to `/api/cron/*` on the schedule in `vercel.json` (daily reminders, weekly digest).

### 5. Stripe (when you're ready to charge)

1. Create two recurring prices (Plus $6/month and Care Circle $12/month) and put their IDs in `STRIPE_PRICE_PLUS` and `STRIPE_PRICE_CARE`.
2. Add a webhook endpoint at `https://YOUR-DOMAIN/api/stripe/webhook` for `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Turn on the customer portal in Stripe's billing settings.
4. Set `BILLING_ENFORCED=true` to put the Plus trackers behind the paid plan. The check-in, flare diary and rating scale stay free.

### 6. Email (optional)

Set `RESEND_API_KEY` and `EMAIL_FROM` to send check-in reminders and weekly digests. Emails never include health details.

## Tests

```bash
npm test          # encryption, tracker periods, spam screening
npm run test:db   # schema + row-level security on a local Postgres (needs psql; set PGHOST/PGPORT/PGUSER)
npm run typecheck && npm run lint
```

The RLS tests check, among other things:
- Members can't read or write anyone else's health logs, and neither can moderators.
- Followers-only and private posts stay hidden.
- Members can't post in groups they haven't joined, or promote themselves.
- Message settings and blocks are enforced.
- Hidden posts disappear from feeds, and signed-out visitors can read nothing.

## Before launch

- Have a lawyer review `/privacy` and `/terms` (template text) for the FTC Health Breach Notification Rule, Washington's My Health My Data Act and other state laws.
- Set up custom SMTP in Supabase and a sending domain for Resend.
- Clinic or support-group customers (the `org_id` column is reserved for them) may require HIPAA. That means Supabase's Team plan with the HIPAA add-on, a Business Associate Agreement (BAA) with every vendor that handles their data, and a review of this setup.
- Not built yet: Care Circle sharing with a caregiver, native apps, push notifications and image uploads.
