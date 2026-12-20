# Misión 6.6 — Experiencias de aprendizaje y aplicación tecnológica

## Decisión aprobada

El reclutador entra a un proyecto, selecciona una tecnología y consulta por qué fue necesaria, cómo se aprendió, cómo se aplicó y qué resultado produjo. No se asignan niveles subjetivos. Una tecnología puede contar historias distintas en distintos proyectos.

## 6.6.1–6.6.2a — Diseño revisado

Reutilizar public.proyecto_tecnologia, cuya PK compuesta (proyecto_id, tecnologia_id) identifica exactamente el contexto de aplicación. No crear habilidad_proyecto ni nuevas claves redundantes. Diseño físico definitivo: tabla dependiente public.experiencias_tecnologicas, descrita en 6.6.2c.

La tabla habilidades y nivel quedan como legado sin modificaciones ni nuevas escrituras administrativas. El contrato público actual y Home.jsx dependen de level; retirar la presentación antigua en una transición explícita, sin inventar niveles ni convertirlos en relatos. Mantener PORTFOLIO_SOURCE=static y datos existentes intactos hasta aprobación de cambios públicos.

## Reglas de operación

- Una historia por asociación proyecto-tecnología. Perfil resuelto por servidor, sin aceptar perfil_id. Solo asociaciones existentes.
- Actualización diferencial de asociaciones: conservar filas y evidencias cuando cambia orden o se agregan tecnologías; eliminar solo ausentes. Proteger asociaciones con cualquier evidencia existente, incluso borrador vacío de eliminación accidental mediante conflicto 409 y borrado explícito previo; definir también protección al borrar proyecto.
- Editar evidencia independientemente del orden y del catálogo. Validar textos, visibilidad, UUID, autenticación, CSRF, no-store, transacciones y rollback. No inventar resultados.
- UI administrativa desde editor de tecnologías del proyecto. Vista pública: tecnología seleccionable y detalle de evidencia disponible; sin evidencia, no mostrar relato ficticio. No exponer proyectos no publicados.
- No cambiar la semántica del GET/PUT existente sin revisar contrato y pruebas.

## Plan

1. 6.6.1–6.6.2a: concepto y diseño revisados (documentados).
2. 6.6.2b: actualización diferencial implementada; 440/440 pruebas locales aprobadas inicialmente; integración PostgreSQL aprobada posteriormente en 6.6.6.
3. 6.6.2c: diseño físico definitivo documentado; respaldo, migración local y remota, pruebas SQL aisladas y verificadores aprobados; cerrada.
4. 6.6.3: contrato OpenAPI administrativo y público (completado).
5. 6.6.4: repositorios, servicios, controladores y rutas (completado).
6. 6.6.5: editor administrativo y vista pública compatible con fuente estática (completado).
7. 6.6.6: pruebas automatizadas, integración, seguridad y validación visual (completado).
8. 6.6.7: documentación y cierre funcional local (completado; pendientes operativos registrados).

Este diseño reemplaza las propuestas anteriores de habilidad por tecnología y habilidad_proyecto. En la etapa de diseño no se ejecutó SQL ni se modificó código funcional. Referencia de regresión: 439 pruebas aprobadas en 6.5. Respaldo/restauración adaptada local validada posteriormente; ver evidencia al final.

## 6.6.2c — Diseño físico definitivo (19/12/2026)

