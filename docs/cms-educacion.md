# Misión 6.8 — Formación académica y trayectoria

## Decisión aprobada
Una única trayectoria cronológica con filtros por tipo, integrando educación y experiencia profesional sin fusionar sus entidades. Conservar la línea de tiempo de About.jsx y sus estilos responsive como base; extraer un componente reutilizable. No activar la fuente dinámica ni migrar contenido estático automáticamente.

## Diagnóstico
About.jsx concatena education y experience sin orden cronológico global, usa índices como claves y tarjetas no interactivas. portfolioData.js (cliente y servidor) contiene degree, institution y period. public.educacion ya tiene perfil, institución, título, descripción, fechas, estado, visibilidad, orden y auditoría. educationRepository.js y validators/schemas.js existen; postgresPortfolioRepository.js solo proyecta degree, institution y period. Reutilizar estos componentes y ampliar contratos de forma compatible.

## Reglas propuestas para revisión
- Tipo de formación: Carrera universitaria, Carrera terciaria, Curso, Certificación, Capacitación, Otro. Estado independiente: En curso, Finalizado, Interrumpido.
- Conservar fechas calendario válidas, inicio obligatorio, final nullable y no anterior a inicio; no prohibir períodos superpuestos. No inventar fechas exactas al migrar datos que solo contienen años. Definir precisión y coherencia estado/fecha antes de migración.
- Orden cronológico por inicio ascendente, opción inversa, orden manual secundario y desempate estable por tipo/id. Filtros por tipo. Claves estables; tarjetas expandibles accesibles por teclado.
- Nueva formación oculta por defecto en servicio; resolver perfil único en servidor. Mantener validación, autorización, CSRF, errores seguros y no reintentar escrituras automáticamente.
- Relación 1:N educacion_documentos; metadatos en PostgreSQL y archivos en almacenamiento de objetos. Propuesta MVP: hasta 10 archivos por formación, 5 MB por archivo, JPG/PNG/WebP; PDF diferido. Validar tamaño, contenido real y extensión, no confiar en MIME declarado. Nombres editables, tipo título/certificado/constancia/otro, orden y visibilidad independiente, oculto por defecto.
- Supabase Storage privado como candidato preferido, sujeto a verificar documentación, cuotas y costes actuales. No exponer credenciales privilegiadas. Acceso público solo a documentos visibles de formación visible, mediante autorización y enlaces breves o proxy; enlaces ya emitidos pueden durar hasta vencimiento. Revisar datos personales antes de publicar.
- No borrar automáticamente archivos por cascada SQL. Diseñar compensación y recuperación de fallos entre Storage y PostgreSQL, operaciones identificables, limpieza verificable y confirmación de borrado. No guardar binarios en Git ni PostgreSQL.
- Reutilizar servicio de almacenamiento en etapa 7. No incorporar dependencias ni servicios pagos sin aprobación. Respaldo de archivos separado del dump SQL.

## Plan
1. 6.8.1 análisis y reglas (decisión de trayectoria aprobada; reglas detalladas propuestas).
2. 6.8.2 modelo de datos y migración aislada.
3. 6.8.3 almacenamiento y seguridad.
4. 6.8.4 contratos OpenAPI.
5. 6.8.5 backend de educación.
6. 6.8.6 backend de documentos.
7. 6.8.7 editor administrativo.
8. 6.8.8 trayectoria pública interactiva compatible con estático.
9. 6.8.9 pruebas automatizadas e integración aislada.
10. 6.8.10 validación manual.
11. 6.8.11 documentación y cierre.

No modificar Supabase, datos reales ni activar publicación durante esta definición. Baseline: 577 pruebas, 40 archivos, 18 scripts, build y auditoría de producción correctos. GitHub Actions desactivado.
