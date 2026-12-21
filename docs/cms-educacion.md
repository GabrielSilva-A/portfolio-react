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

## 6.8.2a — Diseño lógico y decisiones temporales

Decisiones del usuario: trayectoria única filtrable, precisión año o mes/año (sin día en el editor), control independiente de inclusión en trayectoria para educación y experiencia profesional.

### Educación y experiencias
- Conservar DATE y fechas existentes. Agregar precision_inicio y precision_finalizacion con valores anio/mes; final y precisión final nulos conjuntamente. Para registros nuevos, normalizar al primer día del año o mes según precisión; no mostrar el día. Para registros previos, conservar el día original y usar precisión mes como propuesta de compatibilidad, sin inferir que el dato histórico era exacto. La migración no debe perder fechas originales.
- Validar intervalos: inicio mínimo del período y final máximo del período; rechazar solo si el final máximo precede al inicio mínimo. La restricción SQL existente de comparación directa debe revisarse antes de migrar; no basta con cambiar el formulario. Ordenar por inicio mínimo, orden, tipo e id; no atribuir una secuencia exacta dentro de períodos imprecisos.
- Agregar visible_trayectoria boolean NOT NULL DEFAULT true a ambas entidades. La visibilidad efectiva de trayectoria es visible AND visible_trayectoria. No cambiar las políticas de lectura pública general por este indicador. Conservar el valor del indicador cuando se oculta el registro. Nuevas altas desde CMS ocultas por defecto.
- Agregar tipo a educación; catálogo cerrado propuesto: Carrera universitaria, Carrera terciaria, Curso, Certificación, Capacitación, Otro. Otro como valor inicial de compatibilidad, sin reclasificar automáticamente registros históricos.
- Estado educativo: En curso con final nulo; Finalizado e Interrumpido pueden tener final desconocido. Propuesta pendiente de confirmar; no inventar fechas de cierre.

### Documentos (diseño preliminar)
educacion_documentos: id UUID PK, educacion_id UUID FK RESTRICT, nombre, tipo, ruta_storage única e inmutable, mime_type, tamano_bytes, visible false, orden 0, created_at, updated_at. Propuesta de estados operativos pendiente de diseño de Storage (carga pendiente, disponible, eliminación pendiente, error recuperable); solo disponible y visible puede publicarse si educación visible. En trayectoria exigir además visible_trayectoria. No usar este indicador como autorización general de descarga si el documento se publica en otra sección. No exponer ruta interna ni credenciales en DTO público.
- Límite propuesto de diez documentos por educación, 5 MB por archivo, imágenes JPEG/PNG/WebP. La cantidad requiere control concurrente en servicio/transacción; no un CHECK de fila. Validar bytes reales y dimensiones antes de publicación. Confirmar límites y proveedor antes de fijar restricciones definitivas.
- FK RESTRICT evita borrar la formación mientras existan documentos; eliminación explícita y recuperación de fallos entre sistemas. RLS y privilegios separados para roles existentes, sin acceso directo del navegador.
- No emitir SQL definitivo hasta verificar esquema, políticas, cuotas y mecanismo de respaldo/recuperación de Storage. Probar migración y compatibilidad en base aislada antes de solicitar autorización remota.

La ampliación afecta también al contrato y editor de experiencia profesional (6.7), sus pruebas y el contrato público. Mantener compatibilidad con los campos period y los datos estáticos hasta la transición autorizada. No se ha ejecutado migración.

## 6.8.2b — Inspección y límites aprobados
Inspección remota de solo lectura: educacion tiene 0 registros y experiencias 1; ambas tienen RLS habilitado, SELECT para portfolio_app condicionado a visible y CRUD para portfolio_admin. Restricciones temporales actuales: educacion_check y experiencias_check. Storage tiene 0 buckets. Preservar el registro existente y las políticas generales.
Usuario aprueba máximo 10 imágenes por formación, 5 MB por imagen (5.000.000 bytes como convención propuesta), JPEG/PNG/WebP. Bucket privado portfolio-documentos propuesto; documentos ocultos inicialmente. Sin contratación adicional. Cuota efectiva de la organización y documentación vigente de Storage pendientes de verificación antes de crear el bucket. No se ejecutaron migraciones ni cambios remotos de base de datos.

## Cierre 6.8.2 — Validacion local del modelo

Migraciones 007 y 008 aplicadas exclusivamente en portfolio_restore_test. Pruebas confirmadas por salida de terminal del operador:

