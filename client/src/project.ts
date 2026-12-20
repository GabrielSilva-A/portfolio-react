export interface TechnologyExperience {
  technology: string;
  necesidad: string;
  aprendizaje: string;
  aplicacion: string;
  resultado: string | null;
}

function isTechnologyExperience(value: unknown): value is TechnologyExperience {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const nonblank = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
  return 'technology' in value && nonblank(value.technology)
    && 'necesidad' in value && nonblank(value.necesidad)
    && 'aprendizaje' in value && nonblank(value.aprendizaje)
    && 'aplicacion' in value && nonblank(value.aplicacion)
    && 'resultado' in value && (value.resultado === null || typeof value.resultado === 'string');
}

export interface Project {
  title: string;
  description: string;
  technologies: string[];
  technologyExperiences?: TechnologyExperience[];
  github_url: string;
  demo_url: string;
  image?: string;
}

// El JSON llega sin garantías de tipo. Validarlo antes de renderizar las tarjetas.
export function isProject(value: unknown): value is Project {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  return 'title' in value && typeof value.title === 'string'
    && 'description' in value && typeof value.description === 'string'
    && 'technologies' in value && Array.isArray(value.technologies)
    && value.technologies.every((tech: unknown) => typeof tech === 'string')
    && (!('technologyExperiences' in value) || (Array.isArray(value.technologyExperiences)
      && value.technologyExperiences.every(isTechnologyExperience)
      && value.technologyExperiences.every((e: TechnologyExperience) => (value.technologies as string[]).includes(e.technology))
      && new Set(value.technologyExperiences.map((e: TechnologyExperience) => e.technology)).size === value.technologyExperiences.length))
    && 'github_url' in value && typeof value.github_url === 'string'
    && 'demo_url' in value && typeof value.demo_url === 'string'
    && (!('image' in value) || typeof value.image === 'string');
}
