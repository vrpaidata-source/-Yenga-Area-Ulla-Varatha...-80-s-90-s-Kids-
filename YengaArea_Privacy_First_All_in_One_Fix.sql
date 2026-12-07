-- ============================================================================
-- YENGA AREA — PRIVACY-FIRST + COMMUNITY-RULES SECURITY MIGRATION
-- Built against the supplied 07-Dec-2026 project ZIP and two Supabase CSVs.
-- Run once in Supabase SQL Editor as project owner.
--
-- IMPORTANT:
--   * This is a transactional migration. Any error rolls the transaction back.
--   * It does NOT delete user rows or storage objects.
--   * It changes access rules and makes the songs bucket private.
--   * Use the companion patched project files with this migration.
--   * Take a Supabase backup before running in production.
-- ============================================================================

BEGIN;

-- 0. Fail early if this migration is being run against a different schema.
DO $preflight$
BEGIN
  IF to_regclass('public.profiles') IS NULL
     OR to_regclass('public.posts') IS NULL
     OR to_regclass('public.comments') IS NULL
     OR to_regclass('public.user_settings') IS NULL
     OR to_regclass('public.follows') IS NULL
     OR to_regclass('public.blocks') IS NULL
     OR to_regclass('public.messages') IS NULL
     OR to_regclass('public.yau_songs') IS NULL
     OR to_regclass('storage.objects') IS NULL THEN
    RAISE EXCEPTION 'YAU_PREFLIGHT_FAILED: required table missing; no changes applied';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='profiles' AND column_name='id')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema='public' AND table_name='posts' AND column_name='visibility')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_schema='public' AND table_name='yau_songs' AND column_name='audio_path') THEN
    RAISE EXCEPTION 'YAU_PREFLIGHT_FAILED: schema does not match supplied audit; no changes applied';
  END IF;
END
$preflight$;

-- 1. Never let untrusted API roles create objects in public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

-- 2. Canonical visibility helpers. SECURITY DEFINER is needed because these
--    helpers inspect private settings while evaluating RLS policies.
CREATE OR REPLACE FUNCTION public.can_view_profile(p_owner uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_me uuid := auth.uid();
  v_private boolean := false;
BEGIN
  IF v_me IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF v_me = p_owner THEN RETURN true; END IF;

  IF EXISTS (
    SELECT 1 FROM public.blocks b
    WHERE (b.blocker_id=v_me AND b.blocked_id=p_owner)
       OR (b.blocker_id=p_owner AND b.blocked_id=v_me)
  ) THEN RETURN false; END IF;

  SELECT COALESCE(s.is_private,false) INTO v_private
  FROM public.user_settings s WHERE s.user_id=p_owner;

  IF NOT COALESCE(v_private,false) THEN RETURN true; END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.follows f
    WHERE f.follower_id=v_me AND f.following_id=p_owner
  );
END
$fn$;

CREATE OR REPLACE FUNCTION public.can_view_post(p_post_id bigint)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_me uuid := auth.uid();
  p public.posts%ROWTYPE;
  v_private boolean := false;
  v_following boolean := false;
  v_mutual boolean := false;
BEGIN
  IF v_me IS NULL OR p_post_id IS NULL THEN RETURN false; END IF;
  SELECT * INTO p FROM public.posts WHERE id=p_post_id;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p.user_id=v_me THEN RETURN true; END IF;

  IF COALESCE(p.hidden,false) OR COALESCE(p.is_hidden,false)
     OR COALESCE(p.review_status,'approved') <> 'approved' THEN RETURN false; END IF;

  IF EXISTS (
    SELECT 1 FROM public.blocks b
    WHERE (b.blocker_id=v_me AND b.blocked_id=p.user_id)
       OR (b.blocker_id=p.user_id AND b.blocked_id=v_me)
  ) THEN RETURN false; END IF;

  SELECT COALESCE(s.is_private,false) INTO v_private
  FROM public.user_settings s WHERE s.user_id=p.user_id;

  SELECT EXISTS (SELECT 1 FROM public.follows f
                 WHERE f.follower_id=v_me AND f.following_id=p.user_id)
    INTO v_following;

  IF COALESCE(v_private,false) AND NOT v_following THEN RETURN false; END IF;

  CASE COALESCE(p.visibility,'public')
    WHEN 'public' THEN RETURN true;
    WHEN 'followers' THEN RETURN v_following;
    WHEN 'friends' THEN
      SELECT v_following AND EXISTS (
        SELECT 1 FROM public.follows f
        WHERE f.follower_id=p.user_id AND f.following_id=v_me
      ) INTO v_mutual;
      RETURN v_mutual;
    ELSE RETURN false;
  END CASE;
END
$fn$;

