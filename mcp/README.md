# SC256 MCP + MCP Apps

Servidor MCP remoto, sin Vercel, para exponer un catálogo curado de repositorios públicos de SC256. Incluye una interfaz MCP App para clientes compatibles.

## Qué ofrece

- `browse-sc256-projects`: devuelve el catálogo y abre el explorador visual.
- `search-sc256-projects`: busca por nombre, tecnología, descripción o área.
- `get-sc256-project`: devuelve metadatos, extracto del README y enlaces de demostración detectables.
- Transporte Streamable HTTP en `/mcp`.
- Estado de servicio en `/health`.

## Límites y seguridad

- Solo cuatro repositorios públicos explícitamente permitidos.
- Todas las herramientas son de solo lectura.
- No usa token de GitHub ni credenciales del usuario.
- No escribe en GitHub, no ejecuta código de terceros y no usa un modelo de IA.
- GitHub puede aplicar límites de tasa; el servicio los comunica sin intentar eludirlos.
- El endpoint inicial es público. No debe añadirse acceso a datos privados ni operaciones de escritura sin implementar autenticación y aprobación.

## Despliegue gratuito en Cloudflare Workers

Requisitos: Node.js 20+ y una cuenta gratuita de Cloudflare.

Desde este directorio:

```bash
npm install
npm run typecheck
npx wrangler login
npm run dev
```

Prueba local:
- `http://localhost:8787/health`
- MCP Inspector: `npx @modelcontextprotocol/inspector` y conecta a `http://localhost:8787/mcp`.

Publicación:

```bash
npm run deploy
```

Wrangler mostrará una URL del tipo `https://sc256-mcp.<cuenta>.workers.dev`. El endpoint MCP será esa URL más `/mcp`.

## Conectar desde un cliente MCP

Configura el endpoint remoto con transporte Streamable HTTP. Ejemplo conceptual:

```json
{
  "mcpServers": {
    "sc256": {
      "type": "http",
      "url": "https://sc256-mcp.<cuenta>.workers.dev/mcp"
    }
  }
}
```

Los clientes que soporten MCP Apps podrán mostrar el explorador visual al invocar `browse-sc256-projects`. Los demás recibirán el resultado JSON en texto.

## Coste

El código no requiere servicios de IA ni bases de datos. El plan gratuito de Workers tiene límites de uso; el coste depende del volumen y de las condiciones vigentes de Cloudflare. No se garantiza coste cero si se superan los límites gratuitos.

## Pruebas pendientes antes de producción

1. Instalar dependencias y ejecutar `npm run typecheck`.
2. Ejecutar `npm run dev` y probar `/health`, listado, búsqueda y ficha con MCP Inspector.
3. Probar el render de la MCP App en un host que implemente MCP Apps.
4. Desplegar y comprobar el endpoint público.
