BEGIN;
DO $guard$ BEGIN
 IF current_database() <> 'portfolio_restore_test' THEN RAISE EXCEPTION 'Base incorrecta'; END IF;
END $guard$;
SET LOCAL ROLE portfolio_admin;
DO $test$
DECLARE p uuid := gen_random_uuid(); e uuid := gen_random_uuid(); d uuid := gen_random_uuid(); h text := repeat('a',64); s text; op text;
BEGIN
 INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email) VALUES(p,'TEST','TEST','TEST','test@example.invalid');
 INSERT INTO public.educacion(id,perfil_id,institucion,titulo,fecha_inicio,estado) VALUES(e,p,'TEST','TEST','2024-01-01','En curso');
 FOREACH op IN ARRAY ARRAY[NULL::text,'abc',repeat('g',64),repeat('A',64)] LOOP
  BEGIN
   INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
   VALUES(d,e,'TEST','Certificado',e::text||'/'||d::text||'.jpg','image/jpeg',1,1,op);
   RAISE EXCEPTION 'Hash invalido permitido';
  EXCEPTION WHEN check_violation OR not_null_violation THEN NULL; END;
 END LOOP;
 INSERT INTO public.educacion_documentos(id,educacion_id,nombre,tipo,ruta_storage,mime_type,tamano_bytes,cupo,hash_sha256)
 VALUES(d,e,'TEST','Certificado',e::text||'/'||d::text||'.jpg','image/jpeg',1,1,h);
 BEGIN
  UPDATE public.educacion_documentos SET hash_sha256=repeat('b',64) WHERE id=d;
  RAISE EXCEPTION 'Hash mutable';
 EXCEPTION WHEN check_violation THEN NULL; END;
 FOREACH s IN ARRAY ARRAY['CARGA_PENDIENTE','DISPONIBLE','ELIMINACION_PENDIENTE','ERROR_RECUPERABLE'] LOOP
  FOREACH op IN ARRAY ARRAY[NULL::text,'CARGA','ELIMINACION','OTRA'] LOOP
   IF (CASE s WHEN 'CARGA_PENDIENTE' THEN op IS NOT DISTINCT FROM 'CARGA'
    WHEN 'DISPONIBLE' THEN op IS NULL
    WHEN 'ELIMINACION_PENDIENTE' THEN op IS NOT DISTINCT FROM 'ELIMINACION'
    ELSE op IS NOT NULL AND op IN ('CARGA','ELIMINACION') END) THEN
    UPDATE public.educacion_documentos SET estado=s,operacion_pendiente=op WHERE id=d;
   ELSE
    BEGIN
     UPDATE public.educacion_documentos SET estado=s,operacion_pendiente=op WHERE id=d;
     RAISE EXCEPTION 'Combinacion invalida permitida: %, %',s,op;
    EXCEPTION WHEN check_violation THEN NULL; END;
   END IF;
  END LOOP;
 END LOOP;
 UPDATE public.educacion_documentos SET estado='DISPONIBLE',operacion_pendiente=NULL,visible=true WHERE id=d;
 UPDATE public.educacion_documentos SET estado='ELIMINACION_PENDIENTE',operacion_pendiente='ELIMINACION',visible=false WHERE id=d;
 IF NOT EXISTS(SELECT 1 FROM public.educacion_documentos WHERE id=d AND hash_sha256=h AND NOT visible AND cupo=1) THEN
  RAISE EXCEPTION 'Identidad o reserva perdida';
 END IF;
 RAISE NOTICE 'OK: hash, inmutabilidad, combinaciones de estado y reserva';
END $test$;
RESET ROLE;
ROLLBACK;