CREATE OR REPLACE FUNCTION public.get_profile_privacy(p_ids uuid[])
RETURNS TABLE(user_id uuid,is_private boolean,hide_area boolean,hide_last_seen boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF p_ids IS NULL OR cardinality(p_ids)>200 THEN RAISE EXCEPTION 'INVALID_ID_LIST'; END IF;
  RETURN QUERY
    SELECT s.user_id,COALESCE(s.is_private,false),COALESCE(s.hide_area,false),COALESCE(s.hide_last_seen,false)
    FROM public.user_settings s
    WHERE s.user_id=ANY(p_ids);
END
$fn$;

-- Keep the old helper signature used by existing Storage policies, but remove
-- its former admin bypass. Admin membership is not a reason to bypass a user's
-- profile privacy setting.
CREATE OR REPLACE FUNCTION public.can_view_media(p_owner text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE v_owner uuid;
BEGIN
  BEGIN v_owner := p_owner::uuid;
  EXCEPTION WHEN others THEN RETURN false;
  END;
  RETURN public.can_view_profile(v_owner);
END
$fn$;

-- Storage path -> post visibility. Unlinked/orphan post media is owner-only.
CREATE OR REPLACE FUNCTION public.can_view_post_storage_object(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.posts p
    WHERE right(p.image_url, length(p_name)) = p_name
      AND (storage.foldername(p_name))[1]=p.user_id::text
      AND (
        public.can_view_post(p.id)
        OR (
          public.is_admin()
          AND (p.review_status='pending' OR COALESCE(p.hidden,false) OR COALESCE(p.is_hidden,false)
               OR EXISTS (SELECT 1 FROM public.reports r WHERE r.post_id=p.id))
        )
      )
  ) OR EXISTS (
    SELECT 1 FROM public.posts p
    WHERE right(p.image_url, length(p_name)) = p_name
      AND (storage.foldername(p_name))[1]=p.user_id::text
      AND p.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.messages m
    WHERE right(m.body,length(p_name))=p_name
      AND (storage.foldername(p_name))[1]=m.sender_id::text
      AND (m.sender_id=auth.uid() OR m.receiver_id=auth.uid())
      AND NOT COALESCE(m.hidden,false) AND NOT COALESCE(m.is_hidden,false)
      AND NOT EXISTS (
        SELECT 1 FROM public.chat_clears cc
        WHERE cc.user_id=auth.uid()
          AND cc.other_id=CASE WHEN m.sender_id=auth.uid() THEN m.receiver_id ELSE m.sender_id END
          AND m.created_at<=cc.cleared_at
      )
  ) OR EXISTS (
    SELECT 1 FROM public.comments c
    JOIN public.posts p ON p.id=c.post_id
    WHERE position(p_name in COALESCE(c.body,''))>0
      AND (storage.foldername(p_name))[1]=c.user_id::text
      AND NOT COALESCE(c.hidden,false) AND NOT COALESCE(c.is_hidden,false)
      AND public.can_view_post(p.id)
  ) OR EXISTS (
    SELECT 1 FROM public.reel_comments rc
    JOIN public.posts p ON p.id=rc.post_id
    WHERE position(p_name in COALESCE(rc.body,''))>0
      AND (storage.foldername(p_name))[1]=rc.user_id::text
      AND public.can_view_post(p.id)
  )
$fn$;

CREATE OR REPLACE FUNCTION public.can_view_song_file(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.yau_songs s
    WHERE s.audio_path=p_name
      AND (
        s.uploader_id=auth.uid()
        OR s.status='approved'
        OR (public.is_admin() AND s.status IN ('pending','rejected','removed'))
        OR EXISTS (
          SELECT 1 FROM public.posts p
          WHERE p.song_id=s.id AND public.can_view_post(p.id)
        )
      )
  )
$fn$;

-- Restore two genuinely used-but-missing community features from the supplied
-- dashboard: personal favourites and privacy-safe share counts.
CREATE TABLE IF NOT EXISTS public.fav_users (
  owner uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fav uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner,fav),
  CHECK(owner<>fav)
);
ALTER TABLE public.fav_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fav_users_select_own ON public.fav_users;
DROP POLICY IF EXISTS fav_users_insert_own ON public.fav_users;
DROP POLICY IF EXISTS fav_users_delete_own ON public.fav_users;
CREATE POLICY fav_users_select_own ON public.fav_users
  FOR SELECT TO authenticated USING (owner=auth.uid());
CREATE POLICY fav_users_insert_own ON public.fav_users
  FOR INSERT TO authenticated WITH CHECK (owner=auth.uid());
CREATE POLICY fav_users_delete_own ON public.fav_users
  FOR DELETE TO authenticated USING (owner=auth.uid());
REVOKE ALL ON public.fav_users FROM PUBLIC,anon;
GRANT SELECT,INSERT,DELETE ON public.fav_users TO authenticated;

CREATE TABLE IF NOT EXISTS public.post_shares (
  post_id bigint NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(post_id,user_id)
);
ALTER TABLE public.post_shares ENABLE ROW LEVEL SECURITY;
-- No direct SELECT/INSERT grants: user identities of sharers remain private.
REVOKE ALL ON public.post_shares FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.add_share(p_post bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF public.is_banned() THEN RAISE EXCEPTION 'ACCOUNT_RESTRICTED'; END IF;
  IF NOT public.can_view_post(p_post) THEN RAISE EXCEPTION 'POST_NOT_AVAILABLE'; END IF;
  INSERT INTO public.post_shares(post_id,user_id)
  VALUES(p_post,auth.uid())
  ON CONFLICT(post_id,user_id) DO NOTHING;
END
$fn$;

CREATE OR REPLACE FUNCTION public.get_share_stats(p_ids bigint[])
RETURNS TABLE(post_id bigint,n bigint,shared_by_me boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT s.post_id,count(*)::bigint,
         bool_or(s.user_id=auth.uid())
  FROM public.post_shares s
  WHERE auth.uid() IS NOT NULL
    AND s.post_id=ANY(p_ids)
    AND public.can_view_post(s.post_id)
  GROUP BY s.post_id
$fn$;

-- 3. Public profile projection. Sensitive/private preferences are never read
--    from user_settings directly by other members. Area/last_seen/education
--    fields respect the owner's settings.
CREATE OR REPLACE VIEW public.profiles_public
WITH (security_barrier=true)
AS
SELECT
  p.id,
  p.username,
  p.avatar_url,
  CASE WHEN public.can_view_profile(p.id) THEN p.bio ELSE NULL END AS bio,
  CASE WHEN public.can_view_profile(p.id) AND NOT COALESCE(s.hide_area,false)
       THEN p.area ELSE NULL END AS area,
  p.updated_at,
  CASE WHEN public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false) THEN p.edu_school_id END AS edu_school_id,
  CASE WHEN public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false) THEN p.edu_year END AS edu_year,
  CASE WHEN public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false) THEN p.edu_degree END AS edu_degree,
  CASE WHEN public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false) THEN p.edu_college_id END AS edu_college_id,
  CASE WHEN public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false) THEN p.edu_college_year END AS edu_college_year,
  (public.can_view_profile(p.id) AND COALESCE(p.edu_show_level,false)) AS edu_show_level,
  CASE WHEN public.can_view_profile(p.id) AND NOT COALESCE(s.hide_last_seen,false)
       THEN p.last_seen ELSE NULL END AS last_seen
FROM public.profiles p
LEFT JOIN public.user_settings s ON s.user_id=p.id
WHERE auth.uid() IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.blocks b
    WHERE (b.blocker_id=auth.uid() AND b.blocked_id=p.id)
       OR (b.blocker_id=p.id AND b.blocked_id=auth.uid())
  );

REVOKE ALL ON public.profiles_public FROM PUBLIC, anon;
GRANT SELECT ON public.profiles_public TO authenticated;

-- 4. Profiles base table: owner only. Other members use profiles_public.
DO $drop_profile_select$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname='public' AND tablename='profiles' AND cmd='SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.profiles',r.policyname);
  END LOOP;
END
$drop_profile_select$;
CREATE POLICY profiles_owner_select_only
ON public.profiles FOR SELECT TO authenticated
USING (id=auth.uid());

-- 5. user_settings: full row only to owner. Public-safe flags are exposed only
--    through get_profile_privacy() and profiles_public.
DO $drop_settings_select$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname='public' AND tablename='user_settings' AND cmd='SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.user_settings',r.policyname);
  END LOOP;
END
$drop_settings_select$;
CREATE POLICY user_settings_owner_select
ON public.user_settings FOR SELECT TO authenticated
USING (user_id=auth.uid());

-- 6. Posts: enforce private-account boundary even if an individual post is
--    marked public. Existing post visibility/review/moderation guards remain.
DROP POLICY IF EXISTS posts_private_account_guard ON public.posts;
CREATE POLICY posts_private_account_guard
ON public.posts AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  user_id=auth.uid()
  OR (
    public.can_view_profile(user_id)
    AND public.can_view_post(id)
  )
);