- 004: compatibilidad, periodos, precision, visibilidad y tipo; rollback.
- 005: RLS y bloqueo de escrituras publicas; rollback.
- 006: conservacion de filas y timestamps historicos y reactivacion de auditoria, en portfolio_migration007_test reconstruida desde 001. Eliminacion de esta base no confirmada.
- 007: cupos, tamanos declarados, formatos, identidad, publicacion, FK y RLS; rollback.
- checkEducationDocumentConcurrency.js: dos transacciones reales, espera observada mediante pg_blocking_pids, conflicto 23505, diez documentos y limpieza confirmada.

El cupo 1..10 y UNIQUE(educacion_id,cupo) garantizan el limite incluso con concurrencia. El orden visual es independiente. Los estados pendientes y de error ocupan cupo hasta su reconciliacion. La ruta se deriva de UUID y MIME y es inmutable. RLS exige documento disponible y visible y educacion visible; el filtro de trayectoria se aplicara adicionalmente al construir su DTO. No se expondra ruta_storage en respuestas publicas.

Limitaciones: las pruebas SQL no verifican bytes reales ni existencia del objeto; el backend debe controlar transiciones, reconciliacion y borrado fisico antes de liberar cupos. La compatibilidad temporal heredada no distingue omision de precision de su conservacion explicita; el nuevo backend escribira fecha y precision juntas. No se han aplicado 007/008 remotamente ni creado buckets. PORTFOLIO_SOURCE permanece sin cambios. La verificacion general npm run verify posterior a 008 queda pendiente.

## 6.8.3 — Diseno de almacenamiento (pendiente de implementacion)

Bucket privado portfolio-documentos; maximo 5000000 bytes por objeto, JPEG/PNG/WebP. El backend sera el unico intermediario autorizado; no entregar credenciales privilegiadas al navegador. Validar bytes y dimensiones, no confiar en MIME declarado. Reservar metadatos antes de subir, confirmar disponibilidad tras verificar el objeto; ocultar antes de eliminar y liberar cupo solo tras confirmar ausencia del objeto. Ante resultados ambiguos conservar registro recuperable y reconciliar por ruta exacta, sin reintentos ciegos. Evaluar proxy de lectura frente a URL firmada de corta duracion, considerando revocacion, cache y consumo. Verificar plan y cuotas reales antes de crear bucket. No introducir dependencias pagas ni activar fuente publica sin autorizacion.

### 6.8.3a/b — Cuotas y diseno de permisos

Verificacion general posterior a 008 confirmada por operador: 577/577 tests, 40 archivos, 19 scripts, build 183 ms, audit produccion 0 vulnerabilidades, git limpio. Consulta remota de solo lectura: proyecto Porfolio-React activo, organizacion Free, 0 buckets, 0 objetos, 0 bytes en metadata; sin politicas en storage.objects/storage.buckets. Cuotas documentadas: 1 GB de almacenamiento, 5 GB de egress sin cache y 5 GB con cache, compartidas por organizacion. Consumo acumulado de organizacion no verificado. Objetivo orientativo 1 MB por imagen, limite aprobado 5.000.000 bytes y diez documentos por educacion. Carga diferida al consultar certificado.

Diseno propuesto: bucket privado portfolio-documentos, MIME JPEG/PNG/WebP, sin politicas permisivas para anon/authenticated, sin upsert. Express autoriza cada operacion con sesion CMS y perfil; visitante solo puede solicitar documentos disponibles, visibles y de trayectoria visible. El servidor obtiene ruta canonica desde DB, nunca desde entrada libre del cliente. Credencial privilegiada solo backend, separada de configuracion publica, no logs ni Git; su bypass RLS implica riesgo de alcance global, por lo que se evaluara alternativa de menor privilegio antes de implementarla. No otorgar permisos generales a authenticated. Lectura mediante proxy es candidata preferida para comprobar visibilidad por solicitud, pendiente de decision 6.8.3e. Verificar denegacion directa con anon y authenticated, acceso autorizado y ausencia de exposicion de rutas/secretos. No se han creado buckets, claves ni politicas. Referencias: https://supabase.com/docs/guides/storage/security/access-control y https://supabase.com/docs/guides/storage/buckets/fundamentals .

### 6.8.3c — Procesamiento aislado de imagenes

Sharp 0.35.6 aprobado e instalado con version exacta y lockfile (9271594). Carga nativa Windows confirmada, libvips 8.18.8. Servicio imageValidationService: Buffer de 1 a 5000000 bytes, firma y MIME coincidentes JPEG/PNG/WebP, maximo 6000 px por eje y 20 millones de pixeles, rechazo de multiples paginas detectadas, decodificacion estricta y recodificacion en mismo formato con orientacion EXIF aplicada y metadatos eliminados por defecto; revalidacion de dimensiones y peso de salida. Limite de dos operaciones activas por instancia del procesador, sin cola, liberacion finally y error IMAGE_PROCESSOR_BUSY. Pruebas locales confirmadas por operador: 16 casos nuevos (incluye WebP animado y saturacion), 593/593 total, 41 archivos, 19 scripts, build 159 ms, audit produccion 0 vulnerabilidades, git limpio en 0008a1d.

