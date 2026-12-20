BEGIN;
LOCK TABLE public.educacion_documentos IN ACCESS EXCLUSIVE MODE;
DO $guard$
BEGIN
 IF EXISTS (SELECT 1 FROM public.educacion_documentos) THEN
  RAISE EXCEPTION 'Migracion 009 requiere documentos vacios; no inventar hashes ni intenciones';
 END IF;
END;
$guard$;
ALTER TABLE public.educacion_documentos
 ADD COLUMN hash_sha256 varchar(64) NOT NULL,
 ADD COLUMN operacion_pendiente varchar(12) DEFAULT 'CARGA',
 ADD CONSTRAINT documento_hash_valido CHECK (hash_sha256 ~ '^[0-9a-f]{64}$'),
 ADD CONSTRAINT documento_operacion_coherente CHECK (
  CASE estado
   WHEN 'CARGA_PENDIENTE' THEN operacion_pendiente IS NOT DISTINCT FROM 'CARGA'
   WHEN 'DISPONIBLE' THEN operacion_pendiente IS NULL
   WHEN 'ELIMINACION_PENDIENTE' THEN operacion_pendiente IS NOT DISTINCT FROM 'ELIMINACION'
   WHEN 'ERROR_RECUPERABLE' THEN operacion_pendiente IS NOT NULL AND operacion_pendiente IN ('CARGA','ELIMINACION')
   ELSE false
  END
 );
CREATE OR REPLACE FUNCTION public.portfolio_documento_identidad() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $identity$
BEGIN
 IF ROW(NEW.id,NEW.educacion_id,NEW.ruta_storage,NEW.mime_type,NEW.tamano_bytes,NEW.hash_sha256)
 IS DISTINCT FROM ROW(OLD.id,OLD.educacion_id,OLD.ruta_storage,OLD.mime_type,OLD.tamano_bytes,OLD.hash_sha256) THEN
  RAISE EXCEPTION 'Identidad de documento inmutable' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$identity$;
REVOKE ALL ON FUNCTION public.portfolio_documento_identidad() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