-- 7. Comments, likes and follows must not reveal interactions on posts that
--    the current member cannot see.
DROP POLICY IF EXISTS comments_read ON public.comments;
DROP POLICY IF EXISTS comments_read_visible_parent ON public.comments;
CREATE POLICY comments_read_visible_parent
ON public.comments FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.posts p WHERE p.id=comments.post_id
));

DROP POLICY IF EXISTS likes_visible_post_guard ON public.likes;
CREATE POLICY likes_visible_post_guard
ON public.likes AS RESTRICTIVE FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.posts p WHERE p.id=likes.post_id
));

DROP POLICY IF EXISTS comment_likes_visible_parent_guard ON public.comment_likes;
CREATE POLICY comment_likes_visible_parent_guard
ON public.comment_likes AS RESTRICTIVE FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.comments c WHERE c.id=comment_likes.comment_id
));

DROP POLICY IF EXISTS follows_profile_visibility_guard ON public.follows;
CREATE POLICY follows_profile_visibility_guard
ON public.follows AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  public.can_view_profile(follower_id)
  AND public.can_view_profile(following_id)
);

DROP POLICY IF EXISTS reel_comments_visible_post_guard ON public.reel_comments;
CREATE POLICY reel_comments_visible_post_guard
ON public.reel_comments AS RESTRICTIVE FOR SELECT TO authenticated
USING (public.can_view_post(post_id));

DROP POLICY IF EXISTS reel_likes_visible_post_guard ON public.reel_likes;
CREATE POLICY reel_likes_visible_post_guard
ON public.reel_likes AS RESTRICTIVE FOR SELECT TO authenticated
USING (public.can_view_post(post_id));

-- Inserts must target content the actor is actually allowed to view.
DROP POLICY IF EXISTS comments_insert_parent_visible_guard ON public.comments;
CREATE POLICY comments_insert_parent_visible_guard
ON public.comments AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
  user_id=auth.uid()
  AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id=comments.post_id)
  AND (
    parent_id IS NULL
    OR EXISTS (SELECT 1 FROM public.comments parent
               WHERE parent.id=comments.parent_id AND parent.post_id=comments.post_id)
  )
);

DROP POLICY IF EXISTS likes_insert_parent_visible_guard ON public.likes;
CREATE POLICY likes_insert_parent_visible_guard
ON public.likes AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
  user_id=auth.uid()
  AND NOT public.is_banned()
  AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id=likes.post_id)
);

DROP POLICY IF EXISTS comment_likes_insert_parent_visible_guard ON public.comment_likes;
CREATE POLICY comment_likes_insert_parent_visible_guard
ON public.comment_likes AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
  user_id=auth.uid()
  AND EXISTS (SELECT 1 FROM public.comments c WHERE c.id=comment_likes.comment_id)
);

DROP POLICY IF EXISTS messages_no_self_message_guard ON public.messages;
CREATE POLICY messages_no_self_message_guard
ON public.messages AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (sender_id=auth.uid() AND receiver_id<>auth.uid());

DROP POLICY IF EXISTS stories_media_owner_guard ON public.stories;
CREATE POLICY stories_media_owner_guard
ON public.stories AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK ((storage.foldername(media_path))[1]=user_id::text);

-- Banned/suspended accounts cannot create new stories, reactions, views,
-- comment likes or song uploads through direct PostgREST/Storage calls.
DROP POLICY IF EXISTS stories_insert_not_banned_guard ON public.stories;
CREATE POLICY stories_insert_not_banned_guard
ON public.stories AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_banned());

DROP POLICY IF EXISTS story_reactions_insert_not_banned_guard ON public.story_reactions;
CREATE POLICY story_reactions_insert_not_banned_guard
ON public.story_reactions AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_banned());

DROP POLICY IF EXISTS story_views_insert_not_banned_guard ON public.story_views;
CREATE POLICY story_views_insert_not_banned_guard
ON public.story_views AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_banned());

DROP POLICY IF EXISTS comment_likes_insert_not_banned_guard ON public.comment_likes;
CREATE POLICY comment_likes_insert_not_banned_guard
ON public.comment_likes AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_banned());

DROP POLICY IF EXISTS yau_songs_insert_not_banned_guard ON public.yau_songs;
CREATE POLICY yau_songs_insert_not_banned_guard
ON public.yau_songs AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.is_banned() AND uploader_id=auth.uid());

-- Stories and story media must also respect bilateral blocks.
DROP POLICY IF EXISTS stories_block_visibility_guard ON public.stories;
CREATE POLICY stories_block_visibility_guard
ON public.stories AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  user_id=auth.uid()
  OR NOT EXISTS (
    SELECT 1 FROM public.blocks b
    WHERE (b.blocker_id=auth.uid() AND b.blocked_id=stories.user_id)
       OR (b.blocker_id=stories.user_id AND b.blocked_id=auth.uid())
  )
);

DROP POLICY IF EXISTS story_reactions_no_block_guard ON public.story_reactions;
CREATE POLICY story_reactions_no_block_guard
ON public.story_reactions AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT EXISTS (
  SELECT 1 FROM public.stories s
  JOIN public.blocks b ON
    (b.blocker_id=auth.uid() AND b.blocked_id=s.user_id)
    OR (b.blocker_id=s.user_id AND b.blocked_id=auth.uid())
  WHERE s.id=story_reactions.story_id
));

DROP POLICY IF EXISTS story_views_no_block_guard ON public.story_views;
CREATE POLICY story_views_no_block_guard
ON public.story_views AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT EXISTS (
  SELECT 1 FROM public.stories s
  JOIN public.blocks b ON
    (b.blocker_id=auth.uid() AND b.blocked_id=s.user_id)
    OR (b.blocker_id=s.user_id AND b.blocked_id=auth.uid())
  WHERE s.id=story_views.story_id
));

-- 8. Prevent users from editing moderation-controlled fields in their own
--    comments/posts through direct PostgREST UPDATE calls.
CREATE OR REPLACE FUNCTION public.yau_protect_comment_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  NEW.id := OLD.id;
  NEW.user_id := OLD.user_id;
  NEW.post_id := OLD.post_id;
  NEW.parent_id := OLD.parent_id;
  NEW.created_at := OLD.created_at;
  IF COALESCE(current_setting('yau.system',true),'') <> '1'
     AND NOT COALESCE(public.is_admin(),false) THEN
    NEW.hidden := OLD.hidden;
    NEW.is_hidden := OLD.is_hidden;
    NEW.hidden_reason := OLD.hidden_reason;
  END IF;
  NEW.edited_at := now();
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS yau_protect_comment_fields_trg ON public.comments;
DROP TRIGGER IF EXISTS a_yau_protect_comment_fields_trg ON public.comments;
CREATE TRIGGER a_yau_protect_comment_fields_trg
BEFORE UPDATE ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.yau_protect_comment_fields();

