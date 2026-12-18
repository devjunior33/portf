-- 1. Création de la table des avis anonymes
CREATE TABLE IF NOT EXISTS public.anonymous_feedback (
    id BIGSERIAL PRIMARY KEY,
    category TEXT NOT NULL CHECK (
        category IN (
            'Impression générale',
            'Mes qualités',
            'Point à améliorer',
            'Autre remarque'
        )
    ),
    message TEXT NOT NULL CHECK (char_length(message) BETWEEN 20 AND 2000),
    status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('nouveau', 'lu', 'archive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index pour accélérer le tri dans le tableau de bord admin
CREATE INDEX IF NOT EXISTS idx_feedback_status_date
    ON public.anonymous_feedback (status, created_at DESC);

-- 2. Activation de la sécurité RLS (Row Level Security)
ALTER TABLE public.anonymous_feedback ENABLE ROW LEVEL SECURITY;

-- 3. Politique : N'IMPORTE QUI (visiteur anonyme) peut ENVOYER un avis
DROP POLICY IF EXISTS "Autoriser insertion anonyme" ON public.anonymous_feedback;
CREATE POLICY "Autoriser insertion anonyme"
    ON public.anonymous_feedback
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (status = 'nouveau');

-- 4. Politique : SEUL l'administrateur connecté peut LIRE les avis
DROP POLICY IF EXISTS "Autoriser lecture admin uniquement" ON public.anonymous_feedback;
CREATE POLICY "Autoriser lecture admin uniquement"
    ON public.anonymous_feedback
    FOR SELECT
    TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 5. Politique : SEUL l'administrateur connecté peut MODIFIER le statut
DROP POLICY IF EXISTS "Autoriser mise a jour admin uniquement" ON public.anonymous_feedback;
CREATE POLICY "Autoriser mise a jour admin uniquement"
    ON public.anonymous_feedback
    FOR UPDATE
    TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
    WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 6. Politique : SEUL l'administrateur connecté peut SUPPRIMER un avis
DROP POLICY IF EXISTS "Autoriser suppression admin uniquement" ON public.anonymous_feedback;
CREATE POLICY "Autoriser suppression admin uniquement"
    ON public.anonymous_feedback
    FOR DELETE
    TO authenticated
    USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');