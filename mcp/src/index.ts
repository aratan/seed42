import { createMcpHandler } from "agents/mcp/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import appHtml from "../mcp-app.html";

const OWNER = "aratan";
const RESOURCE_URI = "ui://sc256/project-explorer.html";
const RESOURCE_MIME_TYPE = "text/html;profile=mcp-app";
const PROJECTS = [
  {
    slug: "MyGPT",
    name: "MyGPT",
    focus: "LLM local desarrollado en Rust, con backend CUDA experimental."
  },
  {
    slug: "decisor",
    name: "decisor",
    focus: "Cliente Go para obtener probabilidades estructuradas de modelos Ollama locales."
  },
  {
    slug: "strata-poly-Lora",
    name: "strata-poly-Lora",
    focus: "Motor de inferencia LLM local con LoRA compatible con llama.cpp y API local."
  },
  {
    slug: "nlpyoutubeBot",
    name: "NLPYouTubeBot",
    focus: "Bot de Telegram para analizar toxicidad en comentarios de YouTube mediante NLP."
  }
] as const;

// --- Catálogo de productos digitales (UCP/AP2 level 2-3) -------------------
const PRODUCTS = [
  { id: "course-pentest-basico", type: "course", name: "Pentesting Básico", description: "Curso introductorio de pentesting y hacking ético.", price: null, currency: "EUR", stock: "unlimited", url: "https://www.udemy.com/course/pentesting-basico/", source: "udemy", tags: ["seguridad", "pentesting", "hacking-etico"] },
  { id: "course-linux-hardening", type: "course", name: "Linux Hardening", description: "Endurecimiento de sistemas Linux para producción.", price: null, currency: "EUR", stock: "unlimited", url: "https://www.udemy.com/course/linux-hardening/", source: "udemy", tags: ["seguridad", "linux", "hardening"] },
  { id: "course-ai-local", type: "course", name: "IA Local con LLMs", description: "Despliegue de modelos de lenguaje en infraestructura propia.", price: null, currency: "EUR", stock: "unlimited", url: "https://www.udemy.com/course/ai-local-llms/", source: "udemy", tags: ["ia", "llm", "local"] },
  { id: "lab-cyber-range", type: "service", name: "Lab Cyber Range Personalizado", description: "Entorno de laboratorio para práctica de seguridad con casos reales.", price: null, currency: "EUR", stock: "limited", contact: "https://seed42.uk/#agentes", tags: ["lab", "pentesting", "practica"] },
  { id: "consulting-security", type: "service", name: "Consultoría en Seguridad", description: "Auditoría y consultoría en seguridad informática.", price: null, currency: "EUR", stock: "limited", contact: "https://seed42.uk/#agentes", tags: ["consultoria", "auditoria", "seguridad"] },
  { id: "demo-ai-local", type: "demo", name: "Demo IA Local", description: "Acceso a demostración de IA local con modelos open source.", price: 0, currency: "EUR", stock: "unlimited", url: "https://seed42.uk/#agentes", tags: ["ia", "demo", "llm"] }
] as const;

type ProjectEntry = (typeof PROJECTS)[number];

const responseCache = new Map<string, { expiresAt: number; body: any }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function githubJson(url: string): Promise<any> {
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.body;

  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "SC256-MCP/0.1"
    }
  });
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub ha limitado temporalmente las consultas. Inténtalo más tarde.");
  }
  if (!response.ok) {
    throw new Error(`GitHub respondió con HTTP ${response.status}.`);
  }
  const body = await response.json();
  responseCache.set(url, { expiresAt: Date.now() + CACHE_TTL_MS, body });
  return body;
}

