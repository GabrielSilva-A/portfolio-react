# 4.10 — Auditoría y cierre del backend dinámico

## Revisión de arquitectura
Express expone GET /api/portfolio y POST /api/contact. No existen rutas administrativas de escritura. Controladores, servicios, validación y repositorios están separados. El repositorio público PostgreSQL usa el pool de lectura; los repositorios administrativos reciben un proveedor explícito. El pool administrativo exige portfolio_admin. TLS verifica certificados. La identidad efectiva de ambos roles se comprueba en pruebas reales. OpenAPI documenta las dos operaciones públicas. React conserva modo Pages y estados de error.

## Verificación reproducible
Desde la raíz, con Node compatible y dependencias instaladas mediante npm ci:
- npm run verify: typecheck, sintaxis de scripts, Vitest, build y auditoría de dependencias de producción (umbral moderado). Se detiene al primer fallo. npm audit requiere acceso al registro; un fallo de red no demuestra vulnerabilidades.
- npm audit: revisión adicional de dependencias de desarrollo.
- npm run verify:integration: integración real contra el proyecto de desarrollo autorizado, con .env y ambas conexiones. Usa fixtures temporales y journal de recuperación. No ejecutar simultáneamente ni en producción.
- Para repetir permisos efectivos, ejecutar node --env-file=.env server/scripts/checkDatabasePermissions.js y node --env-file=.env server/scripts/checkAdminDatabase.js únicamente tras comprobar que ambas URLs apuntan al proyecto de desarrollo y roles previstos. Estos scripts ejecutan transacciones de prueba con rollback.
- Si existe journal pendiente, detener otras pruebas y seguir el procedimiento de database/README.md.

## Evidencia anterior
205 pruebas en 19 archivos, 10 scripts, build 184 ms, 12 escenarios de integración, GET directo/proxy 200 y cuatro vistas correctas en modo estático (16/12/2026). Permisos y CRUD administrativo previamente verificados. OpenAPI lint sin errores, advertencia localhost. Nueva secuencia de cierre validada localmente en dc6809b el 16/12/2026: verify completado, 205/205 pruebas en 19 archivos, typecheck y 10 scripts correctos, build 187 ms (33 módulos), auditoría de producción y auditoría completa con 0 vulnerabilidades reportadas. verify:integration: 12 escenarios aprobados y fixtures eliminados. Revalidación de permisos: nueve tablas con RLS activo para ambos roles, SELECT público y bloqueo efectivo de INSERT/UPDATE/DELETE/TRUNCATE en proyectos; administrador con CRUD y sin TRUNCATE en las nueve tablas, prueba CRUD revertida mediante ROLLBACK. PORTFOLIO_READ esperado en escenarios negativos.

## Deuda y límites
- Seguridad: autenticación, autorización, protección de contacto contra abuso, validación de escrituras administrativas y pruebas negativas antes de exponer CRUD. El pool público no impone el nombre de usuario en buildConfig; verificar identidad efectiva y no usar credenciales privilegiadas.
- Operación: cierre ordenado de pools y servidor, manejo de puerto ocupado, entornos separados, respaldo/restauración y observabilidad pendientes.
- Datos: activación real de PostgreSQL, revisión visual dinámica, multimedia y retirada definitiva de estáticos pendientes. No migrar datos automáticamente.
- SMTP real pendiente; pruebas usan dobles. No se garantiza entrega.
- Pruebas: concurrencia y terminación abrupta no ensayadas; recuperación controlada sí. No usar scripts de fixtures en producción.
- Git: duplicación de FETCH_HEAD sin causa raíz confirmada; usar fast-forward explícito si reaparece.
- CI automático suspendido por decisión del usuario; no se agrega servicio pago.

## Criterio de cierre
Resultados registrados; etapa 4 cerrada en su alcance de backend dinámico transicional. No confundir cierre de backend con autorización para desplegar o exponer escrituras. No se modifican datos reales, esquema ni permisos en esta misión.
