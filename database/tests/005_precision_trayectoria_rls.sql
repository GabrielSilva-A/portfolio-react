BEGIN;
DO $$ BEGIN
 IF current_database() <> 'portfolio_restore_test' THEN RAISE EXCEPTION 'Base incorrecta'; END IF;
END $$;
CREATE TEMP TABLE test_ids (p uuid,e uuid,x uuid);
INSERT INTO test_ids VALUES(gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
GRANT SELECT ON test_ids TO portfolio_app;
INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) SELECT p,'TEST','TEST','TEST','test@example.invalid' FROM test_ids;
INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado,visible,visible_trayectoria) SELECT e,p,'TEST','TEST','2024-01-01','En curso',true,false FROM test_ids;
INSERT INTO public.experiencias(id,perfil_id,organizacion,puesto,fecha_inicio,visible,visible_trayectoria) SELECT x,p,'TEST','TEST','2024-01-01',true,false FROM test_ids;
SET LOCAL ROLE portfolio_app;
DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.educacion WHERE id=(SELECT e FROM test_ids)) OR NOT EXISTS(SELECT 1 FROM public.experiencias WHERE id=(SELECT x FROM test_ids)) THEN RAISE EXCEPTION 'Visibilidad general alterada'; END IF;
 BEGIN
  UPDATE public.educacion SET visible_trayectoria=true WHERE id=(SELECT e FROM test_ids);
  RAISE EXCEPTION 'Escritura publica permitida';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE public.experiencias SET precision_inicio='anio' WHERE id=(SELECT x FROM test_ids);
  RAISE EXCEPTION 'Escritura publica permitida';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
UPDATE public.educacion SET visible=false,visible_trayectoria=true WHERE id=(SELECT e FROM test_ids);
UPDATE public.experiencias SET visible=false,visible_trayectoria=true WHERE id=(SELECT x FROM test_ids);
SET LOCAL ROLE portfolio_app;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.educacion WHERE id=(SELECT e FROM test_ids)) OR EXISTS(SELECT 1 FROM public.experiencias WHERE id=(SELECT x FROM test_ids)) THEN RAISE EXCEPTION 'RLS permite registros privados'; END IF;
 RAISE NOTICE 'OK: RLS, visibilidad general y escrituras bloqueadas';
END $$;
RESET ROLE;
ROLLBACK;
