\set ON_ERROR_STOP on
DO $guard$ BEGIN
 IF current_database() <> 'portfolio_migration007_test' THEN RAISE EXCEPTION 'Base incorrecta'; END IF;
END $guard$;
\ir ../migrations/001_esquema_inicial.sql
INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES('00000000-0000-4000-8000-000000000001','TEST','TEST','TEST','test@example.invalid');
INSERT INTO public.educacion(perfil_id,institucion,titulo,fecha_inicio,fecha_finalizacion,estado,created_at,updated_at) VALUES('00000000-0000-4000-8000-000000000001','TEST','TEST','2020-03-15','2021-12-20','Finalizado','2022-01-01T00:00:00Z','2022-02-01T00:00:00Z');
INSERT INTO public.experiencias(perfil_id,organizacion,puesto,fecha_inicio,fecha_finalizacion,created_at,updated_at) VALUES('00000000-0000-4000-8000-000000000001','TEST','TEST','2020-03-15','2021-12-20','2022-01-01T00:00:00Z','2022-02-01T00:00:00Z');
CREATE TEMP TABLE snapshot_007 AS SELECT 'educacion' AS entidad,to_jsonb(e) AS datos FROM public.educacion e UNION ALL SELECT 'experiencias',to_jsonb(x) FROM public.experiencias x;
\ir ../migrations/007_precision_trayectoria.sql
DO $verify$
DECLARE diferencias integer;
BEGIN
 WITH actuales AS (
 SELECT 'educacion' AS entidad,to_jsonb(e)-ARRAY['precision_inicio','precision_finalizacion','visible_trayectoria','tipo'] AS datos FROM public.educacion e
 UNION ALL SELECT 'experiencias',to_jsonb(x)-ARRAY['precision_inicio','precision_finalizacion','visible_trayectoria'] FROM public.experiencias x
 ), delta AS (
 (SELECT * FROM snapshot_007 EXCEPT ALL SELECT * FROM actuales)
 UNION ALL (SELECT * FROM actuales EXCEPT ALL SELECT * FROM snapshot_007)
 ) SELECT count(*) INTO diferencias FROM delta;
 IF diferencias <> 0 THEN RAISE EXCEPTION 'Datos historicos modificados'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.educacion WHERE precision_inicio='mes' AND precision_finalizacion='mes' AND visible_trayectoria AND tipo='Otro') OR NOT EXISTS(SELECT 1 FROM public.experiencias WHERE precision_inicio='mes' AND precision_finalizacion='mes' AND visible_trayectoria) THEN RAISE EXCEPTION 'Backfill incorrecto'; END IF;
 UPDATE public.educacion SET titulo='TEST actualizado';
 UPDATE public.experiencias SET puesto='TEST actualizado';
 IF EXISTS(SELECT 1 FROM public.educacion WHERE updated_at='2022-02-01T00:00:00Z') OR EXISTS(SELECT 1 FROM public.experiencias WHERE updated_at='2022-02-01T00:00:00Z') THEN RAISE EXCEPTION 'Trigger de auditoria no reactivado'; END IF;
 RAISE NOTICE 'OK: datos historicos, backfill y auditoria preservados';
END $verify$;
