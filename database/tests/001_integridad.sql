-- Pruebas de integridad del esquema inicial. Ejecutar como administrador en desarrollo.
-- El bloque interno se revierte incluso cuando todas las pruebas pasan.
DO $test$
DECLARE
 p uuid; c uuid; t uuid; j uuid; h uuid;
 tag text := gen_random_uuid()::text;
 s text; r text; tbl text; priv text;
 stamp timestamptz;
BEGIN
 BEGIN
 INSERT INTO public.perfiles(nombre,titulo_profesional,descripcion,email) VALUES ('Test','Test','Test','test@example.invalid') RETURNING id INTO p;
 INSERT INTO public.categorias_tecnologias(nombre) VALUES (tag) RETURNING id INTO c;
 INSERT INTO public.tecnologias(categoria_id,nombre) VALUES(c,tag) RETURNING id INTO t;
 INSERT INTO public.proyectos(perfil_id,titulo,slug,updated_at) VALUES(p,'Test',tag,'2000-01-01') RETURNING id INTO j;
 INSERT INTO public.habilidades(perfil_id,tecnologia_id,nivel) VALUES(p,t,'Básico') RETURNING id INTO h;
 INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id) VALUES(j,t);
 INSERT INTO public.experiencias(perfil_id,organizacion,puesto,fecha_inicio) VALUES(p,'Test','Test','2020-01-01');
 INSERT INTO public.educacion(perfil_id,institucion,titulo,fecha_inicio,estado) VALUES(p,'Test','Test','2020-01-01','En curso');
 INSERT INTO public.redes_sociales(perfil_id,plataforma,url) VALUES(p,'Test','https://example.invalid/'||tag);
 IF (SELECT publicado FROM public.proyectos WHERE id=j) THEN RAISE EXCEPTION 'Borrador publicado por defecto'; END IF;
 BEGIN
 INSERT INTO public.tecnologias(categoria_id,nombre) VALUES(c,' '||upper(tag)||' ');
 RAISE EXCEPTION 'Duplicado tecnología aceptado';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.categorias_tecnologias(nombre) VALUES(' '||upper(tag)||' ');
 RAISE EXCEPTION 'Duplicado categoría aceptado';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.proyectos(perfil_id,titulo,slug) VALUES(gen_random_uuid(),'Test',tag||'-orphan');
 RAISE EXCEPTION 'Perfil inexistente aceptado';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
 UPDATE public.proyectos SET fecha_inicio='2025-01-01',fecha_finalizacion='2024-01-01' WHERE id=j;
 RAISE EXCEPTION 'Fechas inválidas aceptadas';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 UPDATE public.proyectos SET publicado=true WHERE id=j;
 RAISE EXCEPTION 'Publicación incompleta aceptada';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE public.proyectos SET publicado=true,descripcion_corta='Test' WHERE id=j RETURNING updated_at INTO stamp;
 IF stamp IS DISTINCT FROM now() THEN RAISE EXCEPTION 'Trigger no actualizó fecha'; END IF;
 BEGIN
 INSERT INTO public.habilidades(perfil_id,tecnologia_id,nivel) VALUES(p,t,'Básico');
 RAISE EXCEPTION 'Habilidad duplicada aceptada';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 UPDATE public.habilidades SET nivel='Inválido' WHERE id=h;
 RAISE EXCEPTION 'Nivel inválido aceptado';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
 INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id) VALUES(j,t);
 RAISE EXCEPTION 'Relación duplicada aceptada';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
 DELETE FROM public.tecnologias WHERE id=t;
 RAISE EXCEPTION 'Tecnología asociada eliminada';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 DELETE FROM public.proyectos WHERE id=j;
 IF EXISTS(SELECT 1 FROM public.proyecto_tecnologia WHERE proyecto_id=j) THEN RAISE EXCEPTION 'Cascada falló'; END IF;
 FOREACH tbl IN ARRAY ARRAY['perfiles','categorias_tecnologias','proyectos','tecnologias','experiencias','educacion','redes_sociales','habilidades','proyecto_tecnologia'] LOOP
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=to_regclass('public.'||tbl) AND relrowsecurity) THEN RAISE EXCEPTION 'RLS ausente: %',tbl; END IF;
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
 FOREACH priv IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
 IF has_table_privilege(r,'public.'||tbl,priv) THEN RAISE EXCEPTION 'Permiso inesperado: % % %',r,tbl,priv; END IF;
 END LOOP;
 END LOOP;
 END LOOP;
 RAISE SQLSTATE 'PT001' USING MESSAGE='Revertir fixtures de prueba';
 EXCEPTION WHEN SQLSTATE 'PT001' THEN NULL;
 END;
END;
$test$;
SELECT 'OK: integridad, trigger, cascada, RLS y permisos; fixtures revertidos' AS resultado;
