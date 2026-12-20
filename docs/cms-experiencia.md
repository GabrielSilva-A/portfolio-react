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