Limites pendientes: no hay prueba de memoria bajo carga real, Linux ni recepcion HTTP; limitar concurrencia antes de leer cuerpos, mapear saturacion a HTTP y comprobar legibilidad de certificados reales antes de publicar. La deteccion de animacion depende de metadata del decodificador; cobertura animada actual WebP, no APNG. No se ha conectado Storage ni aplicado migraciones remotas 007/008. Cierre del servicio aislado, no de la integracion.

### 6.8.3d — Protocolo de consistencia y recuperacion (diseno)

PostgreSQL y Storage no comparten una transaccion atomica. Carga: validar/recodificar primero; reservar UUID, ruta canonica y cupo en transaccion corta, estado CARGA_PENDIENTE y visible=false; confirmar commit antes de llamar Storage; subir sin upsert; verificar objeto exacto, tamano y contenido (digest SHA-256 de bytes procesados); solo entonces transicion condicional a DISPONIBLE, inicialmente oculto. No mantener transaccion SQL abierta durante llamadas de red. Si commit de reserva es ambiguo, consultar UUID antes de subir. Si resultado de carga o commit final es ambiguo, conservar reserva; nunca repetir ciegamente ni sobrescribir. Eliminacion: confirmar transicion a ELIMINACION_PENDIENTE y visible=false antes de borrar objeto; confirmar ausencia mediante respuesta autoritativa del proveedor, no confundir 403/timeout/5xx con 404; eliminar fila solo despues de ausencia confirmada y de descartar operaciones de carga en vuelo. No reutilizar rutas UUID.

Reconciliacion: operacion administrativa explicita por ID, sin cron inicial; comprobar perfil, estado, ruta exacta, integridad y ausencia de operacion activa. Serializar operaciones por documento entre instancias (mecanismo DB a definir), transiciones condicionales, sin liberar cupo ante incertidumbre. ERROR_RECUPERABLE requiere persistir intencion original (carga/eliminacion) y digest esperado para distinguir recuperacion segura de ambos casos; la migracion 008 no contiene estos campos, por lo que se requiere ampliacion versionada y validacion local antes de integrar. No inferir intencion solo por existencia del objeto. Un objeto ausente tras timeout no demuestra que una carga en vuelo no pueda completarse posteriormente; conservar reserva si no se puede establecer finalizacion. No prometer atomicidad distribuida ni recuperacion automatica total. No borrar objetos ajenos ni listar/borrar masivamente. Auditoria sin secretos ni contenido personal. Pruebas futuras: fallos antes/despues de cada commit, respuesta perdida, conflicto concurrente, objeto con digest incorrecto, ausencia no autoritativa, reanudacion tras reinicio, no liberacion prematura, idempotencia y aislamiento por perfil. Sin cambios remotos ni nuevas dependencias en esta etapa.

### Cierre del diseno 6.8.3d — Validacion aislada

Migracion 009 aplicada solo en portfolio_restore_test: hash SHA-256 obligatorio e inmutable, operacion_pendiente coherente con estado; guardia de tabla vacia. Prueba 008 confirmada con rollback. Prueba 007 y checkEducationDocumentConcurrency adaptados a 009 y confirmados: RLS, cupos, limites, identidad, publicacion, conflicto 23505 y limpieza de fixtures.

documentLifecycleService (49011f1, f573d7f): planificador puro de transiciones, 20 pruebas aprobadas. Evidencia de integridad y ausencia debe provenir de adaptadores confiables, no del cliente. No ejecuta persistencia ni garantiza por si mismo la veracidad de evidencia. documentLockService (3f6f3e4, 94b728d): advisory lock de sesion por UUID canonico, clave bigint derivada de SHA-256, intento sin espera, liberacion finally y descarte de conexion incierta; nueve pruebas aprobadas. Colisiones de clave posibles aunque improbables, implican contencion adicional. Requiere afinidad de sesion (conexion directa o pooler de sesion, nunca modo transaccion). No mantener transaccion abierta durante Storage. Todos los escritores documentales deben respetar el protocolo y las transiciones condicionales; el bloqueo no constituye fencing del proveedor externo. Una desconexion puede liberar el lock mientras una solicitud externa sigue en vuelo. No deducir settled de la mera adquisicion del lock ni de un timeout. Conservar reserva ante incertidumbre; no liberar cupo ni reutilizar ruta.