- public.experiencias_tecnologicas: proyecto_id y tecnologia_id UUID NOT NULL, PK compuesta y FK compuesta a proyecto_tecnologia con ON DELETE RESTRICT ON UPDATE RESTRICT. Sin ID adicional ni perfil redundante. Una experiencia por asociación.
- necesidad, aprendizaje, aplicacion, resultado TEXT nullable, máximo 20000 caracteres cada uno; visible BOOLEAN NOT NULL DEFAULT false; created_at y updated_at timestamptz NOT NULL DEFAULT now(), trigger de actualización según esquema existente. Borradores parciales permitidos; publicar exige necesidad, aprendizaje y aplicacion no blancos. Resultado opcional.
- RLS habilitada; revocar permisos de PUBLIC, anon, authenticated y service_role. portfolio_admin CRUD con política USING/WITH CHECK; portfolio_app SELECT con política visible AND EXISTS proyecto publicado. Sin funciones SECURITY DEFINER ni acceso directo desde navegador. Mantener política de asociación existente: tecnologías visibles aunque no tengan experiencia pública.
- RESTRICT protege cualquier experiencia existente, incluso borrador vacío. Desvincular tecnología o borrar proyecto con experiencia devuelve 409 y revierte la operación completa. Eliminar explícitamente la experiencia con confirmación permite luego desvincular o borrar. No borrar tecnología del catálogo al eliminar experiencia.
- Publicar proyecto no publica automáticamente experiencias. Despublicarlo oculta todas; volver a publicarlo restaura visibilidad de las experiencias marcadas visibles. No copiar relatos entre proyectos automáticamente.
- Validar pertenencia al perfil único en servidor, usar bloqueo y transacción compatibles con operaciones de proyectos/asociaciones. No cambiar contrato actual de asociaciones.
- Antes de aplicar migración: comprobar entorno de desarrollo, respaldo recuperable y permisos. Pruebas aisladas: PK/FK, límites, publicación incompleta, RLS con roles reales, ausencia de permisos directos, reordenamiento, conflicto al eliminar asociación/proyecto, rollback y limpieza. Actualizar verificadores de permisos y fixtures; mantener modo estático.
- Evidencia local 6.6.2b: 36 archivos, 440 pruebas, typecheck, 13 scripts, build 229 ms, cero vulnerabilidades de producción. Commits 6f30826, 323eaeb, ce241e2. No se ha ejecutado el script real de conservación ni aplicado migración. El diseño no altera la tabla legado habilidades.

## Evidencia 6.6.2c — validación local

- [Procedimiento de respaldo y restauración](../database/respaldo-restauracion.md): respaldo del esquema public, SHA-256, restauración adaptada PostgreSQL 18, ACL reconstruida, BitLocker activo.
- Migración 006 local y pruebas SQL 002/003 aprobadas con ROLLBACK de fixtures. Correcciones de prueba: 741cbdc y 7415637.
- Contrato 409 y traductor SQLSTATE 23503/23001; cuatro pruebas HTTP nuevas. Commit 630b1cf: 444/444 pruebas, 36 archivos, typecheck, 13 scripts, build 164 ms, cero vulnerabilidades de producción.
- Estado al finalizar la validación local: migración remota aún pendiente.

## Cierre 6.6.2 — 20/12/2026
- Respaldo pre006 de 44.654 bytes, 93 entradas TOC, SHA-256 verificado y SQL equivalente al respaldo restaurado previamente (excluidas claves restrict/unrestrict). No se restauró físicamente el nuevo archivo. BitLocker activo en D; copia externa y recuperación integral pendientes.
- Migración 006 aplicada en Supabase con autorización; 10 tablas con RLS, nueva tabla vacía, siete restricciones, dos políticas y trigger verificados. Conteos previos conservados (7 filas). Roles públicos directos sin privilegios sobre la nueva tabla.
- Verificadores actualizados en 8416c7e y eaf5f20. Terminal: conexión correcta, permisos 10/10 por rol, ocho escrituras bloqueadas, CRUD administrativo con rollback, 444/444 pruebas en 36 archivos (4,64 s), typecheck, 13 scripts, build 158 ms y cero vulnerabilidades de producción.
- Asesor de seguridad: protección de contraseñas filtradas deshabilitada; no modificada. Pruebas funcionales SQL 002/003 realizadas localmente, no en remoto. Concurrencia e integración real diferencial pendientes; ampliar fixtures al implementar API. PORTFOLIO_SOURCE sigue static; sin activación pública ni nuevas dependencias.
- Siguiente: 6.6.3, contrato OpenAPI administrativo y público.

## 6.6.3 — Contrato OpenAPI (20/12/2026)
- GET, PUT y DELETE /api/admin/projects/{id}/technologies/{technologyId}/experience. UUID de proyecto y tecnología; perfil resuelto por servidor. GET 200 o 404 si no existe; PUT 200 tanto al crear como reemplazar; DELETE 204 o 404, cuerpo JSON vacío. PUT exige los cinco campos (cuatro textos anulables y visible booleano), no admite campos adicionales, NUL ni textos mayores a 20000 caracteres. Publicación requiere tres textos no blancos; resultado opcional en contenido, clave requerida en PUT. No se crean asociaciones implícitamente. Última escritura confirmada prevalece; sin reintentos automáticos.
- Sesión, CSRF en mutaciones, no-store, errores genéricos, 409 por perfil ambiguo/integridad/concurrencia. Borrado de experiencia no modifica catálogo ni asociación.
- GET /api/portfolio conserva technologies y agrega technologyExperiences opcional por proyecto; cada elemento contiene technology (nombre exacto del catálogo en technologies), necesidad, aprendizaje, aplicacion y resultado. Orden de asociación, solo relatos visibles de proyectos publicados; array vacío en PostgreSQL, campo omitible en fuente estática. No exponer IDs internos ni borradores. No retirar skills legado ni activar fuente dinámica.
- Contrato versionado en postman/specs/openapi.json, commit 10a6340. Implementación y pruebas HTTP pendientes. Validación local de regresión pendiente; no se ejecutaron solicitudes reales ni se modificó Supabase.

