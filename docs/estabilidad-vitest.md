# Estabilidad de Vitest en Windows

Entorno observado: Node.js 24.15.0, Vitest 5.1.2, Windows.

El pool forks presentó cierres inesperados del worker de contact.test.js (3221226505 / 0xC0000409), incluso con maxWorkers=2. La causa raíz no está confirmada.

Mitigación: pool threads, máximo dos workers, aislamiento conservado. Sin exclusiones de pruebas ni dependencias nuevas.

Validación local reportada: contacto aislado 13/13; suite completa 274/274; cinco ejecuciones consecutivas adicionales de 274/274 en 3.78, 3.80, 3.91, 3.76 y 3.79 segundos, sin errores de workers.

Los scripts test y test:watch adoptan estos parámetros. npm run verify conserva typecheck, sintaxis, pruebas, build y auditoría de producción. Pendiente validar el comando actualizado y otros entornos. Si reaparece el fallo, investigar registros de Windows y runtime Node sin ocultar errores de Vitest.