checkDocumentLocks.js (a490354): operador confirma exclusion entre pools reales locales, independencia de documentos, liberacion normal, ante excepcion y cierre de sesion. No simula caida abrupta de red durante Storage. Verificacion local: 622/622 tests, 43 archivos, 20 scripts, build 188 ms, audit produccion 0 vulnerabilidades, git limpio. Cierre del diseno y componentes aislados, no de la recuperacion extremo a extremo. Pendientes: adaptadores, persistencia condicional, digest de bytes procesados, evidencia autoritativa, limites de red/pool, fallos de conexion y pruebas integrales. Sin migraciones remotas 007/008/009, bucket ni cambio de fuente publica.

### 6.8.3e — Alternativas de acceso publicado (propuesta)

URL firmada breve: descarga directa desde Storage, menor carga de Express, pero el enlace emitido puede seguir funcionando hasta expirar y revela la ruta al destinatario. Proxy Express: comprobar autorizacion por solicitud, ocultar ruta interna y evitar emitir enlaces reutilizables; implica trafico y recursos del backend, requiere limites de concurrencia, timeout y control de cache. Ambos consumen egress de Storage; no asumir ahorro ni coste cero del hosting Express.

Propuesta inicial: proxy de lectura por UUID, bucket privado, carga bajo demanda, Cache-Control: no-store, MIME permitido y X-Content-Type-Options: nosniff. Autorizar documento DISPONIBLE y visible, educacion visible y visible_trayectoria para esta superficie; resolver perfil y ruta en servidor, no aceptar ruta libre. Responder sin revelar existencia de documentos no autorizados. No prometer revocacion de bytes ya entregados ni de respuestas en vuelo. Contrato HTTP y limites concretos se definiran antes de implementar. Decision pendiente de aprobacion y verificacion de credenciales de menor privilegio y cuotas.

### 6.8.3e — Decision aprobada y contrato previo

Usuario aprueba Proxy Express. GET /api/portfolio/documents/{id}, UUID canonico, sin autenticacion del visitante. Solo habilitado cuando la fuente efectiva del portfolio es postgres; con static responder 404 sin consultar DB ni Storage. Resolver perfil publico configurado y consultar documento por UUID y perfil con estado DISPONIBLE, documento visible, educacion visible y visible_trayectoria. No aceptar ruta, bucket ni perfil desde el navegador. Revalidar autorizacion antes de entregar bytes; no garantiza revocacion de respuestas en vuelo. GET 200 binario image/jpeg, image/png o image/webp, Content-Length real, Cache-Control: no-store, X-Content-Type-Options: nosniff. Sin redireccion, URL firmada ni ruta interna. 404 uniforme para UUID invalido, inexistente, oculto o fuente deshabilitada; 503 para saturacion o dependencia temporalmente indisponible; 500 para fallo inesperado o integridad inconsistente. Errores JSON con esquema Error existente y no-store. No admitir transformaciones, rangos parciales ni parametros de ruta de Storage. HEAD debe respetar la misma autorizacion. Propuesta inicial de limites por instancia: dos lecturas activas sin cola, 5 MB maximo por objeto, timeout de lectura 10 segundos; revisar con pruebas de carga. Verificar longitud, MIME y SHA-256 antes de enviar bytes; limitar lectura incremental, no confiar solo en Content-Length. No exponer errores del proveedor. Contrato a incorporar a OpenAPI en 6.8.4 antes de registrar ruta; adaptar verificador de ejemplos para respuestas binarias. No activar endpoint ni crear bucket en esta definicion.


### 6.8.3f — Diseño de RLS de Storage (pendiente de aplicación)

Inspección remota de solo lectura: cero buckets, cero objetos, cero políticas en storage, RLS activo en storage.objects y disponible storage.allow_any_operation(text[]). Referencia: https://supabase.com/docs/guides/storage/security/access-control. No se utilizarán URLs firmadas. La revisión del changelog no quedó acreditada.

Política propuesta (plantilla, no ejecutar hasta crear y verificar la identidad técnica y sustituir el marcador UUID):

```sql
CREATE POLICY portfolio_document_reader
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'portfolio-documentos'
  AND (SELECT auth.uid()) = '<UUID_LECTOR_VERIFICADO>'::uuid
  AND storage.allow_any_operation(ARRAY[
    'object.get_authenticated_info',
    'object.get_authenticated'
  ])
);
```