## 6.6.4–6.6.5 — Implementación
- Repositorio, servicio transaccional, controlador y rutas administrativas implementados; validación de UUID, cuerpo, perfil único, sesión y CSRF. Bloqueos compatibles con proyectos y asociaciones, timeout de 5 s y traducción de conflictos.
- Repositorio público PostgreSQL agrega technologyExperiences sin alterar technologies. Editor administrativo desde asociación guardada; borradores, publicación, confirmación de borrado y protección ante cambios pendientes. Tarjeta pública con selección de tecnología, relato desplegable y resultado opcional; TypeScript valida la estructura y pertenencia al catálogo.
- Validación manual administrativa y estilos confirmados por Gabriel; commits de estilo 7bb0725 y 4de450f. Vista pública 6813771, f070f26 y 959c9dd. Pruebas frontend f119cdd y 36600a1.

## 6.6.6 — Evidencias de pruebas
- 6.6.6.1 (df5399a): script checkTechnologyExperienceRepository.js, PostgreSQL local portfolio_restore_test; creación, lectura, aislamiento por perfil, reordenamiento, protección de desvinculación, borrado explícito y ROLLBACK confirmados por terminal.
- 6.6.6.2 (a2f4c34): checkTechnologyExperienceHttp.js, Supertest con sesión simulada y servicios/SQL reales, respuestas OpenAPI, 401/403/422/404/200/409/204, lectura pública por repositorio con rol portfolio_app y limpieza de fixtures confirmada.
- 6.6.6.3 (a64ea80): nueve mensajes OK en terminal, incluyendo despublicación/republicación, visibilidad individual, escrituras concurrentes, timeout de bloqueo, protección de asociación y limpieza. Último npm run verify documentado: 511/511 pruebas, 38 archivos, typecheck, 15 scripts, build 168 ms, cero vulnerabilidades detectadas por auditoría de producción.
- 6.6.6.4 (a131e38): previewTechnologyExperiences.js sirve el build en loopback, obtiene datos ficticios desde el repositorio y servicio públicos con rol portfolio_app, adapta los límites transaccionales a una transacción externa y expone un endpoint de prueba aislado. Gabriel confirmó las diez verificaciones visuales (Inicio/Proyectos, selección, contenido, ausencia de resultado opcional, borrador oculto, cierre, responsive y teclado). No se recibió salida de terminal de este último commit ni confirmación explícita del ROLLBACK de la vista.

## 6.6.7 — Cierre funcional local (20/12/2026)
- Alcance funcional implementado y validaciones locales confirmadas. No equivale a autorización de despliegue.
- Pendientes para 6.10/6.11 y cierre operativo: endpoint público habitual con PostgreSQL y sesión real en recorrido integral, regresión final, confirmación de cierre/rollback de preview y verificación del último commit, limpieza de cualquier dato manual de prueba solo con autorización, transición explícita de skills legado y activación de fuente dinámica. Mantener PORTFOLIO_SOURCE=static.
- Mantener pendientes de respaldo externo/recuperación integral y protección de contraseñas filtradas. Sin nuevas dependencias ni GitHub Actions. Siguiente módulo: 6.7 experiencia profesional.

## Confirmación posterior al cierre
Gabriel confirmó ROLLBACK ejecutado y eliminación de PGPASSWORD. En commit 5c75fa1: 511/511 pruebas, 38 archivos, 16 scripts, typecheck correcto, build 219 ms, auditoría de producción sin vulnerabilidades detectadas y git status --short sin salida. Se resuelven los pendientes de rollback y verificación del último commit; restantes pendientes operativos se mantienen.
