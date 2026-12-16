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

## Validación pendiente
Ejecutar npm test (205 pruebas esperadas), npm run build y node --env-file=.env server/scripts/checkApiIntegration.js. Revisar visualmente las páginas, en particular trayectoria y estados vacíos. El cambio de fuente predeterminada no modifica .env local ni despliega producción. No marcar 4.9 cerrada hasta validar; activación real y retirada definitiva quedan condicionadas a contenido administrable.
