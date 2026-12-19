# Misión 6.4 — Administración de proyectos

## 6.4.1 — Reglas de negocio

Se reutilizan public.proyectos, projectRepository.js y el esquema project de schemas.js. No se requiere una migración según el esquema versionado.

- Resolver el perfil único en el servidor. Sin perfil, rechazar operaciones; con perfiles múltiples, informar conflicto. Nunca aceptar perfil_id del cliente.
- Listar proyectos del perfil, incluidos borradores, ordenados por orden e id. Crear, editar parcialmente y eliminar por UUID dentro del perfil.
- Título obligatorio (150 caracteres), slug obligatorio y único (160 caracteres, minúsculas ASCII, números y guiones). No cambiar automáticamente el slug al editar el título.
- Descripción corta opcional hasta 300 caracteres; obligatoria y no vacía si publicado es true. Descripciones extensas, problema, solución y rol opcionales hasta 20000 caracteres.
- Estado: Planificado, En desarrollo o Finalizado. Estado y publicación son independientes. Por defecto Planificado, publicado false, destacado false, orden 0.
- URLs opcionales HTTP/HTTPS sin credenciales; fechas opcionales ISO YYYY-MM-DD. Si existe fecha final, debe existir inicio y no ser posterior a la fecha final. Validar también el estado resultante de PATCH; las restricciones SQL son la defensa final.
- Orden entero no negativo. Destacado no implica publicación.
- Eliminación explícita con confirmación en interfaz; el esquema elimina asociaciones proyecto_tecnologia por cascada, no las tecnologías. Advertir al usuario antes de eliminar.
- Autorización, CSRF, JSON, campos permitidos y errores seguros según módulos anteriores. DELETE usa cuerpo JSON vacío.
- Mantener PORTFOLIO_SOURCE=static; el indicador publicado no activa la fuente pública. Asociaciones en 6.5, multimedia en fase 7 y activación pública en 6.10/8.
- Probar CRUD, aislamiento por perfil, slug duplicado, fechas, publicación, PATCH parcial, eliminación, permisos y errores. Sin escrituras automáticas sobre datos reales.

## Seguimiento

6.4.1 definida; 6.4.2 contrato OpenAPI pendiente. Decisiones de interfaz y política de eliminación sujetas a revisión antes de habilitar escrituras.