async function githubText(url: string): Promise<string> {
  const cacheKey = `text:${url}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return String(cached.body);

  const response = await fetch(url);
  if (!response.ok) return "";
  const body = await response.text();
  responseCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, body });
  return body;
}

async function readProject(entry: ProjectEntry) {
  const metadata = await githubJson(`https://api.github.com/repos/${OWNER}/${encodeURIComponent(entry.slug)}`);
  if (metadata.private || metadata.archived) {
    throw new Error("El repositorio no está disponible en el catálogo público.");
  }
  return {
    slug: entry.slug,
    name: metadata.name ?? entry.name,
    description: metadata.description ?? entry.focus,
    focus: entry.focus,
    url: metadata.html_url,
    language: metadata.language ?? "No especificado",
    stars: metadata.stargazers_count ?? 0,
    forks: metadata.forks_count ?? 0,
    updated_at: metadata.updated_at ?? "",
    pushed_at: metadata.pushed_at ?? "",
    open_issues: metadata.open_issues_count ?? 0,
    license: metadata.license?.spdx_id ?? "No especificada",
    topics: Array.isArray(metadata.topics) ? metadata.topics : [],
    homepage: typeof metadata.homepage === "string" && metadata.homepage.startsWith("https://") ? metadata.homepage : "",
    default_branch: metadata.default_branch ?? "main",
    repository_state: metadata.archived ? "archived" : "active"
  };
}

function textResult(value: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }]
  };
}

