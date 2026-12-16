# OpenAPI 3.1

Contrato versionado: [openapi.json](../postman/specs/openapi.json). JSON evita incorporar un parser YAML. Describe GET /api/portfolio y POST /api/contact, sin autenticación actual. No incluye rutas futuras. Las URLs de proyectos son cadenas, no URI obligatorias: el origen estático contiene rutas relativas y #. Las listas pueden estar vacías en PostgreSQL.

Importar el archivo en Postman o Swagger Editor local para inspeccionar el contrato. No se publica documentación ni se agrega Swagger UI al servidor por ahora. Postman CLI init y generación de colección quedan opcionales, no ejecutados. El contrato debe actualizarse junto con cambios de API. Los límites de contacto se documentan; las reglas de caracteres específicas se describen en texto y se aplican en Express. El código HTTP 400 también cubre JSON malformado y valores obligatorios falsy; 500 puede cubrir fallos de parsing distintos de JSON malformado. No garantiza entrega final del correo.

## Validación y cierre — 16/12/2026

En 97dc112 el usuario confirmó 201/201 pruebas, 19 archivos, typecheck correcto y build 171 ms. Diez pruebas de contrato en server/tests/openapi.test.js comprueban respuestas Express y ejemplos, con SMTP y fallos de servicio simulados. El comprobador cubre un subconjunto de JSON Schema, no es un validador general.

Comando ejecutado localmente: `npx --yes @redocly/cli lint postman/specs/openapi.json --extends minimal`. Resultado válido, 0 errores, 1 advertencia no-server-example.com por localhost:3001, 56 ms. Se conserva la URL local hasta definir producción. No se fijó versión de CLI ni se agregó dependencia permanente. Swagger UI y colección Postman opcionales; no publicados. Integración PostgreSQL real y SMTP real no forman parte de esta evidencia. No se agregan dependencias de producción.
