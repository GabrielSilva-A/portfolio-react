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
2. 6.6.2b: actualización diferencial implementada; 440/440 pruebas locales aprobadas, integración PostgreSQL pendiente.
3. 6.6.2c: diseño físico definitivo documentado; respaldo, migración local y pruebas SQL aisladas aprobados; migración remota pendiente.
4. 6.6.3: contrato OpenAPI administrativo y público.
5. 6.6.4: repositorios, servicios, controladores y rutas.
6. 6.6.5: editor administrativo y vista pública compatible con fuente estática.
7. 6.6.6: pruebas automatizadas y seguridad.
8. 6.6.7: validación funcional y cierre.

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
- Pendiente: verificar vigencia del respaldo y conexiones, actualizar verificadores de permisos/fixtures según corresponda, aprobación explícita y migración remota. No se aplicó 006 en Supabase; PORTFOLIO_SOURCE permanece static. Pruebas de concurrencia e integración real del repositorio diferencial pendientes.
