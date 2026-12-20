-- Ejecutar exclusivamente en desarrollo como postgres, despues de 006.
BEGIN;
DO $$
DECLARE
    perfil uuid := gen_random_uuid();
    categoria uuid := gen_random_uuid();
    v_proyecto_publicado uuid := gen_random_uuid();
    v_proyecto_borrador uuid := gen_random_uuid();
    t1 uuid := gen_random_uuid();
    t2 uuid := gen_random_uuid();
    t3 uuid := gen_random_uuid();
    etiqueta text := 'rls-' || gen_random_uuid()::text;
    rol text;
BEGIN
    IF current_database() <> 'portfolio_restore_test' THEN
        RAISE EXCEPTION 'Ejecutar solo en portfolio_restore_test';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('portfolio_app','portfolio_admin') AND (rolsuper OR rolbypassrls)) THEN
        RAISE EXCEPTION 'Roles con privilegios elevados';
    END IF;
    SET LOCAL ROLE portfolio_admin;
    INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email)
        VALUES(perfil,etiqueta,'TEST','TEST','test@example.invalid');
    INSERT INTO public.categorias_tecnologias(id,nombre) VALUES(categoria,etiqueta);
    INSERT INTO public.tecnologias(id,categoria_id,nombre)
        VALUES(t1,categoria,etiqueta||'-1'),(t2,categoria,etiqueta||'-2'),(t3,categoria,etiqueta||'-3');
    INSERT INTO public.proyectos(id,perfil_id,titulo,slug,descripcion_corta,publicado)
        VALUES(v_proyecto_publicado,perfil,etiqueta,etiqueta||'-1','TEST',true),
              (v_proyecto_borrador,perfil,etiqueta,etiqueta||'-2','TEST',false);
    INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id)
        VALUES(v_proyecto_publicado,t1),(v_proyecto_publicado,t2),(v_proyecto_borrador,t1),(v_proyecto_borrador,t2),(v_proyecto_publicado,t3);
    INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id,necesidad,aprendizaje,aplicacion,visible)
        VALUES(v_proyecto_publicado,t1,'TEST','TEST','TEST',true),(v_proyecto_publicado,t2,'TEST','TEST','TEST',false),
              (v_proyecto_borrador,t1,'TEST','TEST','TEST',true),(v_proyecto_borrador,t2,'TEST','TEST','TEST',false);
    IF (SELECT count(*) FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) <> 4 THEN
        RAISE EXCEPTION 'Admin no ve los cuatro escenarios';
    END IF;
    SET LOCAL ROLE portfolio_app;
    IF (SELECT count(*) FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) <> 1
       OR NOT EXISTS (SELECT 1 FROM public.experiencias_tecnologicas WHERE proyecto_id=v_proyecto_publicado AND tecnologia_id=t1) THEN
        RAISE EXCEPTION 'Visibilidad publica incorrecta';
    END IF;
    BEGIN
        INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id) VALUES(v_proyecto_publicado,t3);
        RAISE EXCEPTION 'INSERT publico permitido';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        UPDATE public.experiencias_tecnologicas SET resultado='NO' WHERE proyecto_id=v_proyecto_publicado AND tecnologia_id=t1;
        RAISE EXCEPTION 'UPDATE publico permitido';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        DELETE FROM public.experiencias_tecnologicas WHERE proyecto_id=v_proyecto_publicado AND tecnologia_id=t1;
        RAISE EXCEPTION 'DELETE publico permitido';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    SET LOCAL ROLE portfolio_admin;
    UPDATE public.proyectos SET publicado=false WHERE id=v_proyecto_publicado;
    SET LOCAL ROLE portfolio_app;
    IF EXISTS (SELECT 1 FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) THEN
        RAISE EXCEPTION 'Despublicacion no oculta experiencias';
    END IF;
    SET LOCAL ROLE portfolio_admin;
    UPDATE public.proyectos SET publicado=true WHERE id=v_proyecto_publicado;
    SET LOCAL ROLE portfolio_app;
    IF (SELECT count(*) FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) <> 1 THEN
        RAISE EXCEPTION 'Republicacion incorrecta';
    END IF;
    SET LOCAL ROLE portfolio_admin;
    UPDATE public.experiencias_tecnologicas SET visible=false WHERE proyecto_id=v_proyecto_publicado AND tecnologia_id=t1;
    IF NOT FOUND THEN RAISE EXCEPTION 'UPDATE admin fallido'; END IF;
    SET LOCAL ROLE portfolio_app;
    IF EXISTS (SELECT 1 FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) THEN
        RAISE EXCEPTION 'Experiencia oculta sigue visible';
    END IF;
    SET LOCAL ROLE portfolio_admin;
    DELETE FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador);
    IF EXISTS (SELECT 1 FROM public.experiencias_tecnologicas WHERE proyecto_id IN (v_proyecto_publicado,v_proyecto_borrador)) THEN
        RAISE EXCEPTION 'DELETE admin fallido';
    END IF;
    RESET ROLE;
    FOREACH rol IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        IF has_table_privilege(rol,'public.experiencias_tecnologicas','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
            RAISE EXCEPTION 'Privilegios indebidos para %',rol;
        END IF;
    END LOOP;
    RAISE NOTICE 'OK: RLS, visibilidad, transiciones y permisos';
END $$;
ROLLBACK;