Bucket privado, límite 5000000 bytes, MIME image/jpeg, image/png, image/webp. Crear mediante API/dashboard Storage, no insertar objetos mediante SQL. No conceder INSERT, UPDATE, DELETE ni políticas generales. La identidad lectora no es el administrador CMS. La política no verifica publicación: Express verifica perfil, estado y visibilidad; un token técnico comprometido puede leer rutas conocidas del bucket incluso ocultas. No exponer credenciales. Revisar políticas permisivas adicionales antes de habilitar.

Pruebas reales pendientes con objeto ficticio: lectura técnica autorizada; denegar lectura anónima, otro usuario y administrador CMS; denegar listado, escritura, borrado, firma de URL y acceso a otro bucket; comprobar URL pública inaccesible. No confundir listado vacío con acceso concedido. Limpiar fixture por vía administrativa. Mantener STORAGE_ENABLED=NO y PORTFOLIO_SOURCE=static hasta autorización. Descarga explícita en interfaz pública aplazada. No se ha aplicado DDL ni creado identidad/bucket. El proveedor actual reautentica por contraseña al vencer el token; evaluar límites de Auth y renovación antes de producción.

### 6.8.3f — Evidencias de infraestructura y lectura real

Bucket privado portfolio-documentos creado por el operador; límite efectivo 5242880 bytes (5 MiB), backend más restrictivo 5000000 bytes; MIME JPEG/PNG/WebP. Identidad técnica confirmada, no anónima, distinta de ADMIN_USER_ID; cinco comprobaciones locales de configuración correctas. Política portfolio_document_reader aplicada remotamente y verificada en pg_policies: SELECT TO authenticated, bucket y UUID técnico específicos, operaciones object.get_authenticated_info y object.get_authenticated. Sin otras políticas en storage.objects. No incluir credenciales en el repositorio.

Operador confirma autenticación real mediante storageReaderToken. Pruebas SDK con prueba.png: lectura técnica correcta, lectura anónima rechazada, listado vacío o rechazado, URL firmada rechazada, subida y modificación con error, eliminación sin efecto (0 objetos y lectura posterior correcta). Administrador autenticado correcto: lectura rechazada con 404. Los errores booleanos de las pruebas SDK no distinguen todos los motivos de fallo; no se registraron códigos salvo el 404 administrativo. CMS real: lector rechazado y administrador admitido.

Adaptador configurado real con activación temporal en copia del entorno y ruta UUID/UUID.png: Buffer correcto, MIME image/png, 2718043 bytes, SHA-256 7157dc9796392bc45726ac2629df28b99aa41bdd7de306b960106bd3597a89d7; STORAGE_ENABLED=NO global confirmado. Digest calculado, no comparado con original. Operador eliminó imágenes ficticias; inspección remota posterior confirma únicamente .emptyFolderPlaceholder residual, conservado. Política y bucket privado vigentes.

Pendientes: regresión local final, comparación digest original, prueba explícita endpoint público Storage y aislamiento frente a otro bucket (no crear recursos solo para esta prueba sin aprobación), revisión de changelog no acreditada antes del DDL, renovación de sesión y límites Auth, integración completa con metadatos y endpoint público, identidad escritora separada. No aplicar migraciones remotas 007/008/009 ni activar fuente pública en esta etapa. Cierre de evidencias de lectura, no certificación integral de seguridad ni habilitación productiva.

### Cierre de regresión 6.8.3f

Operador confirma npm run verify sobre cdbfad8: 680/680 tests, 49 archivos, 22 scripts, typecheck correcto, build 218 ms, audit producción 0 vulnerabilidades y git status --short vacío. Cierre del bloque lector, con pendientes de seguridad e integración enumerados arriba.

### 6.8.4a — Contrato administrativo de formación (diseño previo)

Reutilizar convenciones de experiencias: GET/POST /api/admin/education y PATCH/DELETE /api/admin/education/{id}; sesión CMS, Origin y X-Portfolio-CSRF en mutaciones, JSON hasta 256 KiB, no-store, perfil resuelto exclusivamente en servidor. GET lista incluso ocultos por orden e id; POST 201, PATCH 200, DELETE 204 con cuerpo de solicitud {}. Errores existentes 400/401/403/404/409/413/422/500/503 según operación; 409 al intentar borrar formación con documentos, sin borrado en cascada. No aceptar IDs de perfil ni auditoría en cuerpos. Campos: institucion y titulo obligatorios no blancos hasta 150 caracteres; descripcion nullable hasta 20000; tipo según enum de migración 007; estado En curso/Finalizado/Interrumpido; fecha_inicio y precision_inicio obligatorias, fecha_finalizacion y precision_finalizacion nulas juntas o presentes juntas. Fechas ISO calendario, precisión anio o mes. Para nuevas fechas usar día 01 y enero si anio; no reescribir fechas históricas en PATCH de campos ajenos. Cambiar fecha y precisión como pareja; validar periodo por intervalos de precisión (fin exclusivo posterior al inicio inferior), no por comparación ingenua de fechas. Propuesta: En curso exige fin nulo; Finalizado/Interrumpido admiten fin desconocido, pendiente de confirmación. visible false, visible_trayectoria true y orden 0 por defecto; publicación efectiva exige ambas banderas. PATCH no vacío, validar estado fusionado bajo bloqueo, no cambiar implícitamente visibilidad de trayectoria. Experiencias: extender contrato sin romper clientes existentes; definir compatibilidad antes de modificar. Documentos: contrato separado para carga binaria, metadatos, eliminación y reconciliación; no aceptar ruta, hash ni estado desde navegador. No definir aún transporte de carga sin revisar límites y CSRF. No implementar rutas ni modificar OpenAPI hasta resolver decisiones pendientes; no migraciones remotas ni cambio de fuente pública.

