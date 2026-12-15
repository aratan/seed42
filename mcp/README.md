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

## Despliegue actual

El servidor está desplegado en Cloudflare Workers:

- Health: https://sc256-mcp.victor-arbiol.workers.dev/health
- MCP Streamable HTTP: https://sc256-mcp.victor-arbiol.workers.dev/mcp
- El health check responde `ok`.
- Cloudflare está conectado al repositorio y redespliega automáticamente cuando hay cambios en `mcp/` que llegan a `main`.

El workflow de GitHub `.github/workflows/mcp-ci.yml` ejecuta `npm install`, `npm run typecheck` y `wrangler deploy --dry-run` para validar cambios. El despliegue real lo gestiona la integración de Cloudflare, no ese workflow.

## Desarrollo local

Requisitos: Node.js 20+.

Desde este directorio:

```bash
npm install
npm run typecheck
npm run dev
```

Prueba local:
- `http://localhost:8787/health`
- MCP Inspector: `npx @modelcontextprotocol/inspector` y conecta a `http://localhost:8787/mcp`.

El despliegue manual sigue disponible con `npm run deploy` si se necesita.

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

## Verificación operativa

- El propietario ha comprobado que `/health` responde `ok` en el endpoint público.
- El servidor anuncia tres herramientas de solo lectura y transporte Streamable HTTP.
- Para validar una integración cliente completa, conecta un cliente MCP a la URL `/mcp` y prueba listado, búsqueda, ficha y apertura de la MCP App.
- No se deben añadir repositorios privados, credenciales, herramientas de escritura ni ejecución de código sin rediseñar antes los límites de seguridad.
