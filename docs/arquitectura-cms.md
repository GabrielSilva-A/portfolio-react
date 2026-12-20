# Fase 6 — CMS de un único portfolio

## Arquitectura y alcance

React administra contenido a través de Express. Los controladores traducen HTTP, los servicios aplican reglas de negocio y los repositorios existentes realizan consultas parametrizadas con portfolio_admin. No hay acceso directo desde React a PostgreSQL. No se agregan tenants, usuarios ni dependencias.

Todas las rutas /api/admin requieren autorización del servidor; toda mutación requiere además CSRF, JSON y validación de campos permitidos. No confiar en identificadores de perfil aportados por el navegador: resolver el perfil único en servidor. No habilitar escrituras hasta definir su contrato OpenAPI y pruebas negativas. Mantener el portfolio público independiente de la interfaz administrativa.

## Orden de implementación

1. Panel base y navegación; módulos pendientes identificados sin controles de escritura ficticios.
2. Perfil único: definir creación inicial, lectura y edición, resolver identidad de perfil y configuración de publicación.
3. Categorías y tecnologías: unicidad y restricciones de eliminación.
4. Proyectos: borradores, edición, publicación y orden.
5. Asociaciones proyecto-tecnología: reemplazo transaccional.
6. Experiencias de aprendizaje y aplicación tecnológica.
7. Experiencia.
8. Educación.
9. Redes sociales.
10. Visibilidad, publicación y orden.
11. Pruebas integrales, incluyendo permisos, persistencia y lectura pública.

## Criterios por módulo

Contrato OpenAPI antes de rutas; pruebas de autorización, CSRF, validación, conflictos, inexistencia y errores sin datos privados. Probar repositorio y servicio con fixtures aisladas, y verificar persistencia real sin modificar datos de producción. Formularios con estados de carga, error y éxito; no reintentar escrituras automáticamente. Ante sesión vencida, bloquear acciones y solicitar autenticación. No migrar contenido estático automáticamente.

## Límites

El cierre funcional de fase 5 no autoriza despliegue público. Mantener pendientes de seguridad documentados en cierre-autenticacion.md. Validación local con npm run verify; base 302 pruebas. No activar GitHub Actions.

## Seguimiento de la fase 6

| Misión | Módulo | Estado |
|---|---|---|
| 6.1 | Arquitectura administrativa | Definida |
| 6.2 | Perfil personal y estructura base del panel | Cerrada funcionalmente; validación real confirmada ([evidencia](cms-perfil.md)) |
| 6.3 | Categorías y tecnologías | Cerrada funcionalmente: 389 pruebas, build y validación manual confirmados el 19/12/2026 |
| 6.4 | Proyectos | Cerrada funcionalmente: 415 pruebas y 10 verificaciones manuales confirmadas ([evidencia](cms-proyectos.md)) |
| 6.5 | Asociación de tecnologías | Cerrada funcionalmente: 439 pruebas y 11 verificaciones manuales confirmadas ([evidencia](cms-proyecto-tecnologias.md)) |
| 6.6 | Experiencias de aprendizaje y aplicación tecnológica | Cerrada funcionalmente en local: 511 pruebas, integración PostgreSQL y diez validaciones visuales; pendientes operativos registrados ([diseño y evidencia](cms-habilidades.md)) |
| 6.7 | Experiencia profesional | Cerrada funcionalmente: 577 pruebas, integración PostgreSQL local, siete comprobaciones visuales y diez funcionales confirmadas; pendientes transversales y limpieza manual registrados ([evidencia](cms-experiencia.md)) |
| 6.8 | Educación | Pendiente |
| 6.9 | Redes sociales | Pendiente |
| 6.10 | Publicación y visibilidad | Pendiente |
| 6.11 | Pruebas integrales | Pendiente |
