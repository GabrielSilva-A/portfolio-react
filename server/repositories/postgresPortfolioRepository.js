// Read-only PostgreSQL repository. The caller selects the public profile.
const { getPool } = require('../config/database');

const queries = {
  profile: `SELECT id, nombre AS name, titulo_profesional AS title,
    descripcion AS about, email, COALESCE(ubicacion, '') AS location
    FROM public.perfiles WHERE id = $1`,
  projects: `SELECT p.titulo AS title, p.descripcion_corta AS description,
    COALESCE(p.github_url, '') AS github_url, COALESCE(p.demo_url, '') AS demo_url,
    COALESCE(p.imagen_portada_url, '') AS image,
    ARRAY(SELECT t.nombre FROM public.proyecto_tecnologia pt
      JOIN public.tecnologias t ON t.id = pt.tecnologia_id
      WHERE pt.proyecto_id = p.id ORDER BY pt.orden, t.id) AS technologies,
    COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'technology', t.nombre, 'necesidad', e.necesidad,
      'aprendizaje', e.aprendizaje, 'aplicacion', e.aplicacion,
      'resultado', e.resultado) ORDER BY pt.orden, t.id)
      FROM public.proyecto_tecnologia pt
      JOIN public.tecnologias t ON t.id = pt.tecnologia_id
      JOIN public.experiencias_tecnologicas e
        ON e.proyecto_id = pt.proyecto_id AND e.tecnologia_id = pt.tecnologia_id
      WHERE pt.proyecto_id = p.id AND e.visible), '[]'::jsonb) AS "technologyExperiences"
    FROM public.proyectos p WHERE p.perfil_id = $1 AND p.publicado
    ORDER BY p.orden, p.id`,
  skills: `SELECT t.nombre AS name, h.nivel AS level, c.nombre AS category,
    COALESCE(t.icono, '') AS icon FROM public.habilidades h
    JOIN public.tecnologias t ON t.id = h.tecnologia_id
    JOIN public.categorias_tecnologias c ON c.id = t.categoria_id
    WHERE h.perfil_id = $1 AND h.visible ORDER BY h.orden, h.id`,
  experience: `SELECT puesto AS position, organizacion AS company,
    to_char(fecha_inicio, 'YYYY') || ' - ' ||
    COALESCE(to_char(fecha_finalizacion, 'YYYY'), 'Actualidad') AS period,
    COALESCE(descripcion, '') AS description FROM public.experiencias
    WHERE perfil_id = $1 AND visible ORDER BY orden, id`,
  education: `SELECT titulo AS degree, institucion AS institution,
    to_char(fecha_inicio, 'YYYY') || ' - ' ||
    COALESCE(to_char(fecha_finalizacion, 'YYYY'), 'Sin fecha de finalización') AS period
    FROM public.educacion WHERE perfil_id = $1 AND visible ORDER BY orden, id`,
  social: `SELECT lower(btrim(plataforma)) AS platform, url FROM public.redes_sociales
    WHERE perfil_id = $1 AND visible ORDER BY orden, id`
};

function createRepository(poolProvider = getPool) {
  async function getPortfolio(profileId) {
    if (typeof profileId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profileId)) {
      throw new Error('Invalid profile ID');
    }
    const client = await poolProvider().connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const read = async key => (await client.query(queries[key], [profileId])).rows;
      const [profile] = await read('profile');
      if (!profile) {
        await client.query('COMMIT');
        return null;
      }
      const { id, ...publicProfile } = profile;
      const projects = await read('projects');
      const skills = await read('skills');
      const experience = await read('experience');
      const education = await read('education');
      const social = await read('social');
      const links = new Map();
      for (const { platform, url } of social) {
        if (!links.has(platform)) links.set(platform, url);
      }
      await client.query('COMMIT');
      return { ...publicProfile, projects, skills, experience, education,
        social_links: Object.fromEntries(links) };
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }
  return { getPortfolio };
}
module.exports = { createRepository };
