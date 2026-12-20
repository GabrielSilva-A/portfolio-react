# Misión 6.6 — Experiencias de aprendizaje y aplicación tecnológica

## Decisión aprobada

El reclutador entra a un proyecto, selecciona una tecnología y consulta por qué fue necesaria, cómo se aprendió, cómo se aplicó y qué resultado produjo. No se asignan niveles subjetivos. Una tecnología puede contar historias distintas en distintos proyectos.

## 6.6.1–6.6.2a — Diseño revisado

Reutilizar public.proyecto_tecnologia, cuya PK compuesta (proyecto_id, tecnologia_id) identifica exactamente el contexto de aplicación. No crear habilidad_proyecto ni nuevas claves redundantes. Propuesta física: agregar necesidad, aprendizaje, aplicacion y resultado (TEXT nullable, máximo 20000 caracteres cada uno); evidencia_visible BOOLEAN NOT NULL DEFAULT false. Permitir borradores parciales; para hacer visible una evidencia exigir necesidad, aprendizaje y aplicacion no blancos. Resultado opcional. Conservar orden y timestamps existentes. La evidencia pública requiere proyecto publicado y evidencia_visible; no exponer texto de borradores ni siquiera en respuestas de proyectos publicados. Revisar permisos de columna y política de lectura existente: el rol portfolio_app tiene SELECT sobre asociaciones de proyectos publicados; si se almacenan textos en la misma tabla, una consulta directa podría leer borradores. Resolver antes de migrar mediante separación física de evidencia con PK/FK compuesta o permisos de columna y acceso seguro a evidencia publicada. Preferir tabla dependiente si es necesario para conservar RLS por fila y evitar privilegios adicionales.

La tabla habilidades y nivel quedan como legado sin modificaciones ni nuevas escrituras administrativas. El contrato público actual y Home.jsx dependen de level; retirar la presentación antigua en una transición explícita, sin inventar niveles ni convertirlos en relatos. Mantener PORTFOLIO_SOURCE=static y datos existentes intactos hasta aprobación de cambios públicos.

## Reglas de operación

- Una historia por asociación proyecto-tecnología. Perfil resuelto por servidor, sin aceptar perfil_id. Solo asociaciones existentes.
- Actualización diferencial de asociaciones: conservar filas y evidencias cuando cambia orden o se agregan tecnologías; eliminar solo ausentes. Proteger asociaciones con evidencia no vacía de eliminación accidental mediante conflicto 409 y borrado explícito previo; definir también protección al borrar proyecto.
- Editar evidencia independientemente del orden y del catálogo. Validar textos, visibilidad, UUID, autenticación, CSRF, no-store, transacciones y rollback. No inventar resultados.
- UI administrativa desde editor de tecnologías del proyecto. Vista pública: tecnología seleccionable y detalle de evidencia disponible; sin evidencia, no mostrar relato ficticio. No exponer proyectos no publicados.
- No cambiar la semántica del GET/PUT existente sin revisar contrato y pruebas.

## Plan

1. 6.6.1–6.6.2a: concepto y diseño revisados (documentados).
2. 6.6.2b: actualización diferencial de asociaciones y pruebas de regresión.
3. 6.6.2c: resolver aislamiento de borradores, diseño físico definitivo, respaldo, migración y pruebas SQL aisladas.
4. 6.6.3: contrato OpenAPI administrativo y público.
5. 6.6.4: repositorios, servicios, controladores y rutas.
6. 6.6.5: editor administrativo y vista pública compatible con fuente estática.
7. 6.6.6: pruebas automatizadas y seguridad.
8. 6.6.7: validación funcional y cierre.

Este diseño reemplaza las propuestas anteriores de habilidad por tecnología y habilidad_proyecto. No se ejecutó SQL ni se modificó código funcional. Referencia de regresión: 439 pruebas aprobadas en 6.5. Respaldo/restauración real pendiente antes de migrar.
