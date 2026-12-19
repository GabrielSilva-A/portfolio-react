# Misión 6.2 — Perfil personal

**Estado:** cerrada funcionalmente; validación local y manual con Supabase confirmada por Gabriel el 19/12/2026.
Requisito RF-12; criterios de autorización CA-03 y persistencia CA-08. El cierre de la publicación (CA-01/07) corresponde a 6.10–6.11.

## Contrato y uso

| Método | Ruta | Resultado correcto | Casos relevantes |
|---|---|---|---|
| GET | /api/admin/profile | 200, perfil | 404 sin perfil; 409 si hay más de uno |
| POST | /api/admin/profile | 201, perfil creado | 409 si ya existe; 422 campos inválidos |
| PATCH | /api/admin/profile | 200, perfil actualizado | 404 sin perfil; 409 ambigüedad; 422 campos inválidos |

Todas exigen sesión administrativa válida. POST/PATCH exigen JSON, Origin exacto y X-Portfolio-CSRF: 1; las solicitudes anónimas reciben 401 y las prohibidas, 403. Las respuestas administrativas no se almacenan en caché. El límite JSON de administración es 256 KiB (autenticación conserva 8 KiB). No se aceptan ID, fechas de auditoría ni otros campos ajenos al esquema. No se ofrece DELETE del perfil.

El formulario en /admin consulta el perfil. Un 404 muestra el alta inicial; si existe, carga sus datos y permite editar únicamente los campos cambiados. Envía null para quitar ubicación o referencia de foto. En caso de error conserva el borrador mientras continúe autorizado, y no repite guardados automáticamente. No se carga una fotografía ni se modifica su presentación pública en esta misión.

## Identidad y concurrencia

No hay selección de perfiles en React. El servicio resuelve el único perfil consultando hasta dos registros: cero permite crear, uno permite leer/editar, más de uno genera conflicto. No se elige un registro arbitrario ni se borran perfiles existentes. El UUID se genera mediante PostgreSQL y se muestra en el CMS para configurar la publicación más adelante.

El alta y la edición ejecutan una transacción READ COMMITTED usando el pool portfolio_admin. El bloqueo SHARE ROW EXCLUSIVE de la tabla, con espera máxima de cinco segundos, precede a la consulta y evita que dos altas concurrentes observen simultáneamente la tabla vacía. Las lecturas ordinarias pueden continuar. La elección es proporcional a una tabla de un único perfil; no se propone como patrón general para tablas de alto tráfico. La regla se aplica a las operaciones del CMS, no como restricción global de la base: herramientas externas podrían crear otros perfiles, por ejemplo fixtures. Si ocurre, el CMS devuelve 409 hasta que se resuelva la ambigüedad. No ejecutar los scripts de fixtures mientras se edita el contenido real.

La fuente pública no cambia aquí. Durante la carga inicial mantener PORTFOLIO_SOURCE=static en el entorno efectivo de Express. Si ya está configurada en postgres y PORTFOLIO_PROFILE_ID señala el perfil editado, los campos contemplados en el contrato público reflejan los cambios inmediatamente. No indexar ni publicar automáticamente el contenido. El ID de publicación se configurará con el perfil real al completar 6.10; la foto se aborda en multimedia.

## Verificación

- Node v24.24.0, npm ci con el lock existente. Base anterior: 302 pruebas en 30 archivos; build correcto.
- Misión: npm test (355 pruebas en 33 archivos, incluyendo contrato OpenAPI, autorización, CSRF, validación, conflictos, repositorio/servicio e interfaz de transporte); typecheck y sintaxis correctos. npm run build correcto; npm audit --omit=dev --audit-level=moderate reportó 0 vulnerabilidades.
- Redocly CLI: OpenAPI válido, 0 errores y la advertencia preexistente del servidor localhost.
- PostgreSQL 17.12 local desechable: migraciones 001 y 004, inicio vacío, conexión como portfolio_admin, dos altas simultáneas (una creada y una rechazada por conflicto), edición, relectura, limpieza de campo opcional y exactamente una fila. Se destruyó la base temporal. La conexión local de prueba no comprueba TLS ni el proveedor Supabase.
- Chromium local a 1440 y 390 px, con proveedor de sesión y persistencia HTTP simulados: login, alta, recarga, edición, recarga, limpieza de ubicación, cierre de sesión y GET público sin cambios. Sin desbordamiento horizontal a 390 px.
- No se modificaron dependencias, migraciones, credenciales, perfiles reales, fuente pública ni workflows.

## Validación manual con el entorno real

1. Actualizar portfolio-v2 con git fetch origin y git merge --ff-only origin/portfolio-v2; ejecutar npm run verify.
2. Confirmar que el entorno de Express use PORTFOLIO_SOURCE=static mientras se carga contenido. Tener ADMIN_DATABASE_URL, autenticación y origen local ya configurados; no publicar sus valores.
3. Detener los procesos de desarrollo anteriores para liberar 3001 y 5173; iniciar npm run dev y acceder a http://localhost:5173/admin.
4. Ingresar con las credenciales administrativas. Si ya hay un perfil real, editarlo; si está vacío, crearlo con datos propios. No crear perfiles adicionales. Si se informa 409 desde la consulta, revisar la base sin borrar registros automáticamente.
5. Guardar, recargar, comprobar los datos, modificar un campo y volver a guardar. Confirmar tras otra recarga. Copiar el UUID para uso posterior, sin cambiar la fuente pública.
6. Cerrar sesión y recargar /admin: debe solicitar ingreso; verificar las cuatro vistas públicas. La misión se cierra con la confirmación manual antes de 6.3.

## Cierre funcional (19/12/2026)

Gabriel confirmó npm run verify: 355/355 pruebas, 33 archivos, TypeScript y 13 scripts correctos, build 738 ms y auditoría de producción sin hallazgos. Confirmó acceso administrativo, guardado y edición del perfil con el mismo identificador, persistencia tras recarga, solicitud de credenciales tras logout y portfolio público sin cambios. No constituye autorización de despliegue público; se mantienen los pendientes de seguridad.