CREATE OR REPLACE FUNCTION public.yau_protect_post_moderation_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  NEW.id := OLD.id;
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  IF COALESCE(current_setting('yau.system',true),'') <> '1'
     AND NOT COALESCE(public.is_admin(),false) THEN
    NEW.hidden := OLD.hidden;
    NEW.is_hidden := OLD.is_hidden;
    NEW.hidden_reason := OLD.hidden_reason;
  END IF;
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS yau_protect_post_moderation_fields_trg ON public.posts;
DROP TRIGGER IF EXISTS a_yau_protect_post_fields_trg ON public.posts;
CREATE TRIGGER a_yau_protect_post_fields_trg
BEFORE UPDATE ON public.posts
FOR EACH ROW EXECUTE FUNCTION public.yau_protect_post_moderation_fields();

-- Server-owned metadata: clients cannot backdate or forge moderation flags.
CREATE OR REPLACE FUNCTION public.yau_sanitize_post_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  NEW.hidden := false;
  NEW.is_hidden := false;
  NEW.hidden_reason := NULL;
  NEW.admin_checked := false;
  NEW.review_status := 'approved';
  IF NEW.visibility IS NULL THEN NEW.visibility := 'public'; END IF;
  IF NEW.visibility NOT IN ('public','followers','friends') THEN
    RAISE EXCEPTION 'INVALID_POST_VISIBILITY';
  END IF;
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS a_yau_sanitize_post_insert_trg ON public.posts;
CREATE TRIGGER a_yau_sanitize_post_insert_trg
BEFORE INSERT ON public.posts
FOR EACH ROW EXECUTE FUNCTION public.yau_sanitize_post_insert();

CREATE OR REPLACE FUNCTION public.yau_sanitize_comment_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  NEW.edited_at := NULL;
  NEW.hidden := false;
  NEW.is_hidden := false;
  NEW.hidden_reason := NULL;
  IF NOT EXISTS (SELECT 1 FROM public.posts p WHERE p.id=NEW.post_id) THEN
    RAISE EXCEPTION 'POST_NOT_VISIBLE';
  END IF;
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.comments c
    WHERE c.id=NEW.parent_id AND c.post_id=NEW.post_id
  ) THEN RAISE EXCEPTION 'INVALID_COMMENT_PARENT'; END IF;
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS a_yau_sanitize_comment_insert_trg ON public.comments;
CREATE TRIGGER a_yau_sanitize_comment_insert_trg
BEFORE INSERT ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.yau_sanitize_comment_insert();

CREATE OR REPLACE FUNCTION public.yau_sanitize_message_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  NEW.sender_id := auth.uid();
  NEW.created_at := now();
  NEW.read_at := NULL;
  NEW.hidden := false;
  NEW.is_hidden := false;
  NEW.hidden_reason := NULL;
  NEW.is_request := false;
  IF NEW.sender_id IS NULL OR NEW.receiver_id IS NULL OR NEW.sender_id=NEW.receiver_id THEN
    RAISE EXCEPTION 'INVALID_MESSAGE_PARTICIPANTS';
  END IF;
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS a_yau_sanitize_message_insert_trg ON public.messages;
CREATE TRIGGER a_yau_sanitize_message_insert_trg
BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.yau_sanitize_message_insert();

-- Notifications are server-issued only. This prevents fake/spam notifications
-- while preserving legitimate message/like/comment/screenshot events.
DROP POLICY IF EXISTS "notifications insert actor" ON public.notifications;
DROP POLICY IF EXISTS notifications_insert_safety_guard ON public.notifications;
REVOKE INSERT ON public.notifications FROM PUBLIC,anon,authenticated;
REVOKE INSERT (user_id,actor_id,kind,content,post_id) ON public.notifications FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id uuid,p_kind text,p_content text,p_post bigint DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE v_me uuid := auth.uid();
        v_content text;
        v_event_text text;
BEGIN
  IF v_me IS NULL OR p_user_id IS NULL OR p_user_id=v_me THEN RETURN; END IF;
  IF public.is_banned() THEN RAISE EXCEPTION 'ACCOUNT_RESTRICTED'; END IF;
  IF EXISTS (SELECT 1 FROM public.blocks b
             WHERE (b.blocker_id=v_me AND b.blocked_id=p_user_id)
                OR (b.blocker_id=p_user_id AND b.blocked_id=v_me)) THEN
    RAISE EXCEPTION 'NOTIFICATION_BLOCKED';
  END IF;

  IF p_kind='message' THEN
    SELECT m.body INTO v_event_text FROM public.messages m
    WHERE m.sender_id=v_me AND m.receiver_id=p_user_id
      AND m.created_at>COALESCE((SELECT max(n.created_at) FROM public.notifications n
                                 WHERE n.user_id=p_user_id AND n.actor_id=v_me AND n.kind='message'),'-infinity'::timestamptz)
      AND NOT COALESCE(m.hidden,false) AND NOT COALESCE(m.is_hidden,false)
    ORDER BY m.created_at DESC LIMIT 1;
    IF v_event_text IS NULL THEN RAISE EXCEPTION 'MESSAGE_EVENT_NOT_FOUND'; END IF;
    v_content := CASE WHEN v_event_text='[[yau:shot]]'
                      THEN 'chat-ல் PrintScreen அழுத்தினார்'
                      ELSE 'sent you a message' END;
  ELSIF p_kind='like' THEN
    IF p_post IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.likes l JOIN public.posts p ON p.id=l.post_id
      WHERE l.post_id=p_post AND l.user_id=v_me AND p.user_id=p_user_id
        AND public.can_view_post(p.id)
    ) THEN RAISE EXCEPTION 'LIKE_EVENT_NOT_FOUND'; END IF;
    IF EXISTS (SELECT 1 FROM public.notifications n
               WHERE n.user_id=p_user_id AND n.actor_id=v_me AND n.kind='like'
                 AND n.post_id=p_post) THEN RETURN; END IF;
    v_content := 'liked your post';
  ELSIF p_kind='comment' THEN
    PERFORM 1 FROM public.comments c JOIN public.posts p ON p.id=c.post_id
    WHERE c.post_id=p_post AND c.user_id=v_me
      AND (p.user_id=p_user_id OR EXISTS (
        SELECT 1 FROM public.comments prior
        WHERE prior.post_id=p_post AND prior.user_id=p_user_id
      ))
      AND c.created_at>COALESCE((SELECT max(n.created_at) FROM public.notifications n
                                 WHERE n.user_id=p_user_id AND n.actor_id=v_me
                                   AND n.kind='comment' AND n.post_id=p_post),'-infinity'::timestamptz)
      AND NOT COALESCE(c.hidden,false) AND NOT COALESCE(c.is_hidden,false)
      AND public.can_view_post(p.id)
    ORDER BY c.created_at DESC LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'COMMENT_EVENT_NOT_FOUND'; END IF;
    v_content := 'new activity on a post you own or commented on';
  ELSE
    RAISE EXCEPTION 'INVALID_NOTIFICATION_KIND';
  END IF;

  INSERT INTO public.notifications(user_id,actor_id,kind,content,post_id)
  VALUES(p_user_id,v_me,p_kind,left(COALESCE(v_content,''),160),p_post);
