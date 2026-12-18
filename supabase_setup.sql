BEGIN;
CREATE TABLE IF NOT EXISTS public.anonymous_feedback (
    id BIGSERIAL PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('Impression générale','Mes qualités','Point à améliorer','Autre remarque')),
    message TEXT NOT NULL CHECK (char_length(message) BETWEEN 20 AND 2000),
    status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau','lu','archive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feedback_status_date ON public.anonymous_feedback(status, created_at DESC);
ALTER TABLE public.anonymous_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.anonymous_feedback FROM PUBLIC, anon, authenticated;
GRANT INSERT (category, message, status) ON public.anonymous_feedback TO anon, authenticated;
GRANT SELECT, DELETE ON public.anonymous_feedback TO authenticated;
GRANT UPDATE (status) ON public.anonymous_feedback TO authenticated;
GRANT USAGE ON SEQUENCE public.anonymous_feedback_id_seq TO anon, authenticated;

DROP POLICY IF EXISTS "Autoriser insertion anonyme" ON public.anonymous_feedback;
DROP POLICY IF EXISTS "Autoriser lecture admin uniquement" ON public.anonymous_feedback;
DROP POLICY IF EXISTS "Autoriser mise a jour admin uniquement" ON public.anonymous_feedback;
DROP POLICY IF EXISTS "Autoriser suppression admin uniquement" ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_insert ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_insert_guard ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_read ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_update ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_delete ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_read_guard ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_update_guard ON public.anonymous_feedback;
DROP POLICY IF EXISTS feedback_delete_guard ON public.anonymous_feedback;

CREATE POLICY feedback_insert ON public.anonymous_feedback FOR INSERT TO anon, authenticated
    WITH CHECK (status = 'nouveau');
CREATE POLICY feedback_insert_guard ON public.anonymous_feedback AS RESTRICTIVE FOR INSERT TO anon, authenticated
    WITH CHECK (status = 'nouveau');
CREATE POLICY feedback_read ON public.anonymous_feedback FOR SELECT TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
CREATE POLICY feedback_update ON public.anonymous_feedback FOR UPDATE TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2')
    WITH CHECK ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
CREATE POLICY feedback_delete ON public.anonymous_feedback FOR DELETE TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
-- Restrictive guards also apply if another permissive policy exists.
CREATE POLICY feedback_read_guard ON public.anonymous_feedback AS RESTRICTIVE FOR SELECT TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
CREATE POLICY feedback_update_guard ON public.anonymous_feedback AS RESTRICTIVE FOR UPDATE TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2')
    WITH CHECK ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
CREATE POLICY feedback_delete_guard ON public.anonymous_feedback AS RESTRICTIVE FOR DELETE TO authenticated
    USING ((SELECT auth.jwt()->'app_metadata'->>'role') = 'admin' AND (SELECT auth.jwt()->>'aal') = 'aal2');
COMMIT;
