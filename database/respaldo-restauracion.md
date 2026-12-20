# Respaldo y recuperación del esquema public

## Alcance y seguridad

Ensayo de la misión 6.6.2c: origen Supabase PostgreSQL 17.12, destino aislado PostgreSQL 18.6 local (Windows). No es una recuperación integral de Supabase: excluye otros esquemas, Auth, Storage, propietarios y ACL originales. Git conserva estructura y pruebas, nunca los dumps, SQL derivados, contraseñas ni claves de recuperación. No restaurar sobre producción.

Guardar los archivos en una carpeta restringida fuera del repositorio. En el ensayo, D: tiene BitLocker XTS-AES 128, 100% de espacio usado cifrado, protección activa y desbloqueo automático. Protege el volumen bloqueado, no frente a procesos con acceso al volumen desbloqueado. Mantener la clave de recuperación separada y protegida. Una copia en otro medio cifrado y una política periódica de retención siguen pendientes.

## 1. Crear y verificar respaldo

Usar herramientas PostgreSQL compatibles con el servidor (en el ensayo, cliente 18). Configurar PGHOST, PGPORT, PGDATABASE y PGUSER con los datos de Connect del entorno autorizado, usando conexión directa o session pooler, nunca transaction pooler. Configurar PGSSLMODE=verify-full y PGSSLROOTCERT con la CA oficial. No almacenar la contraseña en el comando ni en Git.

```powershell
psql -X -W -v ON_ERROR_STOP=1 -c "SELECT current_database(), current_user, version();"
$backup = Join-Path "D:\Backups\Portfolio" "portfolio-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
pg_dump -W --format=custom --schema=public --no-owner --no-privileges --verbose --file="$backup"
if ($LASTEXITCODE -ne 0) { throw "Fallo de respaldo" }
pg_restore --list "$backup"
if ($LASTEXITCODE -ne 0) { throw "Fallo de lectura del respaldo" }
(Get-FileHash "$backup" -Algorithm SHA256).Hash | Set-Content "$backup.sha256.txt"
```

Verificar SHA-256 antes y después de cualquier transformación; el hash detecta cambios, no garantiza autenticidad si un atacante puede modificar también el archivo de hash. Registrar conteos de origen en una ventana sin escrituras concurrentes.

## 2. Preparar destino aislado

Cambiar PGHOST a 127.0.0.1, PGPORT a 5432, PGUSER a postgres, PGDATABASE a postgres, PGSSLMODE a prefer y quitar PGSSLROOTCERT de la sesión. Verificar servidor local con SELECT inet_server_addr(), current_database(), version(). Crear portfolio_restore_test únicamente si no existe; si existe, detenerse y elegir un destino nuevo o revisar su contenido. Nunca reutilizar una base con datos sin autorización.

Crear los roles faltantes portfolio_app, portfolio_admin, anon, authenticated y service_role como NOLOGIN NOSUPERUSER NOBYPASSRLS en la instancia local; verificar atributos y membresías de roles existentes antes de continuar. No modificar roles remotos.

## 3. Restaurar

En el ensayo, la restauración directa falló por el esquema public preexistente. Un segundo intento con --clean --if-exists falló por la opción de columna pg_attver presente en el dump de Supabase y no admitida por PostgreSQL local. Ambos intentos usaron --single-transaction --exit-on-error y se revirtieron.

Preferir un destino compatible con el origen. Solo si se reproduce exactamente esta incompatibilidad, generar una copia SQL y eliminar exclusivamente las líneas de metadatos pg_attver; no modificar el dump original. Los comandos --clean siguientes generan SQL destructivo: ejecutar únicamente en la base local aislada verificada.

