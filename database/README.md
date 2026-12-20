# Persistencia del portfolio

Estado: 15/12/2026. PostgreSQL 17 en Supabase, proyecto Porfolio-React. Esquema aplicado como esquema_inicial_portfolio; fuente versionada: [001_esquema_inicial.sql](migrations/001_esquema_inicial.sql), commit 021de93. No contiene datos iniciales.

## Modelo
```mermaid
erDiagram
 perfiles ||--o{ proyectos : posee
 perfiles ||--o{ habilidades : posee
 perfiles ||--o{ experiencias : posee
 perfiles ||--o{ educacion : posee
 perfiles ||--o{ redes_sociales : posee
 categorias_tecnologias ||--o{ tecnologias : clasifica
 tecnologias ||--o{ habilidades : referencia
 proyectos ||--o{ proyecto_tecnologia : incluye
 tecnologias ||--o{ proyecto_tecnologia : referencia
```
| Tabla | Contenido y reglas |
|---|---|
| perfiles | Nombre, título, descripción y email obligatorios; ubicación y foto opcionales. |
| categorias_tecnologias | Nombre único ignorando mayúsculas y espacios extremos; descripción y orden. |
| tecnologias | Categoría obligatoria, nombre único normalizado, descripción, icono y sitio web. |
| proyectos | Perfil, título y slug obligatorios; descripción corta obligatoria al publicar; detalle, problema, solución, rol, enlaces, imagen y fechas opcionales. Estado Planificado/En desarrollo/Finalizado independiente de publicado y destacado. |
| habilidades | Perfil y tecnología únicos como pareja; nivel Básico/Intermedio/Avanzado/Experto, descripción, visibilidad y orden. |
| experiencias | Perfil, organización, puesto, fecha inicial, fecha final opcional, descripción, visibilidad y orden. |
| educacion | Perfil, institución, título, fecha inicial, fecha final opcional, estado En curso/Finalizado/Interrumpido, descripción, visibilidad y orden. |
| redes_sociales | Perfil, plataforma, URL, icono, visibilidad y orden; URL única por perfil. |
| proyecto_tecnologia | PK compuesta proyecto_id/tecnologia_id; orden. |

UUID en entidades; timestamps con zona horaria en todas las tablas. Trigger BEFORE UPDATE asigna now() a updated_at. Fechas DATE sin inventar precisión; revisar representación de años si se necesita. Las FK restringen borrado salvo relaciones proyecto_tecnologia al borrar proyecto (CASCADE). Índices de FK, nombres normalizados y proyectos publicados. El SQL es el diccionario normativo de columnas y restricciones.

## Operación
- Migración inicial no idempotente: ejecutar una sola vez en una base Supabase nueva y vacía, con administrador, mediante SQL Editor o integración de Supabase. No repetir en el proyecto actual. Mantener migraciones posteriores numeradas, sin reescribir las aplicadas. Registrar commit, entorno, fecha y resultado.
- Las tablas tienen RLS y revocación de permisos a PUBLIC, anon, authenticated y service_role. Existe el rol limitado portfolio_app (migración 002); LOGIN activado localmente por el usuario, con SELECT y políticas RLS de lectura según migración 003, sin permisos de escritura sobre las nueve tablas. No abrir permisos para solucionar errores de conexión.
- No migrar fixtures estáticos: decisión del usuario. Mantener fallback actual hasta etapa 4; datos reales se cargarán desde administración.
- Prueba [001_integridad.sql](tests/001_integridad.sql): ejecutar como administrador en desarrollo, mediante SQL Editor o integración. El bloque PL/pgSQL revierte fixtures mediante excepción controlada; cualquier fallo inesperado aborta. Esperar OK: integridad, trigger, cascada, RLS y permisos; fixtures revertidos. No ejecutar como migración.
- Alternativa PowerShell si psql está instalado: configurar PGHOST, PGPORT, PGDATABASE, PGUSER y PGSSLMODE=require con valores de Connect del proyecto de desarrollo, sin guardar contraseña en Git; psql solicita contraseña cuando corresponda.
```powershell
psql -X -v ON_ERROR_STOP=1 -f database/tests/001_integridad.sql
```
- Validación 15/12/2026: 9 tablas vacías, 9 triggers, 49 restricciones (9 PK, 9 FK, 28 CHECK, 3 UNIQUE; índices únicos independientes aparte); 16 escenarios SQL agrupados aprobados, conteo posterior cero. Asesor seguridad: 9 avisos INFO RLS sin políticas esperados. Permisos comprobados por catálogo, no HTTP. Trigger probado funcionalmente en proyectos. Local: 31 Vitest, typecheck y build correctos según terminal del usuario.