END
$fn$;

-- 10. Storage access. The profile/post buckets are private already; remove
--     permissive member-wide reads and enforce owner/profile/post visibility.
DROP POLICY IF EXISTS "av read members" ON storage.objects;
DROP POLICY IF EXISTS "pp read" ON storage.objects;
DROP POLICY IF EXISTS yau_profile_media_read_visible ON storage.objects;
DROP POLICY IF EXISTS yau_post_media_read_visible ON storage.objects;
CREATE POLICY yau_profile_media_read_visible
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='profile-photos'
  AND public.can_view_media((storage.foldername(name))[1])
);
CREATE POLICY yau_post_media_read_visible
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='post-photos'
  AND public.can_view_post_storage_object(name)
);

-- A public Storage bucket bypasses object RLS. Make the songs bucket private;
-- companion JS changes obtain short-lived signed URLs from audio_path.
UPDATE storage.buckets SET public=false WHERE id='songs';
DROP POLICY IF EXISTS yau_songs_file_read_authorized ON storage.objects;
CREATE POLICY yau_songs_file_read_authorized
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='songs' AND public.can_view_song_file(name));

-- Prevent metadata reads of private/personal songs attached only to posts that
-- the current member cannot see. Approved catalogue entries remain visible.
DROP POLICY IF EXISTS yau_songs_visibility_guard ON public.yau_songs;
CREATE POLICY yau_songs_visibility_guard
ON public.yau_songs AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  status='approved'
  OR uploader_id=auth.uid()
  OR (public.is_admin() AND status IN ('pending','rejected','removed'))
  OR EXISTS (
    SELECT 1 FROM public.posts p
    WHERE p.song_id=yau_songs.id AND public.can_view_post(p.id)
  )
);

DROP POLICY IF EXISTS yau_stories_storage_block_guard ON storage.objects;
CREATE POLICY yau_stories_storage_block_guard
ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  bucket_id<>'stories'
  OR NOT EXISTS (
    SELECT 1 FROM public.stories s
    JOIN public.blocks b ON
      (b.blocker_id=auth.uid() AND b.blocked_id=s.user_id)
      OR (b.blocker_id=s.user_id AND b.blocked_id=auth.uid())
    WHERE s.media_path=objects.name
  )
);

DROP POLICY IF EXISTS yau_songs_storage_insert_not_banned_guard ON storage.objects;
CREATE POLICY yau_songs_storage_insert_not_banned_guard
ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id<>'songs' OR NOT public.is_banned());

DROP POLICY IF EXISTS yau_stories_storage_insert_not_banned_guard ON storage.objects;
CREATE POLICY yau_stories_storage_insert_not_banned_guard
ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id<>'stories' OR NOT public.is_banned());

