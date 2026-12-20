# Portfolio V2 — Roadmap
Fecha: 12/12/2026. Estimaciones orientativas, sin incluir estudio adicional. Total: 50–79 horas.
| Etapa | Horas | Estado |
|---|---:|---|
| 1 Preparación | 2–3 | En curso |
| 2 Arquitectura | 4–6 | Implementada; revisión visual final pendiente |
| 3 Persistencia | 5–8 | Esquema y pruebas completos; cierre operativo pendiente |
| 4 Backend | 6–9 | Completa: 4.1–4.10 |
| 5 Seguridad | 4–6 | Cerrada funcionalmente; pendientes de producción |
| 6 Administración | 8–12 | En curso (6.7 cerrada funcionalmente) |
| 7 Multimedia | 3–5 | Pendiente |
| 8 Portfolio público | 6–10 | Pendiente |
| 9 Calidad | 5–8 | Pendiente |
| 10 Infraestructura | 4–7 | Pendiente |
| 11 Observabilidad | 3–5 | Pendiente |

## 1. Preparación
- [x] 1.1 Rama portfolio-v2.
- [x] 1.2 Auditoría y actualización incremental de dependencias.
- [ ] 1.3 Validación: build y GET directo/proxy confirmados; regresión visual y SMTP pendientes.
- [ ] 1.4 Requerimientos: documento elaborado, validar alcance.
- [ ] 1.5 Documentación técnica: revisar documentos iniciales.
- [ ] 1.6 Entorno: gitignore aplicado; .env.example y paridad de runtime pendientes. NVM opcional, aplazado.
- [ ] 1.7 Cierre: registrar pendientes, verificar rama limpia y baseline.
Salida: base reproducible, alcance y deuda documentados.
## 2. Reestructuración arquitectónica
- [x] Extraer el acceso a los datos estáticos de GET /api/portfolio y verificar CA-10 en Express y Vite.

- [x] Separar App.jsx en páginas y componentes compartidos.

- [x] Modularizar estilos, reintentar la carga y conservar el borrador ante errores de contacto.

- [x] Incorporar TypeScript estricto en proyectos y tarjetas con verificación previa a Vitest.

