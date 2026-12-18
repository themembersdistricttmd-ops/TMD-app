-- TMD approved-media delivery without public access to submission records.
-- Apply after 20261221_tmd_controlled_publishing.sql.
-- This entire migration is one DO statement for the Supabase SQL Editor.

DO $tmd_migration$
BEGIN
  EXECUTE $cmd$
    DROP POLICY IF EXISTS "Public can view approved TMD releases"
    ON public.submissions
  $cmd$;

  EXECUTE 'REVOKE SELECT ON public.submissions FROM anon';

  EXECUTE $cmd$
    CREATE OR REPLACE FUNCTION public.tmd_get_approved_release(p_release_id uuid)
    RETURNS TABLE(file_url text)
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $function$
      SELECT s.file_url
      FROM public.submissions AS s
      WHERE s.id = p_release_id
        AND s.status = 'approved'
        AND s.file_url IS NOT NULL
      LIMIT 1
    $function$
  $cmd$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.tmd_get_approved_release(uuid) FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.tmd_get_approved_release(uuid) TO anon, authenticated';

  EXECUTE $cmd$
    CREATE OR REPLACE FUNCTION public.tmd_is_approved_release_object(p_object_name text)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $function$
      SELECT EXISTS (
        SELECT 1
        FROM public.submissions AS s
        WHERE s.file_url = p_object_name
          AND s.status = 'approved'
      )
    $function$
  $cmd$;

  EXECUTE 'REVOKE ALL ON FUNCTION public.tmd_is_approved_release_object(text) FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.tmd_is_approved_release_object(text) TO anon, authenticated';

  EXECUTE $cmd$
    DROP POLICY IF EXISTS "Public can read approved TMD release objects"
    ON storage.objects
  $cmd$;

  EXECUTE $cmd$
    CREATE POLICY "Public can read approved TMD release objects"
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (
      bucket_id = 'tmd-artist-submissions'
      AND public.tmd_is_approved_release_object(name)
    )
  $cmd$;
END
$tmd_migration$;
