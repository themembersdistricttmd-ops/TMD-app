# TMD — The Members District

Private beta app built with Next.js and Supabase.

## Supabase deployment configuration

The app intentionally remains buildable when Supabase has not been connected yet. The public home shell will render, but sign-in, publishing, likes, comments, follows, and member profiles remain unavailable until these environment variables are configured for the Vercel project:

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable key. The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted.

Set them in the Vercel project's Environment Variables for the Preview and Production environments, then redeploy. These are public client credentials; never put a Supabase service-role key in a `NEXT_PUBLIC_*` variable or commit secrets to this repository.

Apply `supabase/migrations/20261217_social_beta.sql` in the Supabase SQL editor before enabling the social feed database features.

## Local development

Copy `.env.example` to `.env.local`, fill in the Supabase project URL and publishable key, then run `npm install` and `npm run dev`.

## Creator earnings and iOS release planning

See [TMD release and monetization notes](docs/TMD_RELEASE_AND_MONETIZATION.md) for the creator revenue data model, required Supabase migration order, security boundaries, and the remaining work before real stream/view earnings or payouts can be enabled.

Apply migrations in filename order. The creator monetization foundation is in `supabase/migrations/20261222_creator_monetization.sql`. The dashboard is a reporting shell until a trusted server-side event processor, rights checks, revenue rules, and payout provider are implemented.

The Vercel app is the web beta, not an App Store binary. Native iOS packaging, signing, TestFlight, and App Store review are separate release steps.