### 6.8.4b — Contrato educativo y validación TDD

OpenAPI 0236328: EducationCreate, EducationPatch, AdminEducation y cuatro operaciones administrativas. Se adoptó la regla En curso sin fin; Finalizado/Interrumpido admiten fin desconocido al continuar el trabajo. Pruebas b13cf75: 27 escenarios; operador confirma fase Red 16 aprobados/11 fallidos. Validador c9fd3ac: campos nuevos, pares fecha/precisión, fechas canónicas de entrada, coherencia de estado y comparación por intervalos en meses. Operador confirma Green 27/27. Regresión inicial 706/707 por fixture educativo anterior; 6d5f68c actualiza únicamente fixture con tipo y precisión obligatorios. Regresión final confirmada por operador sobre 6d5f68c: 707/707, 50 archivos, 22 scripts, typecheck correcto, build 171 ms, audit producción 0 vulnerabilidades, git limpio.

Cierre del bloque de contrato administrativo y validación aislada. No equivale a validación completa JSON Schema ni HTTP; no se ejecutó colección Postman. Pendientes: validación del estado fusionado bajo bloqueo (conservar fechas históricas no canónicas omitidas), contrato documental, compatibilidad de experiencias y trayectoria pública, implementación de rutas y pruebas reales. No cambios de datos, migraciones remotas ni activación pública.

### 6.8.4c — Diseño de transporte documental (propuesta)

Se revisaron app.js, sessionSecurity.js y migración 008. Los parsers JSON globales y el guard CSRF actual no sirven directamente para carga binaria. Propuesta sin dependencias nuevas: POST con cuerpo binario crudo image/jpeg, image/png o image/webp, un archivo por solicitud, sin multipart ni base64. Nombre inicial generado por servidor (Documento), tipo Otro, visible false, orden 0; edición posterior por PATCH. Evita metadatos personales en URL/cabeceras y evita crear reservas antes de validar bytes. No aceptar Content-Encoding distinto de identity; máximo 5000000 bytes de entrada y salida, incluso sin Content-Length. Autenticación, Origin exacto, X-Portfolio-CSRF=1, admisión limitada antes de leer cuerpo; límite de tiempo y cancelación, sin cola. Separar verificación CSRF de validación de tipo de contenido sin relajar rutas JSON. Montar transporte antes de parsers globales o excluir explícitamente esta ruta; probar que no se consume el cuerpo antes de autorización. No confiar en MIME declarado; validar y recodificar con Sharp. Sin reintentos automáticos ni upsert.

Rutas propuestas bajo /api/admin/education/{educationId}/documents: GET lista metadatos incluso ocultos y pendientes, POST carga 201 solo si verificada y DISPONIBLE; /{documentId} PATCH JSON metadatos nombre/tipo/visible/orden (200), DELETE JSON {} (204 solo si ausencia confirmada y reserva eliminada); /{documentId}/reconcile POST JSON {} (200 con resultado explícito disponible, eliminado o pendiente). Identificadores UUID, perfil exclusivamente servidor, pertenencia al padre obligatoria, no-store. Respuestas administrativas sin ruta, hash, cupo ni credenciales; incluir id, educacion_id, nombre, tipo, mime_type, tamano_bytes, estado, operacion_pendiente, visible, orden y auditoría. PATCH solo DISPONIBLE, no permite estado ni identidad. Máximo diez reservas por formación incluso pendientes. 400 contenido inválido, 401/403 sesión/CSRF, 404 recurso ajeno/inexistente, 409 cupo/estado/concurrencia, 413 tamaño, 422 validación, 500 integridad, 503 dependencia o saturación. Ante carga incierta devolver error seguro y consultar lista para reconciliar; no repetir POST a ciegas. Reconciliación nunca publica automáticamente ni libera cupo sin evidencia. GET público existente no cambia; sin botón de descarga. Vista previa privada administrativa no definida aún; requiere decisión independiente si necesaria.

