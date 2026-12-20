-- Solo base local aislada, después de 007.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'portfolio_restore_test' THEN RAISE EXCEPTION 'Base incorrecta'; END IF;
END $$;
SET LOCAL ROLE portfolio_admin;
DO $$
DECLARE p uuid := gen_random_uuid(); e uuid := gen_random_uuid(); x uuid := gen_random_uuid(); t text; k uuid; n integer;
BEGIN
 INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES(p,'TEST','TEST','TEST','test@example.invalid');
 INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,fecha_finalizacion,estado) VALUES(e,p,'TEST','TEST','2024-02-15','2024-03-20','Finalizado');
 INSERT INTO public.experiencias(id,perfil_id,organizacion,puesto,fecha_inicio,fecha_finalizacion) VALUES(x,p,'TEST','TEST','2024-02-15','2024-03-20');
 FOREACH t IN ARRAY ARRAY['educacion','experiencias'] LOOP
  k := CASE WHEN t='educacion' THEN e ELSE x END;
  EXECUTE format('SELECT count(*) FROM public.%I WHERE id=$1 AND precision_inicio=''mes'' AND precision_finalizacion=''mes'' AND visible_trayectoria AND fecha_inicio=''2024-02-15'' AND fecha_finalizacion=''2024-03-20''',t) INTO n USING k;
  IF n <> 1 THEN RAISE EXCEPTION 'Compatibilidad: %',t; END IF;
  EXECUTE format('UPDATE public.%I SET precision_inicio=''anio'', fecha_inicio=''2024-01-01'', fecha_finalizacion=''2024-02-01'', precision_finalizacion=''mes'', visible_trayectoria=false WHERE id=$1',t) USING k;
  BEGIN
   EXECUTE format('UPDATE public.%I SET fecha_finalizacion=''2023-12-01'' WHERE id=$1',t) USING k;
   RAISE EXCEPTION 'Periodo invalido aceptado: %',t;
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
   EXECUTE format('UPDATE public.%I SET precision_inicio=''dia'' WHERE id=$1',t) USING k;
   RAISE EXCEPTION 'Precision invalida aceptada: %',t;
  EXCEPTION WHEN check_violation THEN NULL; END;
  EXECUTE format('UPDATE public.%I SET fecha_finalizacion=NULL WHERE id=$1',t) USING k;
  EXECUTE format('SELECT count(*) FROM public.%I WHERE id=$1 AND precision_finalizacion IS NULL AND visible AND NOT visible_trayectoria',t) INTO n USING k;
  IF n <> 1 THEN RAISE EXCEPTION 'Visibilidad o final nulo: %',t; END IF;
 END LOOP;
 BEGIN
  UPDATE public.educacion SET tipo='Invalido' WHERE id=e;
  RAISE EXCEPTION 'Tipo invalido aceptado';
 EXCEPTION WHEN check_violation THEN NULL; END;
 RAISE NOTICE 'OK: compatibilidad, periodos, precision, visibilidad y tipo';
END $$;
ROLLBACK;
