BEGIN;
DO $guard$ BEGIN
 IF current_database() <> 'portfolio_restore_test' THEN RAISE EXCEPTION 'Base incorrecta'; END IF;
END $guard$;
CREATE TEMP TABLE ids(p uuid,e uuid,d uuid);
INSERT INTO ids VALUES(gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
GRANT SELECT ON ids TO portfolio_app,portfolio_admin;
SET LOCAL ROLE portfolio_admin;
DO $test$
DECLARE p uuid; e uuid; d uuid; n uuid; i integer;
BEGIN
 SELECT ids.p,ids.e,ids.d INTO p,e,d FROM ids;
 INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES(p,'TEST','TEST','TEST','test@example.invalid');
 INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado) VALUES(e,p,'TEST','TEST','2024-01-01','En curso');
 FOR i IN 1..10 LOOP
  n := CASE WHEN i=1 THEN d ELSE gen_random_uuid() END;
  INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
  VALUES(n,e,'TEST','Certificado',e::text||'/'||n::text||'.jpg','image/jpeg',5000000,i,repeat('a',64));
 END LOOP;
 n := gen_random_uuid();
 BEGIN
  INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
  VALUES(n,e,'TEST','Otro',e::text||'/'||n::text||'.jpg','image/jpeg',1,11,repeat('a',64));
  RAISE EXCEPTION 'Cupo 11 permitido';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
  VALUES(n,e,'TEST','Otro',e::text||'/'||n::text||'.jpg','image/jpeg',1,1,repeat('a',64));
  RAISE EXCEPTION 'Cupo duplicado permitido';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  UPDATE public.educacion_documentos SET visible=true WHERE id=d;
  RAISE EXCEPTION 'Publicacion pendiente permitida';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  DELETE FROM public.educacion WHERE id=e;
  RAISE EXCEPTION 'Borrado de padre permitido';
 EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL; END;
 BEGIN
  UPDATE public.educacion_documentos SET ruta_storage='otra' WHERE id=d;
  RAISE EXCEPTION 'Ruta mutable';
 EXCEPTION WHEN check_violation THEN NULL; END;
 DELETE FROM public.educacion_documentos WHERE educacion_id=e AND cupo=10;
 FOREACH i IN ARRAY ARRAY[0,5000001] LOOP
  BEGIN
   INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
   VALUES(n,e,'TEST','Otro',e::text||'/'||n::text||'.jpg','image/jpeg',i,10,repeat('a',64));
   RAISE EXCEPTION 'Tamano invalido permitido';
  EXCEPTION WHEN check_violation THEN NULL; END;
 END LOOP;
 BEGIN
  INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
  VALUES(n,e,'TEST','Otro',e::text||'/'||n::text||'.pdf','application/pdf',1,10,repeat('a',64));
  RAISE EXCEPTION 'PDF permitido';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
 VALUES(n,e,'TEST','Otro',e::text||'/'||n::text||'.png','image/png',1,10,repeat('a',64));
 UPDATE public.educacion_documentos SET estado='DISPONIBLE',operacion_pendiente=NULL,visible=true WHERE id=d;
 RAISE NOTICE 'OK: cupos, limites, identidad y publicacion';
END $test$;
RESET ROLE;
SET LOCAL ROLE portfolio_app;
DO $rls$ BEGIN
 IF (SELECT count(*) FROM public.educacion_documentos WHERE educacion_id=(SELECT e FROM ids)) <> 1 THEN RAISE EXCEPTION 'RLS incorrecta'; END IF;
 BEGIN
  UPDATE public.educacion_documentos SET visible=false WHERE id=(SELECT d FROM ids);
  RAISE EXCEPTION 'Escritura publica permitida';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $rls$;
RESET ROLE;
UPDATE public.educacion SET visible=false WHERE id=(SELECT e FROM ids);
SET LOCAL ROLE portfolio_app;
DO $hidden$ BEGIN
 IF EXISTS(SELECT 1 FROM public.educacion_documentos WHERE educacion_id=(SELECT e FROM ids)) THEN RAISE EXCEPTION 'Documento de formacion privada visible'; END IF;
 RAISE NOTICE 'OK: RLS y permisos de documentos';
END $hidden$;
RESET ROLE;
ROLLBACK;