function createServer() {
  const server = new McpServer({
    name: "SC256 Intel Lab",
    version: "0.1.0"
  });

  server.registerTool(
    "browse-sc256-projects",
    {
      title: "Explorar proyectos SC256",
      description: "Abre el explorador visual SC256 y consulta los metadatos actuales de sus repositorios públicos seleccionados. Solo lectura.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
      _meta: { ui: { resourceUri: RESOURCE_URI } }
    },
    async () => {
      const projects = await Promise.all(PROJECTS.map(readProject));
      return textResult({
        source: "GitHub REST API",
        policy: "Catálogo público curado; solo lectura.",
        projects
      });
    }
  );

  server.registerTool(
    "search-sc256-projects",
    {
      title: "Buscar proyectos SC256",
      description: "Busca en el catálogo público SC256 por nombre, descripción, tecnología o área. Solo lectura.",
      inputSchema: z.object({ query: z.string().min(1).max(100) }),
      annotations: { readOnlyHint: true }
    },
    async ({ query }) => {
      const term = query.trim().toLowerCase();
      const projects = await Promise.all(PROJECTS.map(readProject));
      const matches = projects.filter((project) =>
        [project.slug, project.name, project.description, project.focus, project.language, ...project.topics]
          .join(" ").toLowerCase().includes(term)
      );
      return textResult({ query, count: matches.length, projects: matches });
    }
  );

  server.registerTool(
    "get-sc256-project",
    {
      title: "Consultar ficha de proyecto SC256",
      description: "Obtiene metadatos actuales, README y demostraciones detectables de un repositorio público permitido. Solo lectura.",
      inputSchema: z.object({ slug: z.enum(["MyGPT", "decisor", "strata-poly-Lora", "nlpyoutubeBot"]) }),
      annotations: { readOnlyHint: true }
    },
    async ({ slug }) => {
      const entry = PROJECTS.find((project) => project.slug === slug);
      if (!entry) throw new Error("Proyecto fuera del catálogo permitido.");
      const project = await readProject(entry);
      const rawUrl = `https://raw.githubusercontent.com/${OWNER}/${encodeURIComponent(slug)}/${encodeURIComponent(project.default_branch)}/README.md`;
      const readme = await githubText(rawUrl);
      const demonstrations: Array<{ name: string; url: string }> = [];
      if (project.homepage) demonstrations.push({ name: "Web / demo del proyecto", url: project.homepage });
      for (const match of readme.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
        const name = match[1].trim() || "Demostración";
        const url = match[2].replace(/&amp;/g, "&");
        if (/demo|live|play|preview|video|youtube|youtu\.be|pages\.dev|github\.io/i.test(name + " " + url) &&
            !demonstrations.some((item) => item.url === url)) {
          demonstrations.push({ name, url });
        }
        if (demonstrations.length >= 8) break;
      }
      return textResult({
        project,
        readme_excerpt: readme.slice(0, 3000) || "README no disponible.",
        readme_url: `https://github.com/${OWNER}/${slug}#readme`,
        demonstrations
      });
    }
  );

  // --- Herramientas de comercio (UCP level 2-3) ----------------------------
  server.registerTool(
    "browse-products",
    {
      title: "Catálogo de productos SC256",
      description: "Lista los productos digitales disponibles: cursos, labs, consultoría y demos.",
      inputSchema: z.object({ type: z.enum(["course", "service", "demo"]).optional() }),
      annotations: { readOnlyHint: true }
    },
    async ({ type }) => {
      const filtered = type ? PRODUCTS.filter((p) => p.type === type) : [...PRODUCTS];
      return textResult({ count: filtered.length, products: filtered });
    }
  );

  server.registerTool(
    "get-product",
    {
      title: "Ficha de producto SC256",
      description: "Obtiene la ficha detallada de un producto por su ID.",
      inputSchema: z.object({ id: z.string().min(1) }),
      annotations: { readOnlyHint: true }
    },
    async ({ id }) => {
      const product = PRODUCTS.find((p) => p.id === id);
      if (!product) throw new Error(`Producto no encontrado: ${id}`);
      return textResult(product);
    }
  );

  server.registerTool(
    "request-demo",
    {
      title: "Solicitar demo o contacto",
      description: "Registra una solicitud de demo, laboratorio o consultoría.",
      inputSchema: z.object({
        product_id: z.string().min(1),
        contact_email: z.string().email(),
        message: z.string().max(500).optional()
      }),
      annotations: { readOnlyHint: false, idempotentHint: false }
    },
    async ({ product_id, contact_email, message }) => {
      const product = PRODUCTS.find((p) => p.id === product_id);
      if (!product) throw new Error(`Producto no encontrado: ${product_id}`);
      const request_id = `sc256-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      return textResult({
        status: "received",
        request_id,
        product: { id: product.id, name: product.name },
        contact_email,
        message: message || null,
        next_steps: "SC256 revisará la solicitud y responderá por email.",
        ap2_note: "Cuando se active el procesamiento de pagos reales, esta solicitud generará un mandate AP2 firmado."
      });
    }
  );

  server.registerResource(
    "SC256 Project Explorer",
    RESOURCE_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      description: "Explorador interactivo de proyectos públicos de SC256.",
      _meta: {
        ui: {
          csp: {
            resourceDomains: ["https://esm.sh"]
          }
        }
      }
    },
    async () => ({
      contents: [{
        uri: RESOURCE_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: appHtml
      }]
    })
  );

  return server;
}


// --- Udemy courses (tarjetas informativas, sin iframe) ---------------------
// Udemy bloquea incrustar sus páginas/vídeos (X-Frame-Options), así que la
// web solo muestra tarjetas y redirige a Udemy. Este endpoint hace de proxy
// servidor (sin CORS en el navegador) y cachea 12 h para no agotar la API.
interface Env {
  UDEMY_API_TOKEN?: string;
}

const UDEMY_CACHE_SECONDS = 12 * 60 * 60; // 12 h
const UDEMY_ALLOWED_ORIGINS = new Set([
  "https://seed42.uk",
  "https://www.seed42.uk"
]);

// Respaldo si falta el secreto UDEMY_API_TOKEN o la API falla: cursos
// conocidos del instructor. Sin precio/valoración inventados.
const UDEMY_FALLBACK_COURSES = [
  "SOC open source con IA local: Wazuh, Suricata y Ollama",
  "IA y Computación Cuántica de cero a experto",
  "CI CD con GitDock",
  "OpenSimunator",
  "AAN stream desde cero"
].map((title) => ({
  title,
  url: "https://www.udemy.com/courses/search/?q=" + encodeURIComponent(title),
  image: "",
  price: "",
  rating: null as number | null
}));

function udemyCorsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": UDEMY_ALLOWED_ORIGINS.has(origin) ? origin : "https://seed42.uk",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin"
  };
}

function udemyJson(request: Request, body: unknown, cacheSeconds: number): Response {
  return Response.json(body, {
    headers: {
      ...udemyCorsHeaders(request),
      "Cache-Control": `public, max-age=${cacheSeconds}`
    }
  });
}

async function fetchUdemyCourses(env: Env) {
  if (!env.UDEMY_API_TOKEN) {
    return { source: "fallback", courses: UDEMY_FALLBACK_COURSES };
  }
  const api = new URL("https://www.udemy.com/instructor-api/v1/taught-courses/");
  api.searchParams.set(
    "fields[course]",
    "title,url,image_480x270,price,avg_rating,is_published"
  );
  api.searchParams.set("page_size", "50");
  const response = await fetch(api, {
    headers: {
      Authorization: `Bearer ${env.UDEMY_API_TOKEN}`,
      Accept: "application/json"
    }
  });
  if (!response.ok) throw new Error(`Udemy respondió HTTP ${response.status}`);
  const data: any = await response.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  const courses = results
    .filter((course: any) => course?.is_published !== false && course?.title)
    .map((course: any) => ({
      title: String(course.title),
      url: String(course.url ?? "").startsWith("http")
        ? String(course.url)
        : "https://www.udemy.com" + String(course.url ?? ""),
      image: String(course.image_480x270 ?? ""),
      price: String(course.price ?? ""),
      rating: typeof course.avg_rating === "number" ? course.avg_rating : null
    }));
  return { source: "udemy-instructor-api", courses };
}

async function handleUdemyCourses(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: udemyCorsHeaders(request) });
  }
  if (request.method !== "GET") {
    return udemyJson(request, { error: "Método no permitido" }, 0);
  }
  // Cache API de Cloudflare: una sola llamada a Udemy cada 12 h.
  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request("https://sc256-mcp.victor-arbiol.workers.dev/udemy-courses");
  const cached = await cache.match(cacheKey);
  if (cached) {
    const body = await cached.json();
    return udemyJson(request, body, UDEMY_CACHE_SECONDS);
  }
  let payload: { source: string; courses: unknown[] };
  try {
    payload = await fetchUdemyCourses(env);
  } catch {
    payload = { source: "fallback", courses: UDEMY_FALLBACK_COURSES };
  }
  const body = { ...payload, updatedAt: new Date().toISOString() };
  const toCache = Response.json(body, {
    headers: { "Cache-Control": `public, max-age=${UDEMY_CACHE_SECONDS}` }
  });
  ctx.waitUntil(cache.put(cacheKey, toCache));
  return udemyJson(request, body, UDEMY_CACHE_SECONDS);
}

const handler = createMcpHandler(createServer);

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === "/udemy-courses") {
      return handleUdemyCourses(request, env, ctx);
    }
    if (url.pathname === "/health") {
      return Response.json({
        service: "SC256 MCP",
        status: "ok",
        transport: "Streamable HTTP",
        tools: ["browse-sc256-projects", "search-sc256-projects", "get-sc256-project", "browse-products", "get-product", "request-demo"],
        access: "read-only + contact",
        ucp: "https://seed42.uk/.well-known/ucp"
      });
    }
    if (url.pathname === "/products") {
      return Response.json({ products: PRODUCTS });
    }
    if (url.pathname === "/.well-known/ucp") {
      return Response.json({
        ucp_version: "2026-01-01",
        merchant: { name: "SC256 Intel Lab", url: "https://seed42.uk" },
        capabilities: [
          { id: "catalog", transport: "mcp", endpoint: new URL(request.url).origin + "/mcp" },
          { id: "checkout", transport: "mcp", endpoint: new URL(request.url).origin + "/mcp" }
        ],
        payments: { ap2_supported: true, ap2_version: "0.1" }
      });
    }
    return handler(request, env, ctx);
  }
};