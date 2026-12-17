# TMD release and monetization implementation notes

## Creator revenue model

TMD's creator model has three intended revenue channels:

1. **Music streaming** — approved catalog plays that pass TMD's future qualification and fraud checks.
2. **Episodes and video** — qualified episode/video views, with watch time and invalid-traffic checks.
3. **Sponsorships** — approved campaigns with a recorded gross fee and creator share.

The Artist Studio links to **Creator Earnings** at `/artist/studio/earnings`. The page reads approved earning events, pending review activity, published monthly statements, and payout history from Supabase. It does not fabricate balances when the database is not configured.

## Database foundation

Apply migrations in filename order, including:

- `supabase/migrations/20261221_tmd_controlled_publishing.sql`
- `supabase/migrations/20261222_creator_monetization.sql`

The monetization migration creates:

- `creator_earning_events` — idempotent event keys, type, quantity, watch time, gross revenue, creator earnings, currency, status, and occurrence time.
- `creator_monthly_statements` — monthly channel breakdown and published statement totals.
- `creator_payouts` — payout state and provider transfer reference.
- `creator_sponsorships` — approved campaign and creator-share records.

RLS lets an artist read only rows attached to their own artist profile; TMD administrators can review records. Client roles receive read access only. They cannot write streams, views, statements, sponsorship revenue, or payouts.

## Not activated yet

The schema and dashboard are foundations, not a live royalty engine. Before real earnings can be shown or paid, TMD must still:

- Define the qualified stream rule, qualified episode view/watch-time rule, fraud controls, and reporting cutoffs.
- Approve master and publishing rights for each release, and creator/license rights for each episode.
- Decide revenue pools, platform deductions, creator splits, minimum payout threshold, and payout schedule.
- Build a trusted server-side event processor that verifies playback/view events, deduplicates event keys, calculates approved earnings, and publishes monthly statements.
- Select and configure a payment provider and complete creator identity/tax onboarding.
- Test reversals, disputes, failed payouts, refunds, chargebacks, and audit trails.

Never expose a Supabase service-role key in browser code or a `NEXT_PUBLIC_*` variable.

## $4.99 District membership

The District page displays the planned **$4.99 monthly** price and clearly says checkout/access verification are not active in the beta. Do not collect a subscription payment until entitlement checks, cancellation handling, restore-purchase behavior, and the appropriate Apple in-app purchase flow for iOS are implemented and tested.

## iPhone and App Store path

The current project is a server-rendered Next.js web app deployed on Vercel. A Vercel URL is not itself an App Store app. The next native-app phase needs an iOS wrapper/native integration, Xcode signing and archive, TestFlight testing, App Store Connect metadata, privacy disclosures, account deletion, user-generated-content moderation/report/block workflows, and Apple review.

Do not add a thin webview wrapper as a shortcut. TMD should retain meaningful native/mobile functionality and satisfy Apple's current review requirements. The native packaging choice and build environment should be confirmed before adding Capacitor or other native dependencies; the current app uses server-side Supabase auth and is not configured for static export.

## Beta verification checklist

- [ ] Apply Supabase migrations in order.
- [ ] Set the Supabase URL and publishable key in Vercel Preview and Production.
- [ ] Confirm sign-in, artist authorization, and owner-only publishing.
- [ ] Confirm creator earnings page handles an unapplied migration without showing fake balances.
- [ ] Add server-side verified event ingestion and tests before enabling monetization.
- [ ] Test iPhone Safari layout and all routes.
- [ ] Complete native iOS packaging and TestFlight before App Store submission.
