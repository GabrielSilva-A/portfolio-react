# Guía de trabajo para Portfolio V2

El objetivo es administrar el contenido profesional sin editar código ni volver a desplegar. Gabriel debe poder explicar cómo viajan los datos entre React, Express y la fuente de información. Trabajar en español y explicar cada concepto nuevo con un ejemplo del cambio.

Al incorporar TypeScript, comparar el JavaScript original con un ejemplo equivalente en Python y explicar qué detecta el verificador y qué se valida durante la ejecución.

## Antes de editar

- Confirmar la rama y el estado de los archivos. Usar `portfolio-v2` o una rama derivada. Conservar cambios ajenos. Evitar integrar en `main` o desplegar sin una solicitud específica.
- Leer [contexto](docs/contexto.md) y ubicar la tarea en el [roadmap](docs/roadmap.md). Identificar requisitos y criterios de aceptación en [requerimientos](docs/requerimientos.md). Consultar la [arquitectura](docs/arquitectura.md) y las [decisiones](docs/decisiones/ADR-001.md) cuando corresponda.
- Distinguir el comportamiento observado del diseño propuesto. Si difieren, registrar la diferencia y evaluar su impacto antes de cambiar un contrato público.
- Describir el objetivo observable, los archivos involucrados, lo que queda fuera y cómo verificar el resultado.

## Responsabilidades

Los roles sirven para repartir una tarea cuando se solicite colaboración. También puede cubrirlos una sola persona. Este archivo por sí solo no inicia agentes.

| Rol | Trabajo | Entrega |
|---|---|---|
| Coordinación | Delimitar el cambio, asignar un responsable por archivo y ordenar dependencias. | Integrar los cambios, revisar el diff y comunicar resultados y pendientes. |
| Arquitectura | Seguir el flujo actual, identificar contratos y comparar alternativas. | Proponer el cambio mínimo y señalar riesgos con referencias al código. |
| Desarrollo | Implementar en los archivos asignados y conservar las interfaces acordadas. | Explicar qué cambió y cómo reproducir el comportamiento. |
| Pruebas y revisión | Derivar casos de los requisitos y revisar el resultado de forma independiente. | Informar escenario, resultado esperado, resultado observado y evidencia. |

Paralelizar análisis independientes. Si dos tareas requieren el mismo archivo, acordar el orden antes de editar. Compartir la revisión exacta que se evaluó. Ante desacuerdos, reproducir el caso y contrastarlo con los criterios de aceptación.

## Límites técnicos

- Mantener separadas la interfaz, las reglas de negocio y la lectura de datos. Justificar cualquier dependencia nueva por el problema que resuelve.
- Preservar rutas, formato JSON, apariencia y contacto en las refactorizaciones. Diferenciar el cliente estático en GitHub Pages de la aplicación conectada a Express.
- Al incorporar persistencia, filtrar contenido no publicado en el servidor tanto en listados como en detalles. Probar listas vacías y distinguirlas de errores de consulta.
- Usar datos ficticios y correo simulado en pruebas. Mantener credenciales fuera del código, logs e informes. Conservar solo nombres y ejemplos ficticios en `.env.example`.

## Verificación y entrega

Ejecutar localmente desde la raíz; Node 24 es la referencia de [CI manual](.github/workflows/ci.yml). CI automático suspendido en portfolio-v2 por decisión del usuario. Registrar versión real de Node y resultados; no ejecutar CI manual sin autorización.

| Situación | Comprobación |
|---|---|
| Entorno nuevo o cambio de dependencias | `npm ci` con el archivo de bloqueo versionado. |
| Cambio funcional | `npm test` y `npm run build`. Comparar fallos con la versión previa. |
| Cambio de dependencias | Añadir `npm audit --omit=dev --audit-level=high`. |
| Cambio visual | Con `npm run dev`, revisar las rutas afectadas en móvil y escritorio. |
| Solo documentación | Comprobar rutas, enlaces relativos y diff. |

Separar pruebas locales de resultados de GitHub Actions. Si falta una ejecución, marcarla como pendiente. Informar comandos ejecutados, resultados, limitaciones y cómo verificar el cambio. Registrar aprendizajes relevantes en [aprendizaje](docs/aprendizaje.md).

## Primera práctica propuesta para la etapa 2

Objetivo CA-10. Extraer la lectura estática de `GET /api/portfolio` sin cambiar lo que recibe React.

1. Arquitectura identifica dónde se lee el contenido y qué espera el cliente.
2. Pruebas registra el estado HTTP, el tipo de contenido y el JSON previo en un caso de regresión independiente de la nueva implementación.
3. Desarrollo encapsula la lectura en un repositorio estático y adapta el controlador. Dejar PostgreSQL, autenticación y rediseño para sus etapas.
4. Revisión compara los resultados antes y después mediante Express y el proxy de Vite. Verificar la respuesta HTTP directamente porque el respaldo del cliente puede ocultar una falla. Confirmar que el contacto sigue funcionando con un servicio simulado.
