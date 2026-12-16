# 4.9 — Transición gradual a PostgreSQL

## Inventario
- server/data/portfolioData y repositories/portfolioRepository: fuente estática explícita, conservada durante transición y regresión.
- client/src/portfolioData: copia para GitHub Pages, importación diferida; sigue presente en el build, no contiene secretos.
- About: trayectoria antes fija; ahora usa education y experience del contrato público.
- Home: etiquetas profesionales fijas sustituidas por genéricas; foto profile.jpg y textos de interfaz conservados. Multimedia y rediseño quedan para etapas posteriores.
- Projects, Home, About: estados vacíos explícitos. App distingue 404 de otros fallos.
- No hay fallback silencioso de PostgreSQL a datos estáticos.

## Configuración
Sin PORTFOLIO_SOURCE, NODE_ENV=production selecciona postgres; otros entornos seleccionan static. Una configuración explícita prevalece. Mantener PORTFOLIO_SOURCE=static en despliegues existentes hasta disponer de contenido y perfil real; no desplegar esta rama sin verificar configuración. Para activar PostgreSQL, configurar DATABASE_URL, CA según entorno, PORTFOLIO_SOURCE=postgres y PORTFOLIO_PROFILE_ID de un perfil real existente. No migrar contenido automáticamente. Un perfil inexistente devuelve 404; un perfil existente sin listas devuelve 200 con listas vacías. Fallo de conexión devuelve 500 sin fallback.

GitHub Pages conserva su copia estática y contacto por correo. La retirada física de archivos y foto fija se difiere hasta definir destino de Pages, administración y multimedia. No se modifican permisos ni datos reales.

## Validación local — 16/12/2026
En f7c9484: 205/205 pruebas, 19 archivos, 10 scripts, typecheck correcto, build 184 ms con módulo estático separado de 2.33 kB; 12 escenarios HTTP/PostgreSQL aprobados y fixtures eliminados. GET directo en 3001 y proxy en 5173 devolvieron 200. Gabriel confirmó las cuatro vistas correctas en modo estático. Se resolvió el fallo local iniciando Express y restaurando PORTFOLIO_SOURCE=static en PowerShell, quitando el identificador temporal. Las variables del proceso prevalecen sobre .env. El pull produjo entradas duplicadas en FETCH_HEAD; se indicó merge --ff-only sobre origin/portfolio-v2. No se verificó la causa de duplicación. No se realizó revisión visual con PostgreSQL ni envío SMTP real. Activación real y retirada definitiva quedan condicionadas a contenido administrable.
