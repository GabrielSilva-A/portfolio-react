# Misión 6.7 — Experiencia profesional

## 6.7.1 — Alcance y reglas
Reutilizar public.experiencias, experienceRepository.js y el esquema experience de validators/schemas.js. No se requiere migración para el alcance actual. Experiencia profesional independiente de proyectos y relatos tecnológicos. No imponer unicidad por organización o puesto ni prohibir períodos superpuestos.

- Organización y puesto obligatorios, no blancos, máximo 150 caracteres. Descripción opcional, nullable, máximo 20000 caracteres. Rechazar NUL y campos desconocidos.
- Fecha de inicio obligatoria, fecha final nullable; fechas calendario YYYY-MM-DD válidas. Final no anterior a inicio. PATCH debe validar el estado combinado bajo bloqueo transaccional. Sin fecha final significa Actualidad.
- Crear desde CMS con visible=false por defecto explícito en servicio; el default SQL existente true no cambia. Permitir publicación explícita y ocultación. Orden entero 0..2147483647, default 0, empates por id.
- Resolver perfil único en servidor; no aceptar perfil_id. CRUD acotado al perfil, 404 si no existe, 409 ante perfil ambiguo o conflicto concurrente. Sesión, CSRF, JSON, no-store, errores seguros, sin reintentos automáticos. Borrado explícito con confirmación.
- Conservar contrato público experience: position, company, period, description. Repositorio existente filtra visible y perfil, ordena por orden/id y presenta años y Actualidad. Mantener precisión de fechas en administración. No modificar presentación pública ni PORTFOLIO_SOURCE=static en esta misión sin aprobación.
- No nuevas dependencias, no GitHub Actions, no cambios de datos reales. Pruebas aisladas locales, rollback y limpieza.

## Plan
1. 6.7.1 análisis y reglas (documentado).
2. 6.7.2 contrato OpenAPI.
3. 6.7.3 servicio, controlador y rutas.
4. 6.7.4 editor administrativo.
5. 6.7.5 pruebas automatizadas e integración real aislada.
6. 6.7.6 validación manual.
7. 6.7.7 documentación y cierre.

## Cierre funcional 6.7.2–6.7.7

- Contrato: GET/POST /api/admin/experiences y PATCH/DELETE /api/admin/experiences/{id}; sesión, CSRF en mutaciones, no-store, DTO sin perfil_id. Commit a17205b.
- Backend: repositorio parametrizado y acotado al perfil, servicio transaccional con bloqueo de escrituras, validación combinada de fechas y errores seguros; controlador y rutas administrativas. Pruebas HTTP con dependencias simuladas.
- Frontend: adminExperienceApi.js, ExperienceEditor.jsx e integración en CmsPanel.jsx (071b02c). Creación oculta por defecto, orden, fechas, edición y confirmación de borrado.
- 6.7.5.1: 18 pruebas del cliente HTTP (05d9247). 6.7.5.2: checkExperienceRepository.js (f381b5f), cinco bloques aprobados en PostgreSQL local y ROLLBACK confirmado.
- 6.7.5.3: checkExperienceHttp.js (4752a44, trazas d47bc14), seis bloques aprobados, salida 0: sesión simulada, CSRF, contrato, persistencia, visibilidad en repositorio público, concurrencia, timeout y eliminación. Base portfolio_restore_test; roles portfolio_admin y portfolio_app. Consulta posterior de organizaciones http-% devolvió cero filas.
- Incidencia: primera ejecución terminó con código Windows 0xC0000409 y dejó un fixture; segunda ejecución con trazas y --report-on-fatalerror completó correctamente. No se identificó la causa ni se acredita una corrección definitiva. Node v24.15.0, npm 11.12.1. Conservar trazas; no compartir informes con secretos.
- Verificación local aportada por Gabriel: 577/577 pruebas, 40 archivos, TypeScript correcto, 18 scripts con sintaxis correcta, build 166 ms, auditoría de producción 0 vulnerabilidades, git status --short vacío.
- 6.7.4 y 6.7.6: Gabriel confirmó siete comprobaciones visuales y diez funcionales. La limpieza posterior a la validación manual aún no está confirmada; no se presume ni se autoriza borrado de datos reales.

## Pendientes transversales

Protección de borradores al cambiar de módulo o salir del panel; sesión real y circuito del endpoint público habitual con PostgreSQL en pruebas integrales; seguimiento del cierre nativo no reproducido; confirmar limpieza manual. Mantener PORTFOLIO_SOURCE=static y no activar publicación ni GitHub Actions. Sin migraciones ni nuevas dependencias en esta misión. Cierre funcional, no autorización de despliegue.
