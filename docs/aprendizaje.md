# Portfolio V2 — Registro de aprendizaje
Fecha: 12/12/2026.
Objetivo: comprender cómo se integran las tecnologías y justificar su elección según el problema.
## Etapa 1 — Evidencia y conceptos
| Concepto | Aplicación práctica |
|---|---|
| Git y ramas | portfolio-v2 aislada de main; commits incrementales |
| Dependencias directas/transitivas | npm ls, package.json y package-lock.json |
| Reproducibilidad | npm ci conserva el árbol bloqueado |
| SemVer | Actualizaciones compatibles primero; migraciones mayores aisladas |
| Auditoría | 12 → 7 → 5 → 4 → 2 → 0 alertas reportadas |
| CommonJS y ESM | require/module.exports frente a import/export default; configuración .mjs |
| Bundling | Vite transforma código y genera client/dist |
| CI/CD | GitHub Actions compila y publica artefactos |
| Secretos | .gitignore evita incorporar .env; no elimina secretos previamente versionados |
| Procesos y puertos | Express 3001, Vite 5173; Ctrl+C detiene servidores |
| HTTP y proxy | GET directo y a través de Vite devuelven el mismo contenido |
| Runtime y LTS | engines declara compatibilidad; NVM es opcional |
| Requerimientos | RF, RN, RNF y CA permiten trazabilidad |
## Evidencia registrada
Commits conocidos: 6b4fa9b (correcciones compatibles), db903aa (gitignore/dist), 5d43142 (backend), 4b8bdca (Router 7), d212112 (Vite 8). El diff posterior mostró conversión ESM y corrección de base aún locales en ese momento; confirmar commit final.
Build Vite 8 exitoso; auditorías completas y de producción sin alertas en la ejecución informada. Prueba JSON de Nodemailer no equivale a SMTP real. GET directo y proxy verificados. Las mediciones de arranque individuales no son benchmarks.
## Decisiones de aprendizaje
Conservar React 18 y Express 4 mientras resuelvan el problema. No instalar NVM ahora. No introducir TypeScript, Docker, colas o microservicios por moda; evaluar cuando exista una necesidad. Documentar deuda sin bloquear el desarrollo local.
## Próxima práctica: etapa 2
Comprender cohesión y acoplamiento; identificar responsabilidades en App.jsx; extraer componentes y páginas sin cambiar comportamiento; estudiar Repository y separar acceso a datos de HTTP.
## Plantilla para nuevas entradas
- Fecha y etapa:
- Problema:
- Concepto estudiado:
- Alternativas:
- Decisión y justificación:
- Implementación:
- Evidencia de pruebas:
- Limitaciones y aprendizaje transferible:
- Commit:

## Misión 002 — Regresión de la API y correo simulado

- API-011 compara la respuesta completa con una muestra fija de GET /api/portfolio capturada en 68f3437. Si cambia el contenido intencionalmente, revisar las diferencias antes de actualizar la muestra. Al migrar a datos dinámicos, usar datos de prueba controlados.
- API-012 y API-013 simulan éxito y rechazo de sendMail. El primer intento con import de Nodemailer no interceptó el transporte de CommonJS. createRequire permite intervenir la misma instancia que usa el servidor. Los formularios incompletos deben generar cero envíos.
- Evidencia local con Node 24.24.0. Pasaron las 10 pruebas previas y las 13 finales. Compilación correcta. Express (3001) y Vite (5173) devolvieron 200, tipo JSON y contenido idéntico a la muestra.
- La simulación verifica el manejo de respuestas de correo. La entrega por SMTP real queda fuera de esta prueba.

## Misión 003 — Repositorio estático

El controlador de GET /api/portfolio espera el resultado de portfolioRepository.getPortfolio() y lo convierte en una respuesta HTTP. El repositorio encapsula la lectura de portfolioData.js. El contrato asíncrono permite incorporar consultas a PostgreSQL más adelante y conservar el formato que recibe React.

API-011 protege la respuesta exitosa. API-014 simula un rechazo del repositorio y comprueba que el cliente recibe un mensaje genérico y estado 500. Verificamos directamente Express y el proxy de Vite porque la copia local del frontend puede ocultar fallos de la API.

## Misión 004 — Composición en React

App conserva el estado del envío para que el resultado siga visible al volver a Contacto. Las props son datos o funciones que el componente padre entrega a sus hijos. Home elige los primeros tres proyectos y Projects recorre el catálogo completo. Ambos pasan cada proyecto y su posición a ProjectCard para dibujar la misma tarjeta.

Vitest ejecuta tres pruebas de React con renderToStaticMarkup y StaticRouter. Estas funciones generan HTML para comprobar listas y enlaces sin navegador. Para verificar la interacción se compararon por separado las cuatro rutas en Chromium a 390 × 844 y 1440 × 900. Las ocho capturas y el HTML coincidieron antes y después con recursos externos bloqueados. El envío se simuló y se verificó el mensaje al salir y volver a Contacto.

## Misión 005 — Estados de carga y contacto