-- 11. Restrict chat identity lookup to visible profiles and mutually unblocked
--     members. This function returns only the small identity projection.
CREATE OR REPLACE FUNCTION public.get_chat_identities(p_ids uuid[])
RETURNS TABLE(user_id uuid,name text,avatar_url text,area text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT p.id,
         CASE WHEN COALESCE(s.chat_show_name,true) AND NOT COALESCE(pp.hide_name,false)
              THEN p.username END,
         CASE WHEN COALESCE(s.chat_show_pic,true) AND NOT COALESCE(pp.hide_pic,false)
              THEN p.avatar_url END,
         CASE WHEN COALESCE(s.hide_area,false) THEN NULL ELSE p.area END
  FROM public.profiles p
  LEFT JOIN public.user_settings s ON s.user_id=p.id
  LEFT JOIN public.chat_peer_prefs pp ON pp.user_id=p.id AND pp.peer_id=auth.uid()
  WHERE auth.uid() IS NOT NULL
    AND p.id=ANY(p_ids)
    AND public.can_view_profile(p.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.blocks b
      WHERE (b.blocker_id=p.id AND b.blocked_id=auth.uid())
         OR (b.blocker_id=auth.uid() AND b.blocked_id=p.id)
    );
$fn$;

-- 12. Download tracking must not disclose or register inaccessible/private
--     posts. It also requires authentication and a non-banned account.
CREATE OR REPLACE FUNCTION public.register_download(p_post bigint)
RETURNS TABLE(code text,dcode text,upload_date date)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_me uuid := auth.uid();
  p public.posts%ROWTYPE;
  f public.media_files%ROWTYPE;
  e public.media_entries%ROWTYPE;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF COALESCE(public.is_banned(),false) THEN RAISE EXCEPTION 'ACCOUNT_RESTRICTED'; END IF;
  SELECT * INTO p FROM public.posts WHERE id=p_post;
  IF NOT FOUND OR COALESCE(p.image_url,'')='' THEN RAISE EXCEPTION 'MEDIA_NOT_FOUND'; END IF;
  IF NOT public.can_view_post(p_post) THEN RAISE EXCEPTION 'MEDIA_NOT_AUTHORIZED'; END IF;

  SELECT * INTO f FROM public.media_files WHERE post_id=p_post FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.media_files(code,post_id,owner_id)
    VALUES ('YAU-'||lpad(nextval('public.yau_file_seq')::text,5,'0'),p_post,p.user_id)
    RETURNING * INTO f;
    INSERT INTO public.media_entries(file_id,entry_no,user_id,kind,dcode)
    VALUES (f.id,1,f.owner_id,'original',f.code);
  END IF;

  SELECT * INTO e FROM public.media_entries
  WHERE file_id=f.id AND user_id=v_me AND kind='download';
  IF NOT FOUND THEN
    UPDATE public.media_files SET dl_seq=COALESCE(dl_seq,0)+1
    WHERE id=f.id RETURNING * INTO f;
    INSERT INTO public.media_entries(file_id,entry_no,user_id,kind,dcode)
    VALUES (f.id,public._next_entry(f.id),v_me,'download',f.code||'-D'||f.dl_seq)
    RETURNING * INTO e;
  END IF;
  RETURN QUERY SELECT f.code,e.dcode,f.created_at::date;
END
$fn$;

CREATE OR REPLACE FUNCTION public.download_counts(p_ids text[])
RETURNS TABLE(post_id bigint,n bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
  SELECT f.post_id,count(*)
  FROM public.media_files f
  JOIN public.media_entries e ON e.file_id=f.id AND e.kind='download'
  WHERE auth.uid() IS NOT NULL
    AND f.post_id::text=ANY(p_ids)
    AND public.can_view_post(f.post_id)
  GROUP BY f.post_id
$fn$;

-- 13. Private-message moderation remains automated, but message text is not
--     copied into admin_alerts or moderation event snippets. Human review is
--     limited to content submitted through a report/review workflow.
CREATE OR REPLACE FUNCTION public.msg_abuse_watch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  j jsonb := to_jsonb(NEW);
  b text := j->>'body';
  s uuid := (j->>'sender_id')::uuid;
  r uuid := (j->>'receiver_id')::uuid;
  reg text;
BEGIN
  BEGIN
    IF b IS NOT NULL AND public.is_abusive(b) THEN
      INSERT INTO public.admin_alerts(sender,receiver,snippet)
      VALUES (s,r,'[Private message flagged by automated safety filter; message text not stored]');
      SELECT 'YAU-'||lpad(y.reg_no::text,5,'0') INTO reg
      FROM public.yau_reg y WHERE y.user_id=s;
      INSERT INTO public.notifications(user_id,actor_id,kind,content)
      SELECT a.user_id,NULL,'admin_alert',
             'Automated safety alert for a private message ('||COALESCE(reg,'?')||'). No message text is included.'
      FROM public.admins a;
    END IF;
  EXCEPTION WHEN others THEN
    NULL;
  END;
  RETURN NEW;
END
$fn$;

CREATE OR REPLACE FUNCTION public.trg_moderate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  j jsonb := to_jsonb(NEW);
  uid uuid := COALESCE(j->>'user_id',j->>'sender_id')::uuid;
  kind text := CASE TG_TABLE_NAME WHEN 'comments' THEN 'comment' WHEN 'messages' THEN 'message' ELSE 'post' END;
  txt text := COALESCE(j->>'body','');
  lvl text;
  strikes int;
  until_ts timestamptz;
  safe_snippet text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.user_bans
    WHERE user_id=uid AND (suspended_until IS NULL OR suspended_until>now())
  ) THEN RAISE EXCEPTION 'SUSPENDED' USING errcode='P0001'; END IF;

  lvl := public.mod_classify(txt);
  IF lvl='allow' THEN RETURN NEW; END IF;

  safe_snippet := CASE WHEN kind='message'
    THEN '[Private message withheld; automated rule flag only]'
    ELSE left(txt,300) END;

  INSERT INTO public.yau_mod_events(user_id,kind,content_id,snippet,level)
  VALUES (uid,kind,j->>'id',safe_snippet,lvl);

  IF lvl='severe' THEN
    NEW := jsonb_populate_record(NEW,jsonb_build_object('hidden',true,'hidden_reason','moderation'));
  ELSE
    IF (SELECT count(*) FROM public.yau_mod_events
        WHERE user_id=uid AND level='light' AND status='active'
          AND created_at>now()-interval '24 hours')>=5
       AND NOT EXISTS (
        SELECT 1 FROM public.yau_mod_events
        WHERE user_id=uid AND level='repeat' AND created_at>now()-interval '24 hours'
       ) THEN
      INSERT INTO public.yau_mod_events(user_id,kind,content_id,snippet,level)
      VALUES (uid,kind,j->>'id',
        CASE WHEN kind='message' THEN '[Private message withheld; repeated rule flags]'
             ELSE 'repeated warnings' END,'repeat');
    END IF;
  END IF;

  SELECT count(*) INTO strikes FROM public.yau_mod_events
  WHERE user_id=uid AND level IN ('severe','repeat')
    AND status IN ('active','appealed','upheld')
    AND created_at>now()-interval '30 days';

  IF strikes>=3 THEN
    until_ts := now()+CASE WHEN strikes=3 THEN interval '1 day'
                           WHEN strikes=4 THEN interval '3 days'
                           ELSE interval '7 days' END;
    BEGIN
      DELETE FROM public.user_bans WHERE user_id=uid;
      INSERT INTO public.user_bans(user_id,suspended_until,reason)
      VALUES (uid,until_ts,'moderation: '||strikes||' strikes in 30 days');
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'could not write user_bans: %',SQLERRM;
    END;
  END IF;
  RETURN NEW;
END
$fn$;

-- 14. Signup server-side validation. The supplied signup form submits these
--    exact metadata keys. Existing accounts are not modified.
CREATE OR REPLACE FUNCTION public.yau_validate_signup_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_dob date;
  v_terms timestamptz;
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.raw_user_meta_data ? 'full_name'
       OR NEW.raw_user_meta_data ? 'mobile'
       OR NEW.raw_user_meta_data ? 'date_of_birth' THEN
      BEGIN
        v_dob := (NEW.raw_user_meta_data->>'date_of_birth')::date;
        v_terms := (NEW.raw_user_meta_data->>'terms_accepted_at')::timestamptz;
      EXCEPTION WHEN others THEN
        RAISE EXCEPTION 'YAU_SIGNUP_DETAILS_INVALID';
      END;
      IF v_dob < DATE '1980-01-01' OR v_dob > DATE '1999-12-31' THEN
        RAISE EXCEPTION 'YAU_AGE_POLICY: only DOB 1980-01-01 through 1999-12-31';
      END IF;
      IF v_terms IS NULL OR v_terms > now()+interval '5 minutes' THEN
        RAISE EXCEPTION 'YAU_TERMS_REQUIRED';
      END IF;
    END IF;
  ELSIF TG_OP='UPDATE' THEN
    -- Keep original DOB and terms-acceptance timestamp immutable in metadata.
    IF OLD.raw_user_meta_data ? 'date_of_birth' THEN
      NEW.raw_user_meta_data := jsonb_set(
        COALESCE(NEW.raw_user_meta_data,'{}'::jsonb),
        '{date_of_birth}',OLD.raw_user_meta_data->'date_of_birth',true);
    END IF;
    IF OLD.raw_user_meta_data ? 'terms_accepted_at' THEN
      NEW.raw_user_meta_data := jsonb_set(
        COALESCE(NEW.raw_user_meta_data,'{}'::jsonb),
        '{terms_accepted_at}',OLD.raw_user_meta_data->'terms_accepted_at',true);
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS yau_validate_signup_metadata_trg ON auth.users;
CREATE TRIGGER yau_validate_signup_metadata_trg
BEFORE INSERT OR UPDATE OF raw_user_meta_data ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.yau_validate_signup_metadata();

-- Account deletion: queue every user-owned Storage object for the existing
-- purge_storage worker, remove active personal content, and retain only the
-- limited moderation/report audit trail described by the Privacy Policy.
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'NOT_LOGGED_IN'; END IF;

  INSERT INTO public.account_deletions(user_id,deleted_at)
  VALUES(v_user,now());

  -- Queue files by owner-folder before removing their metadata rows.
  INSERT INTO public.storage_trash(bucket,path)
  SELECT o.bucket_id,o.name
  FROM storage.objects o
  WHERE o.bucket_id IN ('profile-photos','post-photos','stories','songs')
    AND (storage.foldername(o.name))[1]=v_user::text;

  -- Remove activity and direct identifiers.
  DELETE FROM public.likes WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.comment_likes WHERE user_id=v_user;
  DELETE FROM public.comment_hides WHERE user_id=v_user;
  DELETE FROM public.comments WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.saves WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.reel_likes WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.reel_comments WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.reel_seen WHERE user_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.story_views WHERE viewer_id=v_user;
  DELETE FROM public.story_reactions WHERE viewer_id=v_user;
  DELETE FROM public.messages WHERE sender_id=v_user OR receiver_id=v_user;
  DELETE FROM public.message_decisions WHERE sender_id=v_user OR receiver_id=v_user;
  DELETE FROM public.chat_clears WHERE user_id=v_user OR other_id=v_user;
  DELETE FROM public.chat_peer_prefs WHERE user_id=v_user OR peer_id=v_user;
  DELETE FROM public.notifications WHERE user_id=v_user OR actor_id=v_user;
  DELETE FROM public.follow_requests WHERE requester_id=v_user OR target_id=v_user;
  DELETE FROM public.follows WHERE follower_id=v_user OR following_id=v_user;
  DELETE FROM public.blocks WHERE blocker_id=v_user OR blocked_id=v_user;
  DELETE FROM public.fav_users WHERE owner=v_user OR fav=v_user;
  DELETE FROM public.post_shares WHERE user_id=v_user;

  -- Queue and remove user-created media/content. The post/story/song rows are
  -- removed after their Storage objects have been queued above.
  DELETE FROM public.stories WHERE user_id=v_user;
  DELETE FROM public.yau_songs WHERE uploader_id=v_user;
  DELETE FROM public.media_entries
   WHERE user_id=v_user OR file_id IN (
     SELECT id FROM public.media_files
     WHERE owner_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user)
   );
  DELETE FROM public.media_files
   WHERE owner_id=v_user OR post_id IN (SELECT id FROM public.posts WHERE user_id=v_user);
  DELETE FROM public.yau_uploads WHERE user_id=v_user;
  DELETE FROM public.yau_downloads WHERE downloader_id=v_user OR owner_id=v_user;
  DELETE FROM public.posts WHERE user_id=v_user;

  -- Remove private profile/security/preferences and usage data.
  DELETE FROM public.profile_originals WHERE user_id=v_user;
  DELETE FROM public.device_locks WHERE user_id=v_user;
  DELETE FROM public.yau_reg WHERE user_id=v_user;
  DELETE FROM public.daily_attendance WHERE user_id=v_user;
  DELETE FROM public.daily_usage WHERE user_id=v_user;
  DELETE FROM public.daily_month_seen WHERE user_id=v_user;
  DELETE FROM public.gender_log WHERE user_id=v_user OR changed_by=v_user;

  -- Keep the limited safety audit record, but remove direct account linkage
  -- from transient alert/action rows where the schema permits it.
  UPDATE public.admin_alerts SET sender=NULL,receiver=NULL
  WHERE sender=v_user OR receiver=v_user;
  UPDATE public.admin_actions SET target_user=NULL WHERE target_user=v_user;

  -- Auth cascades remove profiles, auth metadata (email/mobile/DOB), gender,
  -- settings, bans, follow/block edges and other FK-owned account rows.
  DELETE FROM auth.users WHERE id=v_user;
