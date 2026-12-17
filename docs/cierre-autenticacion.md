# Fase 5 — Autenticación y seguridad

## Evidencia de aceptación local (17/12/2026)

- Commit de referencia: 7a8024bbeb8954d26478ec67451236b802458d99.
- npm run verify: 302/302 pruebas, 30 archivos, TypeScript y 13 scripts correctos, build 168 ms, auditoría de producción sin vulnerabilidades detectadas.
- Prueba real del servicio: autenticación Supabase, persistencia PostgreSQL, validación de identidad, revocación local idempotente y respuesta satisfactoria del adaptador remoto.
- Validación manual informada por el usuario: formulario sin sesión, login, recarga autenticada, logout, recarga sin sesión y funcionamiento público.
- Las 13 pruebas HTTP nuevas usan un servicio simulado; no constituyen pruebas de penetración ni de concurrencia real.

## Arquitectura

React consume Express mediante cookie opaca HttpOnly, SameSite Strict, Path /api y Secure en producción. Express valida la identidad con Supabase Auth y persiste sesiones en el esquema privado portfolio_security con rol portfolio_auth. Identificador de sesión hasheado y token del proveedor cifrado. No se almacenan tokens en localStorage. La sesión vence como máximo a las 8 horas o al vencimiento del token, con 30 minutos de inactividad. No hay renovación automática.

POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout y GET /api/admin/session. Las mutaciones de autenticación requieren origen exacto y cabecera X-Portfolio-CSRF: 1, JSON. No-store en respuestas de autenticación y administración. Límite JSON de 8 KB. No hay CRUD administrativo expuesto.

## Límites y pendientes antes de producción

- Rate limit local: cinco intentos por IP y cien globales por ventana de 15 minutos; memoria por proceso, reinicio pierde contadores. Revisar proxies confiables, IPv6, ataques distribuidos y bloqueo global por abuso antes de desplegar. No habilitar trust proxy indiscriminadamente.
- Configurar HTTPS y AUTH_ALLOWED_ORIGIN exacto en producción. Mantener credenciales y clave de cifrado fuera del repositorio.
- Logout remoto de mejor esfuerzo: revocación local primero. No garantiza invalidación inmediata de JWT del proveedor. Revisar limpieza remota ante fallos de persistencia del login.
- Pendientes: tiempos máximos de llamadas al proveedor, limpieza periódica de sesiones vencidas, concurrencia real, pruebas automatizadas de navegador, protección de contacto contra abuso, revisión de configuración de Auth y restauración de backups.
- Auditoría npm sin hallazgos no equivale a ausencia de vulnerabilidades.
- Cada ruta administrativa futura debe validar autorización en servidor; las mutaciones deben aplicar CSRF y validación de datos. No confiar en la interfaz React.
- CI automática suspendida; validación local. Mitigación de inestabilidad Vitest mediante threads y dos workers, sin afirmar causa raíz.

## Resultado

Base funcional de autenticación validada para continuar el desarrollo local de fase 6. No es una certificación de seguridad ni autorización para despliegue público. Mantener un único portfolio; multi-tenant fuera del alcance actual.
