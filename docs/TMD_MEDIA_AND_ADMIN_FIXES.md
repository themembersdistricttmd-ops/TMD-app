# TMD approved media delivery and admin access

## What changed

- Approved songs and videos are played from the Explore page through `/api/releases/[id]`.
- The API route only signs files attached to a submission whose status is `approved`.
- The artist-submissions bucket remains private. Signed URLs expire after a short period.
- The management dashboard and management pages require a signed-in account present in `public.admin_users`.
- `/admin/login` now signs in through Supabase Auth and verifies admin membership before opening the dashboard.
- GitHub Actions runs a Next.js build for pushes and pull requests.

## Supabase migration

Apply `supabase/migrations/20261223_tmd_approved_media_delivery.sql` after the existing controlled-publishing migration.

The migration grants public read access only to approved submission rows and to storage objects whose paths match an approved submission. Do not make the `tmd-artist-submissions` bucket public.

## Admin setup

The owner account must already exist in Supabase Auth and its user ID must be present in `public.admin_users`. The admin login page does not create or promote admin accounts.

## Deployment verification

After merging, confirm the Vercel deployment succeeds and test:
1. A non-admin account is redirected away from `/admin`.
2. An authorized admin can sign in and open each management section.
3. A pending submission cannot be streamed from the release API.
4. An approved submission plays from Explore while its storage bucket remains private.
5. Rejected and missing release IDs return 404.
