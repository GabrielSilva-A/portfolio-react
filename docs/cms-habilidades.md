# Misión 6.6 — Administración de habilidades

## 6.6.1 — Modelo y reglas de negocio

Reutilizar public.habilidades, server/repositories/admin/skillRepository.js y el esquema skill de server/validators/schemas.js. El esquema versionado define UUID, perfil_id y tecnologia_id obligatorios con FK RESTRICT, UNIQUE (perfil_id, tecnologia_id), nivel obligatorio, descripción nullable, visible true y orden 0 por defecto, timestamps y orden no negativo. No se requiere migración según el esquema versionado.

- Resolver perfil único en servidor; ausencia 404, ambigüedad 409. No aceptar perfil_id del navegador. Todas las consultas y mutaciones se limitan al perfil resuelto.
- Crear con tecnologia_id y nivel obligatorios; nivel Básico, Intermedio, Avanzado o Experto. Descripción opcional nullable, máximo 20000 caracteres según validador existente; visible booleano, orden entero 0–2147483647.
- Una habilidad por tecnología y perfil; duplicados y tecnología inexistente producen conflicto 409. FK y restricción única son defensa final.
- Permitir editar tecnología, nivel, descripción, visibilidad y orden; PATCH parcial no vacío. Rechazar campos desconocidos, UUID inválidos y valores incompatibles (422). Habilidad inexistente o ajena: 404.
- Listar por orden, id; eliminar habilidad sin eliminar tecnología ni asociaciones de proyectos. No permitir crear tecnologías implícitamente.
- Propuesta HTTP para 6.6.2: GET/POST /api/admin/skills, PATCH/DELETE /api/admin/skills/{id}; DTO sin perfil_id. Reutilizar autenticación, CSRF, JSON, errores seguros y no-store.
- Mantener perfil estable durante transacciones; seguir estrategia de bloqueo de módulos previos, timeout 5s, rollback y sin reintentos automáticos. Revisar orden de bloqueos antes de implementar.
- UI con selector de catálogo, nivel, descripción, visibilidad, orden y confirmación de eliminación. Reutilizar estilos aprobados en 6.5. Mantener PORTFOLIO_SOURCE=static, sin migrar datos ni activar publicación.

## Pruebas previstas

CRUD, orden, duplicados, tecnología inexistente, edición parcial, visibilidad, campos inválidos, perfil ausente/ambiguo, recurso ajeno/inexistente, autenticación, CSRF, errores seguros y rollback simulado. Validación manual con habilidad temporal, persistencia y catálogo intacto; concurrencia y rollback reales en 6.11.

## Seguimiento

6.6.1 definida. Contrato OpenAPI 6.6.2 pendiente. Las decisiones HTTP y de bloqueo se concretarán antes de implementar rutas.
