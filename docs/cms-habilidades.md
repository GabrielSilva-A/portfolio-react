# Misión 6.6 — Competencias demostradas

## 6.6.1 — Modelo y reglas de negocio revisados

Decisión aprobada el 19/12/2026: sustituir la autoevaluación Básico/Intermedio/Avanzado/Experto por evidencias de cómo se adquirió y aplicó una habilidad ante una necesidad real. El problema determina las tecnologías necesarias, no al revés.

### Modelo objetivo (propuesta de diseño)

- habilidades: conservar id, perfil_id, tecnologia_id, descripcion (contexto general de aprendizaje), visible, orden y timestamps. Una habilidad por tecnología y perfil. Retirar nivel del modelo objetivo, sin eliminarlo físicamente hasta resolver compatibilidad.
- habilidad_proyecto: nueva entidad de evidencia con id, habilidad_id, proyecto_id, problema, aprendizaje, aplicacion, resultado (opcional si no se dispone de resultado verificable), orden, visible y timestamps. Una evidencia por par habilidad/proyecto como alcance inicial; varias experiencias en distintos proyectos. No inventar métricas ni resultados.
- Vincular únicamente proyectos del mismo perfil y cuya tecnología esté asociada al proyecto; validar esta consistencia también ante cambios concurrentes. Propuesta: FK compuesta a proyecto_tecnologia mediante tecnologia_id redundante controlado y FK compuesta a habilidades; estudiar claves y restricciones antes de migrar. No permitir inconsistencias al desvincular tecnologías.
- Permitir habilidad sin proyecto como borrador/contexto de aprendizaje; no presentar una evidencia de aplicación inexistente. La publicación de evidencia requiere habilidad visible, evidencia visible y proyecto publicado del mismo perfil.
- Eliminar habilidad o proyecto con evidencia: propuesta RESTRICT y desvinculación explícita previa para no perder relatos accidentalmente. No eliminar tecnologías al borrar evidencias. No modificar automáticamente asociaciones de proyectos.
- Resolver perfil único en servidor, no aceptar perfil_id del navegador. Mantener validación de UUID, textos, booleanos, orden, errores seguros, CSRF y no-store.

## 6.6.2 — Análisis de impacto y migración (siguiente)

Inspección inicial del repositorio: 001_esquema_inicial.sql exige nivel NOT NULL con CHECK; skillRepository.js y schemas.js lo requieren; postgresPortfolioRepository.js lee h.nivel AS level; adminSkillRepository.test.js prueba el contrato antiguo. Las migraciones 003 y 004 definen permisos y RLS por tabla; checkDatabasePermissions.js enumera tablas. Revisar también contrato OpenAPI público, datos estáticos, tipos, componentes, fixtures, scripts y pruebas SQL/HTTP antes de modificar.

Estrategia: migración aditiva primero, conservar compatibilidad de lectura pública existente mientras se prepara la transición; definir cómo permitir nuevas habilidades sin inventar un nivel (nullable y adaptación de consumidores o transición coordinada). No rellenar niveles ficticios ni eliminar datos existentes. Versionar migración y rollback, comprobar permisos mínimos y RLS, validar con fixtures aisladas. No aplicar cambios a la base real hasta revisar el plan y respaldo. Mantener PORTFOLIO_SOURCE=static.

## Plan revisado

1. 6.6.1 Concepto y reglas revisadas.
2. 6.6.2 Inventario de dependencias, diseño físico, migración y compatibilidad.
3. 6.6.3 Contratos OpenAPI administrativos y estrategia del contrato público.
4. 6.6.4 Repositorios, servicios, controladores y rutas.
5. 6.6.5 Interfaz de habilidades y evidencias, con estilos existentes.
6. 6.6.6 Pruebas automatizadas, seguridad, integridad y regresión.
7. 6.6.7 Validación funcional real y cierre.

Pendientes de decisión técnica: claves compuestas, política de eliminación, compatibilidad temporal del campo nivel y publicación de habilidades sin evidencia. No se ha ejecutado migración ni cambiado código funcional.
