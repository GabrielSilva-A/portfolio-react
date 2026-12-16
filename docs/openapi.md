# OpenAPI 3.1

Contrato versionado: [openapi.json](../postman/specs/openapi.json). JSON evita incorporar un parser YAML. Describe GET /api/portfolio y POST /api/contact, sin autenticación actual. No incluye rutas futuras. Las URLs de proyectos son cadenas, no URI obligatorias: el origen estático contiene rutas relativas y #. Las listas pueden estar vacías en PostgreSQL.

Importar el archivo en Postman o Swagger Editor local para inspeccionar el contrato. No se publica documentación ni se agrega Swagger UI al servidor por ahora. Postman CLI init y generación de colección quedan opcionales, no ejecutados. El contrato debe actualizarse junto con cambios de API. Los límites de contacto se documentan; las reglas de caracteres específicas se describen en texto y se aplican en Express. El código HTTP 400 también cubre JSON malformado y valores obligatorios falsy; 500 puede cubrir fallos de parsing distintos de JSON malformado. No garantiza entrega final del correo.

Validación pendiente: comprobar estructura OpenAPI con un validador estándar y contrastar respuestas reales con los esquemas. No se agregan dependencias de producción.