## Respaldo y recuperación
Git conserva estructura y pruebas, no datos. La descripción siguiente corresponde al estado inicial del 15/12/2026. Para el ensayo posterior y el procedimiento vigente, consultar [Respaldo y recuperación](respaldo-restauracion.md). Antes de introducir datos reales, configurar respaldo lógico cifrado fuera del repo, con acceso restringido. Propuesta: semanal y antes de migraciones; conservar cuatro semanales, revisar frecuencia según uso. Con pg_dump/pg_restore compatibles con PostgreSQL 17 y conexión directa o session pooler de Connect (no transaction pooler), verificar destino antes de ejecutar. Usar credenciales de respaldo autorizadas, no las del frontend.
```powershell
pg_dump --format=custom --schema=public --no-owner --no-privileges --file="$HOME/portfolio-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
pg_restore --list <archivo.dump>
```
El comando usa variables PG* de la sesión; sustituir el marcador de archivo por ruta real. El dump excluye otros esquemas, Auth, Storage y permisos; no es respaldo integral de Supabase. Guardar cifrado y no subir a Git. Restaurar primero en entorno aislado vacío con pg_restore --exit-on-error --no-owner --no-privileges, revisar objetos y reaplicar permisos explícitos del esquema antes de habilitar acceso. No restaurar sobre producción ni usar --clean sin plan. Verificar conteos, restricciones, RLS y pruebas adaptadas al estado de permisos. Estado inicial: ensayo pendiente. Actualización 6.6.2c: respaldo y restauración adaptada local validados; ver procedimiento enlazado. Recuperación integral de Supabase y copia externa pendientes.

## Pendientes
Panel de Supabase mostraba GitHub GabrielSilva-A/Porfolio-flask, distinto del repo de trabajo portfolio-react. Revisar integración y desactivar automatismos incorrectos antes de vincular la rama adecuada; no se modificó la integración. No confundir rama main de Supabase con rama Git. Conexión PostgreSQL desde el script Node.js y rol mínimo validados; integración de repositorios Express, autenticación de administradores y prueba HTTP pendientes. Certificados, CV y almacenamiento de objetos fuera del esquema inicial.

## Conexión local PostgreSQL — misión 4.1
- Node.js 24, pg 8.23.1; pool bajo demanda en server/config/database.js, máximo inicial 5, timeout conexión 5000 ms e inactividad 30000 ms.
- Copiar los nombres de variables de .env.example al .env local sin sobrescribir SMTP. Usar URI Session pooler de Connect con usuario portfolio_app.<project-ref> y contraseña propia codificada para URI. No incluir parámetros de consulta en la URI.
- Descargar la CA oficial desde Database Settings / SSL Configuration del proyecto, guardar como .env.supabase-ca.crt y configurar DATABASE_CA_FILE=./.env.supabase-ca.crt. No desactivar rejectUnauthorized. Los dos archivos están excluidos de Git; verificar con git check-ignore y git ls-files.
- Diagnóstico: TCP 5432 correcto; SELF_SIGNED_CERT_IN_CHAIN persistió con --use-system-ca y se resolvió con la CA oficial. No se cambió la contraseña ni se concedieron permisos para resolver TLS.
```powershell
node --env-file=.env server/scripts/checkDatabase.js
npm test
npm run build
```
- Validación local 16/12/2026: PostgreSQL OK: portfolio_app (SELECT 1 y current_user); 39/39 pruebas Vitest, 6 archivos, typecheck correcto, build Vite 178 ms. Evidencia: terminal del usuario. Las ocho pruebas nuevas validan configuración, no sustituyen pruebas de integración SQL. Express sigue usando el repositorio estático. Permisos de lectura y RLS validados en misión 4.2; no habilitar escrituras públicas.

