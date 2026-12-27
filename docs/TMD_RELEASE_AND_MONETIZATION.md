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


## Platform-wide monetization build

The platform-wide ledger migration is `20261227070000_tmd_platform_monetization.sql`. It adds CEO-controlled source switches, rights approvals, playback sessions, a platform revenue ledger, creator allocations, orders, memberships, payment-webhook idempotency, payout onboarding status, advertising campaigns, and an audit log. The separate playback-position migration adds a media-position checkpoint used alongside server timestamps.

All new ledger and payment tables are server-write only. Artists can read only their own creator allocations, earning records, statements, payouts, and payout-onboarding status. Members can read only their own orders and membership status. CEO-only settings and platform revenue remain restricted to TMD admins.

### Playback qualification

The music player and direct-hosted series player request a server-issued playback session. Heartbeats are accepted only when media position advances plausibly over a short server-timed interval. Once CEO-configured thresholds are met, the server creates a deduplicated pending activity record with zero earnings. A qualified play is not itself revenue: money is allocated only after actual settled revenue enters the platform ledger and an approved rights/revenue allocation process runs.

Third-party YouTube/Vimeo embeds are not treated as qualified TMD playback because TMD cannot independently verify their playback position. Direct-hosted episode media is required for TMD-side watch-time qualification.

### Server configuration still required

- `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) must be configured as a server-only Vercel environment variable for trusted event and payment processing. Never prefix it with `NEXT_PUBLIC_`.
- Square OAuth is wired for CEO authorization. Configure `SQUARE_APPLICATION_ID`, `SQUARE_APPLICATION_SECRET`, `SQUARE_OAUTH_REDIRECT_URL`, `SQUARE_ENVIRONMENT=sandbox`, and a random 32-byte `SQUARE_TOKEN_ENCRYPTION_KEY` in Vercel. Register the exact callback URL `/api/admin/square/callback` in the Square Developer Dashboard. The OAuth callback encrypts access/refresh tokens at rest and stores the available merchant locations; CEO selects the checkout location. The webhook path still requires `SQUARE_WEBHOOK_SIGNATURE_KEY` and `SQUARE_WEBHOOK_NOTIFICATION_URL` before payments can be verified.
- A creator payout provider and its verified onboarding/tax process must be selected separately. Square Checkout handles TMD's customer payments; do not assume it automatically splits and pays independent creators.
- CEO must set the creator percentage, qualification thresholds, payout minimum/schedule, rights approvals, and source switches before any real earnings or payout can be activated. No creator split is preselected in code.
- The current $4.99 monthly District membership price is configured as a plan value, but checkout remains disabled until a Square subscription plan variation is linked and end-to-end tested. Native iOS digital membership checkout requires the applicable Apple in-app purchase flow.


### Square checkout and webhook lifecycle

The server checkout route supports member sign-in, merch cart validation and stock reservation, the District monthly subscription plan, and rights-cleared premium content. Checkout uses Square-hosted payment links. The Square webhook endpoint is `/api/webhooks/square`; configure that exact HTTPS notification URL in Square Developer Dashboard, subscribe to payment, subscription, and refund events, and store the matching signature key plus exact notification URL in Vercel. Webhook signatures are checked against the raw request body with constant-time comparison; provider event IDs and payment IDs are deduplicated.

Merch stock is reserved atomically while checkout is open and automatically released after 30 minutes by a Vercel Cron job. Set `CRON_SECRET` in Vercel for the scheduled cleanup route. Completed payments are re-fetched from Square before TMD records the revenue. Refund updates reverse the net ledger and premium entitlements; creator earnings remain pending review.

Square subscription checkout uses a Square subscription-plan variation. The CEO can create the $4.99 monthly District plan after Square OAuth is connected and an active merchant location is selected. Square's hosted subscription flow requires a plan variation and creates the subscription after the buyer completes checkout. The webhook links the subscription back to the pending TMD membership and only then activates the paid-member entitlement.
