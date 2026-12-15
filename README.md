# SC256 Intel Lab

Sitio estático de SC256 Intel Lab: ciberseguridad, inteligencia, investigación técnica e IA local.

## Publicación

El sitio se sirve desde GitHub Pages con dominio personalizado `seed42.uk`. No requiere Node.js, compilación, servicios de IA ni dependencias de terceros para funcionar.

## Estructura

- `index.html`: contenido, metadatos SEO y datos estructurados.
- `styles.css`: estilos responsive y accesibilidad de movimiento reducido.
- `app.js`: navegación móvil, catálogo interactivo, mini auditoría local de cabeceras HTTP y herramientas WebMCP de solo lectura.
- `favicon.png`: icono de SC256.
- `robots.txt` y `sitemap.xml`: directivas básicas para buscadores.
- `docs/ESTRATEGIA-YOUTUBE.md`: líneas editoriales y proceso de reutilización de cada investigación.
- `mcp/`: servidor MCP remoto y MCP Apps, con despliegue separado en Cloudflare Workers.

## Privacidad y seguridad

- No se instala analítica de terceros ni se cargan modelos de IA en la web.
- El vídeo destacado usa el dominio de privacidad mejorada de YouTube y carga diferida.
- El buscador del catálogo funciona localmente en el navegador.
- WebMCP y el catálogo remoto están limitados a consultas públicas de solo lectura.
- No se ejecuta código introducido por visitantes.

## Validación antes de publicar cambios

1. Abrir la web en escritorio y móvil.
2. Probar navegación móvil y filtros/buscador del catálogo.
3. Comprobar el vídeo, enlaces externos y consola del navegador.
4. Verificar `robots.txt` y `sitemap.xml`.
5. Revisar la página pública después de que GitHub Pages propague el cambio.
