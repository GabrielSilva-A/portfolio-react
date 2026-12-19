# Misión 6.5 — Asociación proyecto-tecnología

## 6.5.1 — Reglas de negocio

Reutilizar public.proyecto_tecnologia, projectTechnologyRepository.js y el validador projectTechnology. El esquema versionado tiene PK compuesta (proyecto_id, tecnologia_id), orden no negativo, FK de proyecto con CASCADE y FK de tecnología con RESTRICT. No requiere migración según el esquema versionado.

- Resolver perfil único en servidor; rechazar ausencia (404) o ambigüedad (409). Verificar pertenencia del proyecto incluso si no tiene asociaciones. Nunca aceptar perfil_id del cliente.
- GET /api/admin/projects/{id}/technologies devuelve las asociaciones ordenadas por orden y tecnologia_id; proyecto existente sin asociaciones devuelve lista vacía.
- PUT en la misma ruta reemplaza el conjunto completo con {technologyIds: [UUID,...]}; una lista vacía desvincula todas las tecnologías sin eliminarlas del catálogo. Orden de entrada define orden desde cero. Rechazar duplicados incluso con distinta capitalización, UUID inválidos y campos desconocidos (422). Límite propuesto: 100 asociaciones por proyecto, validado antes de escribir.
- Tecnología inexistente: conflicto 409; no modificar asociaciones anteriores. La FK es defensa final ante eliminación concurrente. Proyecto inexistente o ajeno: 404.
- Reemplazo atómico en una sola transacción; mantener resolución de perfil estable, bloquear proyecto antes de modificar asociaciones, coordinar con el servicio de proyectos y evitar transacciones anidadas. Revisar adaptación del repositorio existente, que actualmente abre su propia transacción. Timeout de bloqueo 5s, rollback ante fallo y sin reintentos automáticos.
- PUT repetido con la misma lista conserva el conjunto y orden lógico; no se promete conservar timestamps si se reconstruyen filas. Escrituras concurrentes serializadas; última escritura confirmada prevalece, sin control optimista en este MVP.
- Autenticación, CSRF, JSON y errores seguros; respuesta 200 con asociaciones persistidas. Interfaz con selección desde catálogo, orden explícito, confirmación al quitar todas y recarga ante resultado incierto. No crear tecnologías implícitamente.
- Mantener PORTFOLIO_SOURCE=static. No modificar datos reales ni activar publicación.

## Pruebas previstas

Lectura vacía y ordenada, reemplazo, lista vacía, duplicados, UUID inválido, límite, tecnología inexistente, rollback, proyecto ajeno/inexistente, perfil ausente/ambiguo, autenticación y CSRF; concurrencia real en pruebas integrales. Validación manual con proyecto de prueba y tecnologías existentes o temporales.

## Seguimiento

6.5.1–6.5.7 cerradas funcionalmente el 19/12/2026. Contrato GET/PUT, límite de 100, reemplazo transaccional y última escritura confirmada implementados. Interfaz y estilos aprobados por Gabriel.

## Evidencia de cierre

- npm run verify: 36 archivos, 439 pruebas aprobadas, TypeScript y sintaxis de 13 scripts correctos; build Vite de 45 módulos en 265 ms; auditoría de producción sin vulnerabilidades. Resultado local aportado por Gabriel tras los cambios visuales (4ac6325).
- Validación manual: creación del proyecto temporal, acceso al editor, catálogo, guardado y recuperación, cambio y persistencia del orden, desvinculación individual y total, conservación del catálogo, eliminación del proyecto temporal y portfolio público sin cambios (11 verificaciones confirmadas).
- Concurrencia y rollback sobre PostgreSQL real quedan para las pruebas integrales de 6.11; las pruebas automatizadas de este módulo usan dependencias simuladas. No se autoriza despliegue ni activación de la fuente dinámica.