Un formulario controlado guarda los valores en el estado de React. App conserva el borrador al cambiar de ruta y lo limpia al recibir HTTP exitoso con success igual a true. Si se recarga la pestaña se pierde el estado en memoria. Un fallo de red deja el envío sin confirmar, por lo que el sistema evita reenvíos automáticos.

AbortController cancela la consulta al desmontar el componente. El tiempo de espera limita la carga a 15 segundos y el envío a 20. GitHub Pages usa la copia estática y un enlace de correo. BrowserRouter usa la ruta base de Vite para navegar bajo /portfolio-react/.

Los ocho archivos CSS se importan en orden para conservar la cascada. En Chromium se compararon las cuatro páginas a 390 y 1440 píxeles con la misma respuesta simulada y los recursos externos bloqueados. Coincidieron las ocho capturas. Se probaron localmente una carga fallida y su recuperación, un envío fallido y su reintento, y la versión estática sin solicitudes a la API.

## Misión 006 — TypeScript desde JavaScript y Python

### 1. Describir un proyecto

En JavaScript las tarjetas reciben un objeto. En Python lo representaríamos mediante un diccionario. Para explicar qué claves y valores esperamos, podemos usar TypedDict en Python e interface en TypeScript. Este ejemplo muestra dos campos del contrato completo de client/src/project.ts.

```python
from typing import TypedDict

class Proyecto(TypedDict):
    title: str
    technologies: list[str]
```

```ts
interface Proyecto {
  title: string;
  technologies: string[];
}
```

El campo opcional image?: string puede omitirse. Su equivalente en un TypedDict es image: NotRequired[str]. En cambio, demo_url sigue siendo obligatorio y el valor '#' indica que no hay demo. El contrato describe los datos actuales. Los campos de publicación se definirán al diseñar el CMS.

### 2. Pasar datos a React

En JavaScript escribíamos ProjectCard({ project, index }). La versión TSX agrega ProjectCardProps después de los parámetros desestructurados. En Python una función equivalente podría recibir project: Proyecto e index: int. TypeScript usa number y no garantiza por sí solo que el índice sea entero. Projects.tsx recibe Project[] y TypeScript deduce los tipos de project e index en map. El JSX y los estilos se conservan.

### 3. Distinguir revisión estática y validación real

En JavaScript ['React', 42] es una lista válida. Python también permite construirla. Un verificador como mypy marcaría el segundo elemento al asignarlo a list[str]. En TypeScript, tsc devuelve TS2322 al asignarlo a string[]. El compilador elimina las anotaciones al generar JavaScript. Al recibir JSON externo, isProject comprueba cada elemento con typeof, como haríamos en Python con all(isinstance(t, str) for t in technologies). El predicado value is Project indica al verificador qué tipo se confirmó si la función devuelve true.

### 4. Reproducir el experimento

1. Instalar con npm ci --include=dev y ejecutar npm run typecheck.
2. En un archivo temporal client/src/ejemplo.ts escribir const tecnologias: string[] = ['React', 42];
3. Ejecutar npm run typecheck. Reemplazar 42 por 'Flask' y repetir. Retirar el archivo temporal al finalizar.
4. Ejecutar npm test. El script pretest invoca tsc --noEmit antes de Vitest. La comprobación estricta cubre .ts y .tsx en client/src. Vite genera la aplicación con npm run build. El JavaScript restante y Express conservan sus pruebas.

En las siguientes migraciones, comparar el fragmento JavaScript previo, el equivalente en Python y el cambio TypeScript. Mostrar un error detectable y explicar qué sigue dependiendo de la ejecución.

## Misión 007 — Servicios y middleware (15/12/2026)
El controlador de contacto traduce HTTP; contactService valida campos y coordina contactMailer. next(error) deriva errores al middleware final de Express, que selecciona estado y mensaje sin exponer detalles internos. Se agregó un caso de JSON mal formado. Gabriel informó npm test y npm run build correctos en 788a596 y d397116; no se capturó el log completo. CI automático suspendido en portfolio-v2; pruebas locales con revisión asistida. SMTP real y recorrido visual final pendientes.

## Misión 6.2 — Identidad, transacción y formulario administrativo (18/12/2026)

React envía los campos de perfil mediante fetch a /api/admin/profile con cookie de sesión. Express utiliza requireAdmin y, en mutaciones, el guard CSRF y el validador antes de llamar al controlador. El servicio resuelve el único perfil, administra la transacción corta y aplica las reglas de negocio; el repositorio ejecuta SQL parametrizado en el mismo cliente. El formulario interpreta 404 como un perfil todavía sin crear; 409 como conflicto que requiere revisión. PATCH expresa cambios parciales: omitir ubicación la conserva; enviar ubicación null la limpia. La transacción evita la carrera de dos altas cuando no existe un perfil; el rol administrativo ya tiene los permisos necesarios. En una prueba PostgreSQL 17 desechable se confirmó un solo perfil creado cuando se solicitan dos altas simultáneas. La base real se valida con carga manual. Ver [evidencia y pasos](cms-perfil.md).
