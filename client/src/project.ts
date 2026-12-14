export interface Project {
  title: string;
  description: string;
  technologies: string[];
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
    && 'github_url' in value && typeof value.github_url === 'string'
    && 'demo_url' in value && typeof value.demo_url === 'string'
    && (!('image' in value) || typeof value.image === 'string');
}