Pendiente confirmar flujo de nombre/tipo iniciales y precisar resultado de reconciliación antes de escribir OpenAPI. No rutas, dependencias, cambios de datos ni políticas Storage en este bloque. No se ejecutó Postman CLI ni pruebas HTTP.

### 6.8.4d — Validación del contrato documental

Operador aprobó carga binaria inicial oculta con metadatos por defecto y edición posterior. OpenAPI b5ec22a incorpora cinco operaciones y tres esquemas; regresión confirmada 707/707, build 180 ms. Pruebas estructurales 91f526a: operador confirma 46/46 (34 ms), regresión 753/753, 51 archivos, 22 scripts, typecheck correcto, build 178 ms, auditoría producción 0 vulnerabilidades y árbol limpio. Se verificaron declaraciones de sesión/CSRF, MIME, límites de metadatos, campos internos prohibidos y resultados de reconciliación. No demuestra seguridad HTTP efectiva, límites de lectura binaria, coherencia de estados en persistencia ni comportamiento remoto; pendientes en implementación. No se ejecutó Postman CLI. Sin cambios de datos, dependencias ni Storage. Próximo: compatibilidad del contrato de experiencias con precisión y visibilidad de trayectoria.

### 6.8.4e — Compatibilidad de experiencias profesionales

Revisados validators/schemas.js, services/adminExperienceService.js, repositories/admin/experienceRepository.js y ExperienceEditor.jsx. El editor anterior envía todos los campos incluso fechas sin cambios; el servicio fusiona bajo bloqueo y el repositorio valida las claves antes de construir SQL. No basta con añadir columnas al DTO.

Decisión de compatibilidad: campos precision_inicio, precision_finalizacion y visible_trayectoria opcionales en solicitudes antiguas. POST sin precisión conserva fecha exacta y asigna mes (fin nulo implica precisión nula); visible_trayectoria true por defecto y visible false. PATCH sin precisión: si fecha omitida o idéntica a la persistida, conservar precisión y fecha; si fecha cambia, asignar mes o null según corresponda. PATCH con precisión explícita exige fecha correspondiente y representación canónica (día 01, enero para anio); no permitir precisión aislada. Fecha final y precisión nulas juntas. Validar estado fusionado bajo bloqueo por intervalos mensuales, conservar fechas históricas omitidas. Para clientes antiguos conservar validación cronológica exacta cuando ambas fechas son nuevas y no declaran precisión; el editor antiguo no puede representar todos los intervalos válidos del modelo nuevo, por lo que debe actualizarse antes de habilitar edición de precisión anual. No convertir fechas históricas silenciosamente. La visibilidad efectiva es visible AND visible_trayectoria; no modificar una bandera al editar la otra.

Despliegue: no exigir columnas nuevas en respuestas de la API desplegada antes de aplicar 007; preparar contrato y pruebas en rama, coordinar migración y backend/editor antes de habilitar funcionalidad. Mantener fuente pública static y datos existentes. Pendiente actualizar OpenAPI y pruebas de compatibilidad, incluyendo PATCH completo del editor antiguo con fechas idénticas, cambios reales de fecha, precisión explícita, fechas nulas y validación fusionada. Sin cambios de código ni datos en este commit.


### 6.8.4e — Validación de compatibilidad

Regresión local confirmada en a0250f8: 768/768 pruebas, 51 archivos, 22 scripts, typecheck correcto, build 219 ms, auditoría de producción sin vulnerabilidades y árbol limpio. Se mantuvo validación cronológica ordinaria y se difirió únicamente la validación del PATCH hasta fusionar bajo bloqueo. Integración HTTP real local confirmada en f157db2: precisión anual/mensual, fechas legacy, visibilidad independiente, rechazo de períodos incompatibles, concurrencia, timeout y limpieza de fixtures. La lectura pública comprobada corresponde al comportamiento anterior; la exclusión por visible_trayectoria se implementará en la etapa de trayectoria pública. No se aplicaron migraciones remotas 007–009. Pendiente coordinación de despliegue y actualización del editor; no habilitar esta versión contra el esquema remoto anterior. La regresión integral se ejecutó antes de ampliar el script de integración.


### Cierre 6.8.5 — Backend de formación académica