- [x] Separar controlador y servicio de contacto (788a596).
- [x] Centralizar errores HTTP mediante middleware (d397116).
- [x] npm test y npm run build correctos localmente según Gabriel, 15/12/2026, en ambos commits.
- [x] CI automático retirado en portfolio-v2; ejecución manual conservada.
- [ ] Recorrido visual final y SMTP real pendientes; no declarar CA-10 íntegramente validado.
Salida: mismas rutas, apariencia y contrato HTTP, sin introducir base de datos.
Aprendizaje: cohesión, acoplamiento, Repository y separación de responsabilidades.
## 3. Diseño y persistencia
- [x] 3.1–3.5 Entidades, modelo lógico, normalización, alternativas y decisión PostgreSQL/Supabase ([ADR-002](decisiones/ADR-002.md)).
- [x] 3.6 Esquema inicial aplicado y versionado (021de93).
- [x] 3.7 Datos ficticios no migrados por decisión del usuario; sin seed.
- [x] 3.8 Pruebas SQL: 16 escenarios agrupados aprobados, nueve tablas vacías después (f7df7df). 31 tests Vitest, typecheck y build exitosos según terminal del 15/12/2026.
- [x] 3.9 Documentación de modelo, migraciones, pruebas y estrategia de respaldo ([README](../database/README.md)).
- [ ] Cierre operativo: revisar vinculación GitHub de Supabase y ensayar respaldo/restauración antes de datos reales.
Salida: esquema reproducible, vacío y validado; recuperación operativa pendiente. No conectar Express hasta etapa 4.
## 4. Backend dinámico
Conexión, repositorios dinámicos, servicios, CRUD, validación, estados HTTP, OpenAPI, pruebas de API y retirada gradual de datos estáticos. Conservar GET /api/portfolio. Proponer recursos específicos y rutas admin; no exponer escrituras antes de etapa 5.
- [x] 4.1 Conexión PostgreSQL.
- [x] 4.2 Variables y permisos públicos.
- [x] 4.3 Repositorio dinámico.
- [x] 4.4 Servicios y controladores; HTTP real validado.
- [x] 4.5 CRUD interno, pool administrativo y pruebas reales (141 tests, nueve repositorios, diez restricciones; 16/12/2026). Ver [evidencia](../database/README.md).
- [x] 4.6 Validaciones y errores: 191 pruebas aprobadas; integración administrativa diferida a etapa 5/6. Ver [validación](validacion.md).
- [x] 4.7 OpenAPI: contrato público, 10 pruebas HTTP y lint Redocly sin errores (una advertencia localhost). Ver [OpenAPI](openapi.md).
- [x] 4.8 Pruebas de integración API: 12 escenarios reales, limpieza y recuperación verificadas. Ver database/README.md.
- [x] 4.9 Transición gradual validada: 205 pruebas, 12 escenarios de integración, build y cuatro vistas en modo estático. Activación real y retirada física diferidas. Ver [transición](transicion-datos.md).
- [x] 4.10 Validación y documentación final: 205 pruebas, 12 escenarios reales, build, auditorías sin vulnerabilidades reportadas y permisos revalidados el 16/12/2026. Ver [cierre](cierre-backend.md).
Salida: consultas persistentes y contratos verificados.
## 5. Autenticación y seguridad
Evaluar proveedor o implementación propia; login/logout, identidad administrativa, sesiones, autorización backend, guards frontend, permisos DB, protección de contacto y pruebas negativas. Sin registro público.
Salida: acceso no autorizado rechazado y borradores protegidos.
## 6. Panel administrativo
Layout, dashboard, formularios, CRUD de perfil/proyectos/tecnologías/habilidades/experiencia/educación, relaciones, borradores y publicación; confirmaciones y errores. Orden, destacados y preview según prioridad.
Salida: publicar un proyecto sin modificar código ni desplegar. RF-11 a RF-18 y RF-21/22.
- [x] 6.1 Arquitectura administrativa definida.
- [x] 6.2 Perfil personal implementado y validado con el entorno real ([evidencia](cms-perfil.md)).
- [x] 6.3 Catálogo: 389 pruebas aprobadas, build, auditoría sin vulnerabilidades y validación manual confirmada por Gabriel el 19/12/2026 (da7ebed).
- [x] 6.4 Proyectos: 415 pruebas aprobadas, build, auditoría y 10 verificaciones manuales confirmadas el 19/12/2026 ([evidencia](cms-proyectos.md), 9424d9b).
- [x] 6.5 Asociaciones: 439 pruebas aprobadas, 11 verificaciones manuales, estilos aprobados, build y auditoría de producción correctos el 19/12/2026 ([evidencia](cms-proyecto-tecnologias.md)).
- [x] 6.6 Experiencias de aprendizaje y aplicación tecnológica: cierre funcional local, 511 pruebas y diez validaciones visuales confirmadas; pendientes de cierre operativo y publicación registrados en [diseño y evidencia](cms-habilidades.md).
- [x] 6.7 Experiencia profesional: cierre funcional, 577 pruebas, integración PostgreSQL local, siete comprobaciones visuales y diez funcionales confirmadas; pendientes registrados en [evidencia](cms-experiencia.md).
- [ ] 6.8–6.11 Módulos restantes y publicación; consultar [seguimiento](arquitectura-cms.md).
## 7. Multimedia
Evaluar almacenamiento de objetos, carga y galerías, certificados, CV, límites de tipo/tamaño, permisos y eliminación consistente.
Salida: archivos accesibles según permisos y referencias válidas.
## 8. Portfolio público
Identidad, home, catálogo, detalle de casos, filtros, timeline, responsive, accesibilidad, SEO y estados de carga/error/vacío.
Salida: presentación profesional y navegación verificadas. RF-01 a RF-10 según alcance.
## 9. Calidad
Pruebas desde las primeras etapas; consolidar unitarias, integración, API y E2E; escenarios de permisos, publicación, errores, accesibilidad y rendimiento. Evaluar Vitest, Supertest, React Testing Library, Postman y Playwright.
Salida: criterios CA-01 a CA-10 verificados y regresiones documentadas.
## 10. Infraestructura
Entornos, variables, procesos, redes, evaluar Docker/Compose, CI/CD, HTTPS, dominio, Render/Pages y rollback. Alinear runtime antes de publicar.
Salida: despliegue reproducible y recuperación ensayada.
## 11. Observabilidad y mantenimiento
Logs estructurados sin secretos, health endpoint, fallos de DB, monitoreo, backups/restauración, procedimientos y revisión de arquitectura.
Salida: diagnóstico y recuperación documentados.
## Método
Problema → concepto → alternativas → decisión → implementación → pruebas → reflexión → commit. Revisar estimaciones al cerrar cada etapa. Multimedia avanzada y mejoras de presentación no bloquean el MVP.
