-- Portfolio V2 | PostgreSQL 17 | Migracion inicial manual
-- Ejecutar una sola vez sobre una base nueva. Sin datos iniciales.
BEGIN;

CREATE TABLE public.perfiles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre varchar(100) NOT NULL CHECK (btrim(nombre) <> ''),
    titulo_profesional varchar(150) NOT NULL CHECK (btrim(titulo_profesional) <> ''),
    descripcion text NOT NULL CHECK (btrim(descripcion) <> ''),
    email varchar(254) NOT NULL CHECK (btrim(email) <> ''),
    ubicacion varchar(150),
    foto_perfil_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.categorias_tecnologias (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre varchar(100) NOT NULL CHECK (btrim(nombre) <> ''),
    descripcion text,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX categorias_nombre_unique ON public.categorias_tecnologias (lower(btrim(nombre)));

CREATE TABLE public.proyectos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id uuid NOT NULL REFERENCES public.perfiles(id) ON DELETE RESTRICT,
    titulo varchar(150) NOT NULL CHECK (btrim(titulo) <> ''),
    slug varchar(160) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    descripcion_corta varchar(300),
    descripcion_completa text,
    problema_resuelto text,
    solucion_implementada text,
    rol_desempenado text,
    github_url text,
    demo_url text,
    imagen_portada_url text,
    fecha_inicio date,
    fecha_finalizacion date,
    estado varchar(30) NOT NULL DEFAULT 'Planificado' CHECK (estado IN ('Planificado', 'En desarrollo', 'Finalizado')),
    publicado boolean NOT NULL DEFAULT false,
    destacado boolean NOT NULL DEFAULT false,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT proyectos_fechas_validas CHECK (fecha_finalizacion IS NULL OR (fecha_inicio IS NOT NULL AND fecha_finalizacion >= fecha_inicio)),
    CONSTRAINT proyectos_publicacion_valida CHECK (NOT publicado OR (descripcion_corta IS NOT NULL AND btrim(descripcion_corta) <> ''))
);
CREATE INDEX proyectos_perfil_idx ON public.proyectos (perfil_id);
CREATE INDEX proyectos_publicados_idx ON public.proyectos (perfil_id, orden, id) WHERE publicado;

CREATE TABLE public.tecnologias (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    categoria_id uuid NOT NULL REFERENCES public.categorias_tecnologias(id) ON DELETE RESTRICT,
    nombre varchar(100) NOT NULL CHECK (btrim(nombre) <> ''),
    descripcion text,
    icono varchar(150),
    sitio_web text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX tecnologias_nombre_unique ON public.tecnologias (lower(btrim(nombre)));
CREATE INDEX tecnologias_categoria_idx ON public.tecnologias (categoria_id);

CREATE TABLE public.experiencias (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id uuid NOT NULL REFERENCES public.perfiles(id) ON DELETE RESTRICT,
    organizacion varchar(150) NOT NULL CHECK (btrim(organizacion) <> ''),
    puesto varchar(150) NOT NULL CHECK (btrim(puesto) <> ''),
    descripcion text,
    fecha_inicio date NOT NULL,
    fecha_finalizacion date,
    visible boolean NOT NULL DEFAULT true,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (fecha_finalizacion IS NULL OR fecha_finalizacion >= fecha_inicio)
);
CREATE INDEX experiencias_perfil_idx ON public.experiencias (perfil_id);

CREATE TABLE public.educacion (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id uuid NOT NULL REFERENCES public.perfiles(id) ON DELETE RESTRICT,
    institucion varchar(150) NOT NULL CHECK (btrim(institucion) <> ''),
    titulo varchar(150) NOT NULL CHECK (btrim(titulo) <> ''),
    descripcion text,
    fecha_inicio date NOT NULL,
    fecha_finalizacion date,
    estado varchar(30) NOT NULL CHECK (estado IN ('En curso', 'Finalizado', 'Interrumpido')),
    visible boolean NOT NULL DEFAULT true,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (fecha_finalizacion IS NULL OR fecha_finalizacion >= fecha_inicio)
);
CREATE INDEX educacion_perfil_idx ON public.educacion (perfil_id);

CREATE TABLE public.redes_sociales (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id uuid NOT NULL REFERENCES public.perfiles(id) ON DELETE RESTRICT,
    plataforma varchar(100) NOT NULL CHECK (btrim(plataforma) <> ''),
    url text NOT NULL CHECK (btrim(url) <> ''),
    icono varchar(150),
    visible boolean NOT NULL DEFAULT true,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (perfil_id, url)
);

CREATE TABLE public.habilidades (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id uuid NOT NULL REFERENCES public.perfiles(id) ON DELETE RESTRICT,
    tecnologia_id uuid NOT NULL REFERENCES public.tecnologias(id) ON DELETE RESTRICT,
    nivel varchar(30) NOT NULL CHECK (nivel IN ('Básico', 'Intermedio', 'Avanzado', 'Experto')),
    descripcion text,
    visible boolean NOT NULL DEFAULT true,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (perfil_id, tecnologia_id)
);
CREATE INDEX habilidades_tecnologia_idx ON public.habilidades (tecnologia_id);

CREATE TABLE public.proyecto_tecnologia (
    proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
    tecnologia_id uuid NOT NULL REFERENCES public.tecnologias(id) ON DELETE RESTRICT,
    orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (proyecto_id, tecnologia_id)
);
CREATE INDEX proyecto_tecnologia_tecnologia_idx ON public.proyecto_tecnologia (tecnologia_id);

-- Auditoria y seguridad: funcion invocadora, sin privilegios elevados.
CREATE FUNCTION public.portfolio_actualizar_fecha()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.portfolio_actualizar_fecha() FROM PUBLIC, anon, authenticated, service_role;

-- Aplicar las mismas protecciones a las nueve tablas.
DO $$
DECLARE tabla text;
BEGIN
    FOREACH tabla IN ARRAY ARRAY['perfiles','categorias_tecnologias','proyectos','tecnologias','experiencias','educacion','redes_sociales','habilidades','proyecto_tecnologia']
    LOOP
        EXECUTE format('CREATE TRIGGER actualizar_fecha BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.portfolio_actualizar_fecha()', tabla);
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabla);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated, service_role', tabla);
    END LOOP;
END;
$$;
-- Sin politicas publicas ni permisos de aplicacion hasta definir el rol de Express.
-- No se crean usuarios, credenciales ni registros de prueba.
COMMIT;