- Repositorio: 22/22 pruebas; servicio transaccional: 18/18; contrato HTTP: 26/26. CRUD administrativo protegido por sesión, CSRF y validación; PATCH valida el estado combinado bajo bloqueo y conserva fechas históricas no modificadas.
- Integración local `node server/scripts/checkEducationHttp.js` (ae3a2d7): ejecución confirmada por el usuario en `portfolio_restore_test`, con roles portfolio_admin y portfolio_app, autenticación simulada y PostgreSQL real. Seguridad, persistencia, precisión, estado, visibilidad, concurrencia, timeout, FK RESTRICT de documentos y limpieza aprobados. El documento de prueba fue solo una fila SQL, sin objeto Storage.
- Regresión final confirmada: 825/825 pruebas, 53 archivos, TypeScript correcto, 23 scripts, build 175 ms, auditoría de producción sin vulnerabilidades, árbol limpio antes de este cierre documental.
- No se aplicaron migraciones 007–009 al remoto ni se modificó Storage. La lectura pública de trayectoria y el editor siguen pendientes; no se habilita publicación nueva. Siguiente: 6.8.6 backend de documentos.

### Cierre 6.8.6a — Repositorio documental

- Repositorio administrativo con consultas por perfil/formación/documento, reserva oculta del menor cupo libre (1–10), metadatos editables solo en DISPONIBLE, transiciones CAS por estado e intención nullable y eliminación condicionada de reservas pendientes.
- Evidencia local confirmada sobre `f32a006`: 37/37 pruebas específicas; integración `node server/scripts/checkEducationDocumentRepository.js` con cuatro escenarios OK en PostgreSQL local `portfolio_restore_test`, rol `portfolio_admin`, rollback y ausencia de perfiles ficticios.
- Regresión final: 862/862 pruebas, 54 archivos, 24 scripts, typecheck correcto, build 236 ms, cero vulnerabilidades de producción, árbol limpio.
- Pendiente: serialización de reservas y bloqueo por documento en el servicio, evidencia de Storage antes de confirmar carga o liberar cupo, adaptador escritor y pruebas de concurrencia del flujo completo. No se realizaron operaciones remotas ni se aplicaron migraciones 007–009. Postman CLI no ejecutado.
- Siguiente bloque: 6.8.6b, adaptador de escritura en Storage.

### Cierre local 6.8.6b — Adaptador escritor

- `documentStorageWriter.js`: carga binaria POST sin upsert, eliminación DELETE de una ruta, validación de ruta canónica, tamaño y MIME/extensión, token inyectado, cancelación y rechazo de redirecciones. Sin reintentos explícitos. El reconocimiento HTTP no constituye prueba de integridad ni ausencia.
- Evidencia confirmada sobre `cc8bbd4`: 21/21 pruebas unitarias, 6/6 integración HTTP loopback (bytes, eliminación, desconexión, cancelación tras recepción, redirección, 404). Regresión 889/889, 56 archivos, 24 scripts, typecheck correcto, build 174 ms, auditoría de producción cero vulnerabilidades, árbol limpio.
- Pendientes antes de habilitar escritura real: credenciales técnicas separadas, políticas RLS, comprobación HTTPS y permisos reales, verificación de integridad y ausencia, coordinación con bloqueos y tratamiento de resultados inciertos. No se modificó Storage remoto ni se instalaron dependencias. Postman CLI no ejecutado.
- Siguiente bloque: 6.8.6c, servicio de carga y verificación.

### Cierre local 6.8.6c — Carga y verificación

- Orquestador `documentUploadService.js` (072c0b9), 10 pruebas unitarias; persistencia `documentUploadPersistence.js` (ed58732), 5 pruebas unitarias. Reserva confirmada antes de escritura, verificación de MIME, tamaño y SHA-256 antes de CAS, estado oculto, conservación de reserva ante incertidumbre. Transacciones cortas READ COMMITTED, bloqueo de tabla durante reserva, lock_timeout 5s y statement_timeout 10s.
- Integración `checkDocumentUpload.js` (ff71927) confirmada por ejecución local: reserva visible desde otra conexión antes de carga, disponibilidad oculta, recuperación ante desconexión y corrupción, rechazo de bloqueo concurrente, limpieza de fixture. PostgreSQL local real y Storage HTTP loopback simulado.
- Regresión confirmada: 904/904 pruebas, 58 archivos, 25 scripts, typecheck correcto, build 168 ms, auditoría de producción cero vulnerabilidades, árbol limpio.
- Pendientes: configuración y permisos reales del escritor, prueba HTTPS real, composición de producción y rutas, reconciliación conservadora ante operaciones externas inciertas. El bloqueo de sesión no constituye fencing de Storage. No se aplicaron migraciones remotas ni se añadieron dependencias. Postman CLI no ejecutado.
- Siguiente bloque: 6.8.6d edición, eliminación y reconciliación.
