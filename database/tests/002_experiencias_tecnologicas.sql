-- Ejecutar como administrador exclusivamente en desarrollo, después de 006.
-- Todas las fixtures se revierten al finalizar.
BEGIN;
DO $$
DECLARE
    perfil uuid := gen_random_uuid();
    categoria uuid := gen_random_uuid();
    proyecto uuid := gen_random_uuid();
    tecnologia uuid := gen_random_uuid();
    otra uuid := gen_random_uuid();
    etiqueta text := 'test-' || gen_random_uuid()::text;
BEGIN
    INSERT INTO public.perfiles(id,nombre,titulo_profesional,descripcion,email)
        VALUES(perfil,etiqueta,'TEST','TEST','test@example.invalid');
    INSERT INTO public.categorias_tecnologias(id,nombre) VALUES(categoria,etiqueta);
    INSERT INTO public.tecnologias(id,categoria_id,nombre)
        VALUES(tecnologia,categoria,etiqueta), (otra,categoria,etiqueta||'-otra');
    INSERT INTO public.proyectos(id,perfil_id,titulo,slug) VALUES(proyecto,perfil,etiqueta,etiqueta);
    INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id) VALUES(proyecto,tecnologia);
    INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id) VALUES(proyecto,tecnologia);
    BEGIN
        INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id) VALUES(proyecto,tecnologia);
        RAISE EXCEPTION 'PK no aplicada';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.experiencias_tecnologicas(proyecto_id,tecnologia_id) VALUES(proyecto,otra);
        RAISE EXCEPTION 'FK no aplicada';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.experiencias_tecnologicas SET visible=true WHERE proyecto_id=proyecto;
        RAISE EXCEPTION 'Publicación incompleta permitida';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.experiencias_tecnologicas SET necesidad=repeat('x',20001) WHERE proyecto_id=proyecto;
        RAISE EXCEPTION 'Límite no aplicado';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.experiencias_tecnologicas SET necesidad=E'\t\n', aprendizaje='TEST', aplicacion='TEST', visible=true WHERE proyecto_id=proyecto;
        RAISE EXCEPTION 'Publicación en blanco permitida';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    UPDATE public.experiencias_tecnologicas SET necesidad='TEST', aprendizaje='TEST', aplicacion='TEST', visible=true WHERE proyecto_id=proyecto;
    INSERT INTO public.proyecto_tecnologia(proyecto_id,tecnologia_id,orden) VALUES(proyecto,tecnologia,2)
        ON CONFLICT(proyecto_id,tecnologia_id) DO UPDATE SET orden=EXCLUDED.orden;
    IF NOT EXISTS(SELECT 1 FROM public.experiencias_tecnologicas e WHERE e.proyecto_id=proyecto AND e.necesidad='TEST') THEN
        RAISE EXCEPTION 'Experiencia perdida al reordenar';
    END IF;
    BEGIN
        DELETE FROM public.proyecto_tecnologia WHERE proyecto_id=proyecto;
        RAISE EXCEPTION 'Desvinculación indebida';
    EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL;
    END;
    BEGIN
        DELETE FROM public.proyectos WHERE id=proyecto;
        RAISE EXCEPTION 'Borrado indebido de proyecto';
    EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL;
    END;
    DELETE FROM public.experiencias_tecnologicas WHERE proyecto_id=proyecto;
    DELETE FROM public.proyecto_tecnologia WHERE proyecto_id=proyecto;
    RAISE NOTICE 'OK: integridad, publicación, límites, reordenamiento y borrado explícito';
END $$;
ROLLBACK;
