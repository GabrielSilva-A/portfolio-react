BEGIN;
CREATE TABLE public.experiencias_tecnologicas (
    proyecto_id uuid NOT NULL,
    tecnologia_id uuid NOT NULL,
    necesidad text CHECK (char_length(necesidad) <= 20000),
    aprendizaje text CHECK (char_length(aprendizaje) <= 20000),
    aplicacion text CHECK (char_length(aplicacion) <= 20000),
    resultado text CHECK (char_length(resultado) <= 20000),
    visible boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (proyecto_id, tecnologia_id),
    FOREIGN KEY (proyecto_id, tecnologia_id)
        REFERENCES public.proyecto_tecnologia (proyecto_id, tecnologia_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT experiencia_publicable CHECK (
        NOT visible OR (
            necesidad IS NOT NULL AND necesidad ~ '[^[:space:]]'
            AND aprendizaje IS NOT NULL AND aprendizaje ~ '[^[:space:]]'
            AND aplicacion IS NOT NULL AND aplicacion ~ '[^[:space:]]'
        )
    )
);
CREATE TRIGGER actualizar_fecha BEFORE UPDATE ON public.experiencias_tecnologicas
    FOR EACH ROW EXECUTE FUNCTION public.portfolio_actualizar_fecha();
ALTER TABLE public.experiencias_tecnologicas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.experiencias_tecnologicas FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
GRANT SELECT ON public.experiencias_tecnologicas TO portfolio_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.experiencias_tecnologicas TO portfolio_admin;
CREATE POLICY experiencias_tecnologicas_lectura_publica ON public.experiencias_tecnologicas
    FOR SELECT TO portfolio_app USING (
        visible AND EXISTS (
            SELECT 1 FROM public.proyectos p
            WHERE p.id = experiencias_tecnologicas.proyecto_id AND p.publicado
        )
    );
CREATE POLICY portfolio_admin_crud ON public.experiencias_tecnologicas
    FOR ALL TO portfolio_admin USING (true) WITH CHECK (true);
COMMIT;
