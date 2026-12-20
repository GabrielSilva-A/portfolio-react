BEGIN;
CREATE TABLE public.educacion_documentos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 educacion_id uuid NOT NULL REFERENCES public.educacion(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 nombre varchar(150) NOT NULL CHECK (nombre ~ '[^[:space:]]'),
 tipo varchar(20) NOT NULL CHECK (tipo IN ('Titulo','Certificado','Constancia','Otro')),
 ruta_storage text NOT NULL UNIQUE,
 mime_type varchar(20) NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
 tamano_bytes integer NOT NULL CHECK (tamano_bytes BETWEEN 1 AND 5000000),
 cupo smallint NOT NULL CHECK (cupo BETWEEN 1 AND 10),
 estado varchar(24) NOT NULL DEFAULT 'CARGA_PENDIENTE' CHECK (estado IN ('CARGA_PENDIENTE','DISPONIBLE','ELIMINACION_PENDIENTE','ERROR_RECUPERABLE')),
 visible boolean NOT NULL DEFAULT false,
 orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (educacion_id,cupo),
 CHECK (NOT visible OR estado='DISPONIBLE'),
 CHECK (ruta_storage = educacion_id::text || '/' || id::text || CASE mime_type WHEN 'image/jpeg' THEN '.jpg' WHEN 'image/png' THEN '.png' WHEN 'image/webp' THEN '.webp' END)
);
CREATE FUNCTION public.portfolio_documento_identidad() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $identity$
BEGIN
 IF ROW(NEW.id,NEW.educacion_id,NEW.ruta_storage,NEW.mime_type,NEW.tamano_bytes) IS DISTINCT FROM ROW(OLD.id,OLD.educacion_id,OLD.ruta_storage,OLD.mime_type,OLD.tamano_bytes) THEN
  RAISE EXCEPTION 'Identidad de documento inmutable' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$identity$;
REVOKE ALL ON FUNCTION public.portfolio_documento_identidad() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER documento_identidad BEFORE UPDATE ON public.educacion_documentos FOR EACH ROW EXECUTE FUNCTION public.portfolio_documento_identidad();
CREATE TRIGGER actualizar_fecha BEFORE UPDATE ON public.educacion_documentos FOR EACH ROW EXECUTE FUNCTION public.portfolio_actualizar_fecha();
ALTER TABLE public.educacion_documentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.educacion_documentos FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
GRANT SELECT ON public.educacion_documentos TO portfolio_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.educacion_documentos TO portfolio_admin;
CREATE POLICY educacion_documentos_lectura_publica ON public.educacion_documentos FOR SELECT TO portfolio_app USING (
 visible AND estado='DISPONIBLE' AND EXISTS (SELECT 1 FROM public.educacion e WHERE e.id=educacion_id AND e.visible)
);
CREATE POLICY portfolio_admin_crud ON public.educacion_documentos FOR ALL TO portfolio_admin USING (true) WITH CHECK (true);
COMMIT;