END
$fn$;

-- Six-month retention cleanup for the safety/report audit categories named in
-- privacy.html. A pg_cron job is installed below when pg_cron is available.
CREATE OR REPLACE FUNCTION public.purge_old_privacy_audit()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  DELETE FROM public.yau_mod_appeals WHERE created_at < now()-interval '6 months';
  DELETE FROM public.appeals WHERE created_at < now()-interval '6 months';
  DELETE FROM public.yau_mod_events WHERE created_at < now()-interval '6 months';
  DELETE FROM public.moderation_events WHERE created_at < now()-interval '6 months';
  DELETE FROM public.reports WHERE created_at < now()-interval '6 months';
  DELETE FROM public.song_reports WHERE created_at < now()-interval '6 months';
  DELETE FROM public.admin_actions WHERE created_at < now()-interval '6 months';
  DELETE FROM public.admin_alerts WHERE created_at < now()-interval '6 months';
  DELETE FROM public.account_deletions WHERE deleted_at < now()-interval '6 months';
END
$fn$;

DO $schedule_audit_purge$
DECLARE r record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    FOR r IN SELECT jobid FROM cron.job
             WHERE command='SELECT public.purge_old_privacy_audit();'
    LOOP
      PERFORM cron.unschedule(r.jobid);
    END LOOP;
    PERFORM cron.schedule('17 3 * * *','SELECT public.purge_old_privacy_audit();');
  ELSE
    RAISE NOTICE 'pg_cron is not enabled; schedule public.purge_old_privacy_audit() daily to honor six-month retention.';
  END IF;
EXCEPTION WHEN undefined_table OR undefined_function THEN
  RAISE NOTICE 'pg_cron scheduler is unavailable; configure the six-month audit cleanup manually.';
END
$schedule_audit_purge$;

-- 15. Lock down every SECURITY DEFINER RPC from PUBLIC/anon by default.
--     Explicit authenticated grants below preserve the supplied frontend's
--     legitimate RPC calls. Trigger functions continue to run as triggers.
DO $revoke_definers$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon',r.sig);
  END LOOP;
END
$revoke_definers$;