```powershell
$sqlBackup = "$backup.sql"
$sqlCompatible = "$backup.compatible.sql"
pg_restore --no-owner --no-privileges --clean --if-exists --file="$sqlBackup" "$backup"
if ($LASTEXITCODE -ne 0) { throw "Fallo de conversion" }
$pattern = '^ALTER TABLE ONLY public\.\w+ ALTER COLUMN \w+ SET \(pg_attver=\d+\);$'
$lines = [IO.File]::ReadAllLines($sqlBackup)
$matches = @($lines | Where-Object { $_ -match $pattern })
$matches.Count
# Revisar las coincidencias antes de continuar.
[IO.File]::WriteAllLines($sqlCompatible, [string[]]@($lines | Where-Object { $_ -notmatch $pattern }), [Text.UTF8Encoding]::new($false))
if ((Get-FileHash "$backup" -Algorithm SHA256).Hash -ne (Get-Content "$backup.sha256.txt").Trim()) { throw "Hash distinto" }
psql -X -W -h 127.0.0.1 -p 5432 -U postgres -d portfolio_restore_test -v ON_ERROR_STOP=1 --single-transaction -f "$sqlCompatible"
if ($LASTEXITCODE -ne 0) { throw "Fallo de restauracion" }
```

En el ensayo se retiraron 89 líneas de metadatos, se conservaron los demás objetos y el SHA-256 original permaneció intacto. Esta adaptación no demuestra equivalencia binaria ni recuperación de metadatos específicos de Supabase.

## 4. Reconstruir permisos y validar

Para el respaldo anterior a 006, con nueve tablas del portfolio exclusivamente, se ejecutó en el destino aislado:

```sql
BEGIN;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
GRANT USAGE ON SCHEMA public TO portfolio_app, portfolio_admin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO portfolio_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO portfolio_admin;
REVOKE ALL ON FUNCTION public.portfolio_actualizar_fecha() FROM PUBLIC, anon, authenticated, service_role, portfolio_app, portfolio_admin;
COMMIT;
```

No generalizar estos GRANT a esquemas con otras tablas. Para respaldos futuros revisar las migraciones vigentes y reconstruir ACL por objeto. Comprobar conteos por tabla, restricciones, triggers, RLS y permisos efectivos de ambos roles. Probar con SET LOCAL ROLE dentro de BEGIN/ROLLBACK; el rol público debe ocultar proyectos no publicados y sus asociaciones. No habilitar acceso a la copia restaurada antes de estas verificaciones.

## 5. Evidencia del ensayo

- Dump previo a 006: 44654 bytes, 93 entradas TOC, 9 tablas, 9 triggers, 18 políticas RLS. SHA-256 verificado antes y después de la adaptación.
- Restauración adaptada: salida 0, nueve tablas y siete filas en total; conteos coincidentes con los reportados para el respaldo. ACL funcional reconstruida y 18 comprobaciones rol/tabla correctas. Prueba de despublicación con SET LOCAL ROLE y ROLLBACK correcta.
- Migración 006 aplicada solo en la copia local; pruebas 002 y 003 aprobadas con ROLLBACK y salida 0. PostgreSQL 18 puede devolver 23001 en RESTRICT; se acepta también 23503. Se corrigió una variable ambigua en el test RLS.
- Backend: 444/444 Vitest, 36 archivos, TypeScript y 13 scripts correctos, build 164 ms, cero vulnerabilidades de producción reportadas. Pruebas HTTP con errores simulados, independientes de las pruebas SQL reales.
- BitLocker confirmado mediante manage-bde -status D:.
- No se ha aplicado 006 a Supabase. No se ha probado restauración integral ni recuperación en PostgreSQL 17 idéntico al origen. La contraseña administrativa de origen fue restablecida durante el diagnóstico; verificar conexiones de aplicación antes de migrar. No se registran secretos ni contenido de datos.

Antes de una nueva migración, confirmar que el respaldo corresponde al estado actual; si hubo cambios, generar y verificar uno nuevo. Revisar entorno, permisos y plan de recuperación; obtener aprobación explícita antes de modificar Supabase.