## Permisos y visibilidad — misión 4.2
- Migración [003_politicas_lectura.sql](migrations/003_politicas_lectura.sql), commit 56f8b10, aplicada en Supabase. SELECT limitado a portfolio_app; proyectos publicados, entidades visibles y relaciones de proyectos publicados. Catálogo y perfiles legibles.
- Validación 16/12/2026 desde notebook: checkDatabase.js confirmó portfolio_app; checkDatabasePermissions.js confirmó RLS y SELECT en 9/9 tablas y rechazo 42501 de INSERT, UPDATE, DELETE y TRUNCATE en proyectos. Asesor de seguridad sin avisos tras migración.
- Prueba funcional con 16 fixtures temporales: SELECT sin WHERE devolvió 10 registros, ocultó 6; un proyecto publicado y ninguno privado. Conteos visibles por tabla en orden del modelo: perfiles 1, categorías 1, tecnologías 2, proyectos 1, habilidades 1, experiencias 1, educación 1, redes 1, relaciones 1. Evidencia: terminal del usuario. Los fixtures se confirmaron temporalmente para lectura desde otra conexión y luego se eliminaron por identificadores de prueba; consulta administrativa posterior confirmó cero filas en las nueve tablas.
- La prueba funcional fue manual; no constituye una suite automatizada de visibilidad. No se ampliaron permisos para permitir SET ROLE. Próximo paso: repositorios dinámicos, misión 4.3.

## Repositorio dinámico — misión 4.3
- Implementación: server/repositories/postgresPortfolioRepository.js (b612fc1). Lectura por UUID explícito, parámetros SQL, orden determinista y transacción REPEATABLE READ READ ONLY. Devuelve null si no existe perfil; colecciones vacías si no hay elementos. Alias compatibles con el contrato público actual; redes duplicadas por plataforma conservan la primera según orden e id.
- Pruebas unitarias con mocks (7b17861): cinco escenarios. Validación local 16/12/2026: 44/44 Vitest, siete archivos, typecheck correcto, build Vite 618 ms.
- Integración manual real como portfolio_app: perfil inexistente devolvió null; 17 fixtures temporales permitieron comprobar perfil, proyecto publicado con dos tecnologías ordenadas, habilidad visible, experiencia 2025 - Actualidad, educación 2024 - 2025 y GitHub visible. Se excluyeron los registros privados. Evidencia: terminal del usuario. Limpieza por identificadores y perfil de prueba confirmada mediante consulta administrativa: cero filas en las nueve tablas.
- Repositorio implementado y validado de forma aislada. GET /api/portfolio continúa usando datos estáticos; selección del perfil, activación en Express, manejo HTTP de perfil inexistente y validación visual quedan pendientes de integración. No se migraron datos reales ni se cambiaron permisos. Las pruebas SQL reales fueron manuales, no parte de npm test.

## Servicios y controladores — misión 4.4
- Servicio portfolioService.js selecciona static (predeterminado transitorio) o postgres mediante PORTFOLIO_SOURCE. PORTFOLIO_PROFILE_ID identifica el perfil público en modo postgres. No hay fallback automático ante fallos de DB. npm run server y npm start cargan .env si existe mediante Node.
- GET /api/portfolio conserva el contrato exitoso; 404 para perfil inexistente y 500 genérico ante error de lectura/configuración.
- Validación local 16/12/2026, commit 9f359ee: 51/51 pruebas Vitest en ocho archivos, typecheck correcto y build 677 ms.
- Integración HTTP manual: 404 con base vacía; 200 tras insertar seis fixtures sin reiniciar Express, proyecto publicado con tecnología y borrador excluido; 500 al sustituir temporalmente DATABASE_URL por una conexión local inválida, sin detalles internos ni fallback. Evidencia: terminal del usuario.
- Fixtures eliminados por UUID; consulta administrativa confirma cero filas en las nueve tablas. Sin cambios de esquema o permisos. Restauración local: detener servidor, quitar overrides DATABASE_URL y PORTFOLIO_PROFILE_ID y seleccionar static. Pendiente confirmar restauración en terminal. No se validó aún la interfaz visual ni SMTP real. Las pruebas HTTP reales fueron manuales.

