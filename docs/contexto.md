# Portfolio V2 — Contexto de desarrollo

13/12/2026 · Rama portfolio-v2 · Base revisada e5dfa56

## Objetivo y alcance

Gabriel debe poder actualizar su información profesional desde un panel privado y ver los cambios publicados sin editar código ni desplegar de nuevo. El aprendizaje se centra en seguir un dato desde React hasta PostgreSQL y explicar qué responsabilidad cumple cada capa.

La [especificación](requerimientos.md) define el producto. El [roadmap](roadmap.md) conserva sus 11 etapas. Este documento organiza entregas dentro del MVP de la sección 10. La etapa 0 corresponde a planificación. Consultar también la [arquitectura](arquitectura.md), la [decisión de persistencia](decisiones/ADR-001.md) y el [registro de aprendizaje](aprendizaje.md).

## Entregas y pruebas de aceptación

| Entrega | Alcance | Evidencia esperada |
|---|---|---|
| 1. Proyectos | RF-02, 03, 11, 13–15, 21 y 22. Un administrador sin registro público. Catálogo compartido, borrador, publicación, ocultamiento y eliminación. | Crear un proyecto, asociar dos tecnologías y verificar desde otra sesión el listado y el detalle antes y después de publicar y ocultar. Reiniciar el servidor y verificar los datos. CA-02 a CA-09. |
| 2. Perfil y habilidades | RF-01, 05, 12 y 16. Editar presentación y habilidades. | Refrescar la página pública tras una edición y comprobar que coincide con lo guardado. CA-01, 03, 07 y 08. |
| 3. Trayectoria y cierre | RF-06, 07, 17 y 18. Administrar experiencia y formación. Conservar contacto y navegación durante todas las entregas. | Verificar altas, ediciones y bajas, recorrer las rutas públicas en móvil y escritorio y probar contacto con correo simulado. CA-01 a CA-10 como regresión final. |

RF-10 se conserva desde el inicio. En GitHub Pages el envío está deshabilitado. Verificar por separado el envío en un entorno con backend y SMTP antes de declararlo operativo. Galerías, previsualización, certificaciones administrables, CV descargable y filtros avanzados quedan para después según la sección 11. Se propone aplazar también los destacados y el orden manual.

## Caso guía de la entrega 1

Usar UATRE-MVP como ejemplo con datos de prueba. El administrador guarda un borrador con Flask y PostgreSQL. El visitante no lo encuentra ni en el listado ni por URL directa. Al publicar, aparece en ambas consultas sin recompilar. Al ocultarlo, desaparece de ambas y sigue disponible en el panel. El estado de desarrollo (por ejemplo, terminado) permanece intacto en todo el recorrido.

| Situación | Resultado esperado |
|---|---|
| Visitante intenta modificar contenido | La API rechaza la operación y los datos se conservan. |
| Proyecto incompleto | Permitir guardar el borrador y explicar qué falta al publicar. |
| Tecnología repetida o asociada | Evitar duplicados e impedir eliminar una tecnología en uso hasta resolver sus relaciones. |
| Ningún proyecto publicado | Mostrar una lista vacía válida. Adaptar API-004, que hoy exige al menos un proyecto, conservando una prueba con datos conocidos. |
| Falla la API dinámica | Mostrar un error recuperable. Al migrar, retirar el respaldo estático que podría volver a mostrar proyectos ocultos. |

Propuesta para RN-08 pendiente de validación con Gabriel. Exigir título, descripción y al menos una tecnología al publicar. Permitir proyectos privados sin enlace público ni demo.

## Estado técnico y próximos cambios

Las misiones 002 y 003 cubrieron el contrato de GET /api/portfolio, el contacto simulado y la extracción de la lectura estática. La misión 004 separó las páginas y los componentes compartidos. La misión 005 incorporó reintentos, borrador en memoria y estilos modulares. Pasaron 14 pruebas del servidor y 16 del cliente localmente. La respuesta de Express y del proxy de Vite se mantuvo idéntica.

1. CI automático suspendido en portfolio-v2; verificar localmente. Pendientes: recorrido visual final, SMTP real y diferencias entre entornos. Controlador/servicio de contacto y middleware implementados; pruebas y build locales correctos según Gabriel el 15/12/2026.
2. Ampliar gradualmente TypeScript desde ProjectCard.tsx y Projects.tsx y automatizar los recorridos del navegador. Reservar PostgreSQL para la etapa 3.
3. Antes de publicar la versión dinámica, definir dónde corre Express y cómo lo consulta React. El cliente actual en github.io omite la API. Probar con un navegador independiente que publicar y ocultar no requiere despliegue.

## Método de aprendizaje y futura delegación

Cada tarea debe indicar problema, requisitos, límites, archivos afectados, pruebas y resultado observable. Explicar cada tecnología nueva con un ejemplo del proyecto y registrar qué cambió en aprendizaje.md. Para la primera revisión independiente, pedir que se compruebe si la extracción del repositorio mantiene el contrato público y que se informen casos sin cubrir. Distinguir pruebas ejecutadas de propuestas.
