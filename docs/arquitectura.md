# Portfolio V2 — Arquitectura
Actualizado el 15/12/2026. El repositorio estático está implementado. El esquema PostgreSQL está aplicado y validado; la conexión de Express sigue pendiente.
## Situación actual
La migración a TypeScript es incremental. Projects.tsx y ProjectCard.tsx comparten Project. El servicio JavaScript valida cada proyecto de la API con isProject. El servidor continúa en JavaScript.
App.jsx coordina la carga, las rutas y el estado de contacto. Las cuatro páginas viven en client/src/pages. Navbar, Footer y ProjectCard se comparten desde client/src/components.
React 18.3.1, React Router 7.18.7, Vite 8.4.2, Express 4.22.3 y Nodemailer 10.6.6. Node 26.13.1 local. El frontend consulta GET /api/portfolio; Express devuelve datos estáticos. Solo GitHub Pages usa la copia local y ofrece un enlace de correo. Si falla la API, React muestra un botón de reintento. POST /api/contact delega al contactController, contactService y contactMailer. El middleware errorHandler centraliza respuestas de error HTTP.
```mermaid
flowchart LR
 A[React] --> B[Vite proxy 5173]
 B --> C[Express 3001]
 C --> D[portfolioController]
 D --> R[portfolioRepository]
 R --> E[portfolioData.js]
 C --> K[contactController]
 K --> S[contactService]
 S --> F[contactMailer]
 D -. errores .-> M[errorHandler]
 K -. errores .-> M
 C -. errores de parsing .-> M
 F --> G[SMTP]
 A -. fallback .-> H[Datos locales]
```
Problemas: contenido duplicado y acoplado al código; enlaces github_url contienen demos; el backend aún no utiliza la persistencia creada ni existe administración.
## Arquitectura objetivo
Monolito modular, con frontend público y administrativo, API y persistencia. Mantener React y Express; no introducir microservicios sin necesidad.
```mermaid
flowchart TD
 P[Portfolio público] --> R[API REST]
 A[Panel administrativo] --> R
 R --> M[Middleware: autenticación y validación]
 M --> C[Controladores]
 C --> S[Servicios y reglas]
 S --> Q[Repositorios]
 Q --> D[(Base de datos)]
 S --> E[Servicio de correo]
```
| Capa | Responsabilidad |
|---|---|
| Páginas y componentes | Presentación y eventos |
| Servicios frontend | Comunicación HTTP y manejo de respuestas |
| Rutas | Asociar métodos y recursos a controladores |
| Middleware | Autorización, validación y errores |
| Controladores | Traducir HTTP a operaciones de aplicación |
| Servicios | Reglas de negocio y coordinación |
| Repositorios | Encapsular acceso a datos |
| Persistencia | Integridad, relaciones y almacenamiento |
## Organización propuesta
```text
client/src/
  components/
  pages/
  layouts/
  hooks/
  services/
  admin/
  styles/
server/
  config/
  routes/
  controllers/
  services/
  repositories/
  middlewares/
  validators/
  tests/
docs/
```
Crear directorios solo cuando sean necesarios. Mantener GET /api/portfolio y POST /api/contact durante el refactor. Separar páginas y componentes, extraer repositorio estático y verificar regresiones antes de cambiar persistencia.
## Datos e integración
Entidades candidatas: perfil, proyectos, tecnologías, habilidades, experiencia, educación, redes sociales, certificaciones e imágenes. Proyecto y tecnología tienen relación muchos a muchos; habilidad referencia tecnología y nivel. Estado de desarrollo, publicación y destacado son independientes. Modelo inicial de nueve tablas implementado; certificados e imágenes adicionales quedan para etapas posteriores.
PostgreSQL 17/Supabase elegidos ([ADR-002](decisiones/ADR-002.md)). Esquema vacío y pruebas SQL aprobadas; consultar [documentación de persistencia](../database/README.md). No exponer credenciales ni operaciones administrativas sin autorización. Filtrar borradores en servidor.
## Entornos
Local: Vite 5173 y Express 3001. Producción prevista: Express sirve client/dist. GitHub Pages solo sirve frontend estático; revisar recarga directa de rutas profundas. Render: configuración real pendiente de verificar. Node 24 LTS candidato para despliegue; NVM no requerido. No cambiar producción en esta etapa.
## Validación y deuda
Build y GET directo/proxy exitosos según terminal del usuario; npm audit reportó cero alertas en ese momento. Pendientes: regresión visual Vite 8, SMTP real, DEP0060, paridad de runtime y despliegue. Verificar commit final ESM. No confundir auditoría de dependencias con seguridad integral.
Referencias: [Requerimientos](requerimientos.md), [ADR-001](decisiones/ADR-001.md), [Roadmap](roadmap.md).

## Validación del 15/12/2026
Gabriel confirmó npm test y npm run build correctos para 788a596 y d397116. No se verificó SMTP real ni recorrido visual final. CI pasa a ejecución manual en portfolio-v2; despliegue Pages intacto.