## Repositorios administrativos — misión 4.5 (cerrada 16/12/2026)
- Nueve repositorios internos con proveedor de conexión explícito, SQL parametrizado y campos permitidos. Relaciones proyecto-tecnología con transacción propia y bloqueo de fila. No hay rutas administrativas públicas.
- Migración 004_rol_portfolio_admin.sql (4d1f548): CRUD en nueve tablas con RLS, sin TRUNCATE ni privilegios elevados. LOGIN configurado por el usuario. Pool independiente en server/config/adminDatabase.js, máximo 2, TLS verificado, variables ADMIN_DATABASE_* en .env.example. No compartir credenciales ni usar el pool público como fallback.
- Evidencia local del usuario, commit 37116e7: 141/141 Vitest, 17 archivos, typecheck correcto, build 181 ms. Los scripts reales son independientes de npm test y requieren .env y CA local. Ejecutar solo en desarrollo.
```powershell
node --env-file=.env server/scripts/checkAdminDatabase.js
node --env-file=.env server/scripts/checkDatabasePermissions.js
node --env-file=.env server/scripts/checkAdminRepositories.js
node --env-file=.env server/scripts/checkProjectTechnologyRepository.js
node --env-file=.env server/scripts/checkAdminIntegrity.js
npm test
npm run build
```
- Resultados: permisos administrativos 9/9, CRUD SQL de perfiles/proyectos y rollback; escritura pública bloqueada; ocho repositorios CRUD reales con rollback; relaciones con asociación, orden, reemplazo, rollback por FK, perfil incorrecto y eliminación; limpieza de fixtures confirmada por script; diez restricciones negativas con SAVEPOINT y rollback final.
- El script de relaciones confirma fixtures temporalmente y los elimina por UUID; una interrupción abrupta puede dejar residuos. No se realizó conteo administrativo independiente posterior a esta última serie. Concurrencia real, validación completa de entradas, autenticación, rutas admin, auditoría de otros esquemas y respaldo/restauración siguen pendientes. Alcance actual: un portfolio; multi-tenant aplazado. No se migraron datos reales.


## 4.8 — Integración HTTP (16/12/2026)

Evidencia local reportada por el usuario: e9ddf91, 12 escenarios INT-001 a INT-012 correctos; HTTP 200/404/500, publicación, visibilidad, orden de tecnologías, contrato de respuesta OpenAPI y limpieza. En 10b16c8: 10 scripts con sintaxis correcta, 201/201 pruebas en 19 archivos, typecheck correcto, build 171 ms. En 7678b0b: preparación de recuperación y limpieza desde procesos separados correctas; Test-Path del journal devuelve False.

Desde la raíz, ejecutar `node --env-file=.env server/scripts/checkApiIntegration.js`. Requiere las conexiones portfolio_app y portfolio_admin al proyecto de desarrollo actual. No forma parte de npm test. Crea 17 filas temporales con UUID exclusivos y las elimina verificando ausencia. El journal .env.integration-fixtures.json queda excluido de Git. Para recuperar, detener primero cualquier proceso de integración y ejecutar el mismo comando con --cleanup. --prepare-recovery crea deliberadamente fixtures persistentes para probar la recuperación; ejecutar luego --cleanup. No usar simultáneamente. No se verificaron cierres abruptos reales ni concurrencia; no ejecutar contra producción. SMTP real queda pendiente. El fallo de conexión local es deliberado y no altera Supabase.

## Migración 006 — 20/12/2026
[006_experiencias_tecnologicas.sql](migrations/006_experiencias_tecnologicas.sql) aplicada en Supabase tras respaldo y pruebas locales aisladas. Diez tablas con RLS; nueva tabla vacía, siete restricciones, dos políticas y trigger verificados. Conteos anteriores conservados. Verificadores de ambos roles 10/10, ocho escrituras bloqueadas y CRUD administrativo con rollback. Véase [cierre 6.6.2](../docs/cms-habilidades.md). No repetir migración aplicada.
