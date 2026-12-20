BEGIN;
-- Compatibilidad: las fechas históricas se conservan; el mes es la precisión inicial.
ALTER TABLE public.educacion
    ADD COLUMN precision_inicio varchar(4) NOT NULL DEFAULT 'mes',
    ADD COLUMN precision_finalizacion varchar(4),
    ADD COLUMN visible_trayectoria boolean NOT NULL DEFAULT true;
ALTER TABLE public.educacion DISABLE TRIGGER actualizar_fecha;
UPDATE public.educacion SET precision_finalizacion = 'mes' WHERE fecha_finalizacion IS NOT NULL;
ALTER TABLE public.educacion ENABLE TRIGGER actualizar_fecha;
ALTER TABLE public.educacion DROP CONSTRAINT educacion_check;
ALTER TABLE public.educacion
    ADD CONSTRAINT educacion_precision_inicio_check CHECK (precision_inicio IN ('anio','mes')),
    ADD CONSTRAINT educacion_precision_final_check CHECK (
        (fecha_finalizacion IS NULL AND precision_finalizacion IS NULL)
        OR (fecha_finalizacion IS NOT NULL AND precision_finalizacion IS NOT NULL AND precision_finalizacion IN ('anio','mes'))
    ),
    ADD CONSTRAINT educacion_periodo_check CHECK (
        fecha_finalizacion IS NULL OR
        (CASE WHEN precision_finalizacion = 'anio' THEN date_trunc('year',fecha_finalizacion::timestamp) + interval '1 year'
              ELSE date_trunc('month',fecha_finalizacion::timestamp) + interval '1 month' END)
        > (CASE WHEN precision_inicio = 'anio' THEN date_trunc('year',fecha_inicio::timestamp)
                ELSE date_trunc('month',fecha_inicio::timestamp) END)
    );
ALTER TABLE public.experiencias
    ADD COLUMN precision_inicio varchar(4) NOT NULL DEFAULT 'mes',
    ADD COLUMN precision_finalizacion varchar(4),
    ADD COLUMN visible_trayectoria boolean NOT NULL DEFAULT true;
ALTER TABLE public.experiencias DISABLE TRIGGER actualizar_fecha;
UPDATE public.experiencias SET precision_finalizacion = 'mes' WHERE fecha_finalizacion IS NOT NULL;
ALTER TABLE public.experiencias ENABLE TRIGGER actualizar_fecha;
ALTER TABLE public.experiencias DROP CONSTRAINT experiencias_check;
ALTER TABLE public.experiencias
    ADD CONSTRAINT experiencias_precision_inicio_check CHECK (precision_inicio IN ('anio','mes')),
    ADD CONSTRAINT experiencias_precision_final_check CHECK (
        (fecha_finalizacion IS NULL AND precision_finalizacion IS NULL)
        OR (fecha_finalizacion IS NOT NULL AND precision_finalizacion IS NOT NULL AND precision_finalizacion IN ('anio','mes'))
    ),
    ADD CONSTRAINT experiencias_periodo_check CHECK (
        fecha_finalizacion IS NULL OR
        (CASE WHEN precision_finalizacion = 'anio' THEN date_trunc('year',fecha_finalizacion::timestamp) + interval '1 year'
              ELSE date_trunc('month',fecha_finalizacion::timestamp) + interval '1 month' END)
        > (CASE WHEN precision_inicio = 'anio' THEN date_trunc('year',fecha_inicio::timestamp)
                ELSE date_trunc('month',fecha_inicio::timestamp) END)
    );
ALTER TABLE public.educacion ADD COLUMN tipo varchar(30) NOT NULL DEFAULT 'Otro',
    ADD CONSTRAINT educacion_tipo_check CHECK (tipo IN ('Carrera universitaria','Carrera terciaria','Curso','Certificación','Capacitación','Otro'));

-- Permite que los repositorios anteriores sigan escribiendo fechas sin precisión.
CREATE FUNCTION public.portfolio_normalizar_precision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
BEGIN
    IF NEW.fecha_finalizacion IS NULL THEN
        NEW.precision_finalizacion := NULL;
    ELSIF NEW.precision_finalizacion IS NULL THEN
        NEW.precision_finalizacion := 'mes';
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.portfolio_normalizar_precision() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER normalizar_precision BEFORE INSERT OR UPDATE ON public.educacion
    FOR EACH ROW EXECUTE FUNCTION public.portfolio_normalizar_precision();
CREATE TRIGGER normalizar_precision BEFORE INSERT OR UPDATE ON public.experiencias
    FOR EACH ROW EXECUTE FUNCTION public.portfolio_normalizar_precision();
COMMIT;