-- User-facing RPCs / policy helpers.
GRANT EXECUTE ON FUNCTION public.can_view_profile(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_post(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_media(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_post_storage_object(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_song_file(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.song_is_posted(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_privacy(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_share(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_share_stats(bigint[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_notification(uuid,text,text,bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_chat_identities(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_reg_nos(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_banned() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_gender() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_device_lock(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_device_lock(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_device_lock(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.touch_last_seen() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_chat_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.follow_toggle(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.follow_respond(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chat_clear(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.download_counts(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_download(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.download_register(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_upload(bigint,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_upload(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_mod_notices() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_usage() TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_gender_correction(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_my_gender(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_my_education_v2(text,integer,text,text,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_msg_requests(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_message_request(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_appeal(bigint,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_appeal(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_screen_seconds(date,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_attendance(date,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_month_seen(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.daily_state(date) TO authenticated;

-- Admin RPCs are executable only by authenticated users; each function's own
-- is_admin() guard remains the authorization boundary.
GRANT EXECUTE ON FUNCTION public.admin_act(text,text,uuid,text,integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_broadcast(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_daily_stats(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_gender_corrections() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_alerts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_handle_alert(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_log() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_media_trace(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_pending_posts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reject_song(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reports(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_appeal(bigint,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_gender_correction(uuid,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_post(text,boolean,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_song(bigint,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_trace(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_users(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_appeal(uuid,boolean) TO authenticated;

-- No anonymous execute on the custom security-definer surface.
-- Existing anon SELECT of approved song metadata remains governed by its RLS policy.

-- Fix two legacy appeal-review SECURITY DEFINER RPCs that lacked an admin
-- authorization check in the supplied database definitions.
CREATE OR REPLACE FUNCTION public.admin_review_appeal(p_appeal bigint,p_approve boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  a public.yau_mod_appeals%ROWTYPE;
  e public.yau_mod_events%ROWTYPE;
  strikes integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'NOT_ADMIN'; END IF;
  SELECT * INTO a FROM public.yau_mod_appeals
  WHERE id=p_appeal AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RETURN 'appeal not found / already reviewed'; END IF;
  SELECT * INTO e FROM public.yau_mod_events WHERE id=a.event_id;

  IF p_approve THEN
    UPDATE public.yau_mod_events SET status='overturned' WHERE id=e.id;
    UPDATE public.yau_mod_appeals SET status='approved',reviewed_at=now() WHERE id=a.id;
    IF e.kind='post' THEN
      PERFORM set_config('yau.system','1',true);
      UPDATE public.posts SET hidden=false,hidden_reason=NULL WHERE id::text=e.content_id;
      PERFORM set_config('yau.system','',true);
    ELSIF e.kind='comment' THEN
      UPDATE public.comments SET hidden=false,hidden_reason=NULL WHERE id::text=e.content_id;
    ELSIF e.kind='message' THEN
      UPDATE public.messages SET hidden=false,hidden_reason=NULL WHERE id::text=e.content_id;
    END IF;
    SELECT count(*) INTO strikes FROM public.yau_mod_events
    WHERE user_id=e.user_id AND level IN ('severe','repeat')
      AND status IN ('active','appealed','upheld')
      AND created_at>now()-interval '30 days';
    IF strikes<3 THEN
      DELETE FROM public.user_bans WHERE user_id=e.user_id AND reason LIKE 'moderation:%';
    END IF;
    RETURN 'approved: content restored, strikes now '||strikes;
  ELSE
    UPDATE public.yau_mod_events SET status='upheld' WHERE id=e.id;
    UPDATE public.yau_mod_appeals SET status='rejected',reviewed_at=now() WHERE id=a.id;
    RETURN 'rejected: strike stays';
  END IF;
END
$fn$;

CREATE OR REPLACE FUNCTION public.resolve_appeal(p_appeal uuid,p_approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
DECLARE
  a public.appeals%ROWTYPE;
  e public.moderation_events%ROWTYPE;
  v_n integer;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'NOT_ADMIN'; END IF;
  SELECT * INTO a FROM public.appeals WHERE id=p_appeal AND status='pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No pending appeal with that id'; END IF;
  SELECT * INTO e FROM public.moderation_events WHERE id=a.event_id;

  UPDATE public.appeals
  SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      reviewed_at=now()
  WHERE id=p_appeal;

  IF p_approve THEN
    UPDATE public.moderation_events SET status='overturned' WHERE id=e.id;
    IF e.content_type IN ('posts','comments','messages') AND e.content_id IS NOT NULL THEN
      IF e.content_type='posts' THEN
        PERFORM set_config('yau.system','1',true);
        UPDATE public.posts SET is_hidden=false,hidden=false,hidden_reason=NULL
        WHERE id::text=e.content_id;
        PERFORM set_config('yau.system','',true);
      ELSIF e.content_type='comments' THEN
        UPDATE public.comments SET is_hidden=false,hidden=false,hidden_reason=NULL
        WHERE id::text=e.content_id;
      ELSE
        UPDATE public.messages SET is_hidden=false,hidden=false,hidden_reason=NULL
        WHERE id::text=e.content_id;
      END IF;
    END IF;
    SELECT count(*) INTO v_n FROM public.moderation_events
    WHERE user_id=e.user_id AND level='severe' AND status='active'
      AND created_at>now()-make_interval(days=>public.cfg('strike_window_days',30));
    IF v_n<public.cfg('suspend1_at',3) THEN
      DELETE FROM public.user_bans WHERE user_id=e.user_id AND reason LIKE 'AUTO-MOD%';
    END IF;
    INSERT INTO public.notifications(user_id,actor_id,kind,content)
    VALUES(e.user_id,e.user_id,'warning','Your appeal was approved. The content has been restored.');
  ELSE
    INSERT INTO public.notifications(user_id,actor_id,kind,content)
    VALUES(e.user_id,e.user_id,'warning','Your appeal was reviewed; the moderation decision remains.');
  END IF;
END
$fn$;

-- Admin search exposes only the minimum profile data and respects hide_area.
CREATE OR REPLACE FUNCTION public.admin_users(p_q text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $fn$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(to_jsonb(x)) FROM (
      SELECT p.id::text AS id,
             p.username,
             CASE WHEN COALESCE(s.hide_area,false) THEN NULL ELSE p.area END AS area,
             EXISTS(SELECT 1 FROM public.user_bans b WHERE b.user_id=p.id) AS banned
      FROM public.profiles p
      LEFT JOIN public.user_settings s ON s.user_id=p.id
      WHERE p.username ILIKE '%'||replace(replace(COALESCE(p_q,''),'%',''),'_','')||'%'
      LIMIT 20
    ) x
  ),'[]'::jsonb);
END
$fn$;

-- 16. Final in-transaction assertions: fail/rollback if critical policies or
--     private bucket state are not present after the migration.
DO $verify$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                   AND policyname='profiles_owner_select_only') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: profiles owner policy missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='user_settings'
                   AND policyname='user_settings_owner_select') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: user_settings owner policy missing';
  END IF;
  IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='songs' AND public=true) THEN
    RAISE EXCEPTION 'VERIFY_FAILED: songs bucket is still public';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='storage' AND tablename='objects'
                   AND policyname='yau_songs_file_read_authorized') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: songs object read policy missing';
  END IF;
  IF has_table_privilege('authenticated','public.notifications','INSERT') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: direct notification INSERT still granted';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies
             WHERE schemaname='public' AND tablename='profiles' AND cmd='SELECT'
               AND COALESCE(qual,'')='true') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: broad profiles SELECT policy remains';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies
             WHERE schemaname='public' AND tablename='user_settings' AND cmd='SELECT'
               AND COALESCE(qual,'')='true') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: broad user_settings SELECT policy remains';
  END IF;
  IF has_function_privilege('anon','public.admin_users(text)'::regprocedure,'EXECUTE') THEN
    RAISE EXCEPTION 'VERIFY_FAILED: anon can execute admin_users';
  END IF;
END
$verify$;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- ============================================================================
-- POST-RUN CHECK (read-only): expected to show the new policy/view/function.
-- Run separately after the migration if you want a compact verification.
-- SELECT * FROM pg_policies WHERE schemaname IN ('public','storage')
--   AND (tablename IN ('profiles','user_settings','posts','comments','likes',
--                      'comment_likes','follows','reel_comments','reel_likes')
--        OR (schemaname='storage' AND tablename='objects'))
-- ORDER BY schemaname,tablename,policyname;
-- SELECT id,public FROM storage.buckets WHERE id='songs';
-- ============================================================================
