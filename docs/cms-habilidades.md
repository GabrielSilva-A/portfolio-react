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

## 6.6.2 — Diseño físico y transición (6.6.2a)

Inventario confirmado: Home.jsx invoca skill.level.toLowerCase() y muestra el nivel; OpenAPI Skill requiere level string; postgresPortfolioRepository.js selecciona h.nivel; integrationFixtures.js inserta niveles; adminSkillRepository.test.js verifica SQL con nivel. database/README.md documenta migraciones numeradas y respaldo/restauración pendiente. No cambiar nivel a NULL mientras el consumidor público dinámico espere string sin adaptar su contrato.

### Integridad propuesta

habilidad_proyecto: id UUID PK; habilidad_id, proyecto_id, perfil_id, tecnologia_id UUID NOT NULL; problema, aprendizaje, aplicacion TEXT NOT NULL no blancos (máximo 20000 caracteres cada uno); resultado TEXT nullable (máximo 20000); visible boolean DEFAULT false; orden integer DEFAULT 0 no negativo; created_at y updated_at timestamptz. UNIQUE(habilidad_id, proyecto_id). El perfil y tecnología redundantes se derivan en servidor y quedan protegidos por FK compuestas, no se aceptan del cliente.

- UNIQUE(id, perfil_id, tecnologia_id) en habilidades y UNIQUE(id, perfil_id) en proyectos como claves referenciables.
- FK (habilidad_id, perfil_id, tecnologia_id) a habilidades; FK (proyecto_id, perfil_id) a proyectos; FK (proyecto_id, tecnologia_id) a proyecto_tecnologia. ON DELETE RESTRICT y ON UPDATE RESTRICT. Índices de columnas FK según consultas y borrados. Evitar cambios de tecnología de habilidad con evidencia hasta desvincularla explícitamente.
- RLS habilitada; revocar PUBLIC, anon, authenticated, service_role según patrón existente; portfolio_admin CRUD, portfolio_app SELECT únicamente con política que compruebe evidencia visible, habilidad visible y proyecto publicado. Sin acceso directo desde navegador.
- El repositorio de asociaciones de 6.5 actualmente borra todas las filas y reinserta incluso si solo cambia el orden. Con FK RESTRICT esto fallaría cuando una evidencia referencia una asociación conservada. Antes de introducir FK, cambiar a DELETE solo de ausentes + INSERT ON CONFLICT DO UPDATE de orden para conservadas, en la misma transacción y con pruebas de regresión. Eliminar asociación referenciada debe devolver 409 y rollback, sin perder evidencia. Mantener contrato GET/PUT y orden.
- Transición: primero preparar compatibilidad del repositorio público, contrato y Home para aceptar habilidades sin nivel sin mostrar calificaciones inventadas; conservar el modo estático sin cambios visuales hasta fase pública. Después permitir nivel NULL conservando datos antiguos, incorporar tabla de evidencias y adaptar CRUD. Retirada física del nivel solo tras comprobar consumidores y respaldo; no convertir etiquetas antiguas en evidencias ficticias.

### Secuencia de implementación

6.6.2a diseño documentado; 6.6.2b adaptación diferencial de asociaciones con pruebas; 6.6.2c compatibilidad de lectura pública; 6.6.2d migración aditiva y pruebas SQL aisladas; 6.6.2e verificación de permisos y esquema. Antes de aplicar migración al entorno real, verificar proyecto correcto, respaldo recuperable y estado actual. No se ha aplicado SQL ni cambiado código funcional en este paso. El cierre operativo de respaldo/restauración sigue pendiente.
