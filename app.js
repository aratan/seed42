const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-nav");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Abrir menú" : "Cerrar menú");
    navigation.classList.toggle("is-open", !isOpen);
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Abrir menú");
      navigation.classList.remove("is-open");
    });
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());


// WebMCP: expose public, read-only site capabilities to compatible browser agents.
(() => {
  const manager = window.toolManager;
  if (!manager || typeof manager.registerTool !== "function") return;

  const controller = new AbortController();
  const outputSchema = {
    type: "object",
    properties: {
      name: { type: "string" },
      description: { type: "string" },
      url: { type: "string" }
    },
    required: ["name", "description", "url"],
    additionalProperties: false
  };

  const tools = [
    {
      name: "get-site-overview",
      title: "Consultar SC256 Intel Lab",
      description: "Devuelve la identidad, propósito y enfoque público de SC256 Intel Lab.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      outputSchema: {
        type: "object",
        properties: {
          name: { type: "string" },
          purpose: { type: "string" },
          language: { type: "string" },
          website: { type: "string" }
        },
        required: ["name", "purpose", "language", "website"],
        additionalProperties: false
      },
      execute: async () => ({
        name: "SC256 Intel Lab",
        purpose: "Investigación independiente sobre ciberseguridad, inteligencia de amenazas, seguridad ofensiva controlada e inteligencia artificial local.",
        language: "Español",
        website: "https://seed42.uk"
      })
    },
    {
      name: "list-research-areas",
      title: "Consultar áreas de investigación",
      description: "Enumera las áreas públicas de trabajo de SC256 y explica el contenido de cada una.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      outputSchema: {
        type: "object",
        properties: {
          areas: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                description: { type: "string" }
              },
              required: ["name", "description"],
              additionalProperties: false
            }
          }
        },
        required: ["areas"],
        additionalProperties: false
      },
      execute: async () => ({
        areas: [
          { name: "Inteligencia", description: "Análisis de amenazas, tendencias, técnicas y superficie de exposición." },
          { name: "Seguridad ofensiva", description: "Pruebas controladas, herramientas, técnicas y validación práctica." },
          { name: "IA local", description: "Agentes, modelos locales y automatización bajo control propio." }
        ]
      })
    },
    {
      name: "get-official-links",
      title: "Obtener enlaces oficiales",
      description: "Devuelve los canales y recursos públicos enlazados desde SC256 Intel Lab.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      outputSchema: {
        type: "object",
        properties: {
          links: { type: "array", items: outputSchema }
        },
        required: ["links"],
        additionalProperties: false
      },
      execute: async () => ({
        links: [
          { name: "YouTube", description: "Laboratorios, análisis y demostraciones técnicas.", url: "https://www.youtube.com/@sc-256" },
          { name: "Instagram", description: "Actualizaciones, ideas y contenido breve.", url: "https://www.instagram.com/sc256intellab/" },
          { name: "Facebook", description: "Publicaciones y comunidad.", url: "https://www.facebook.com/sc256intellab" },
          { name: "Recursos", description: "Publicaciones y materiales descargables.", url: "https://aantv.gumroad.com" },
          { name: "Apoyar el laboratorio", description: "Contribuciones voluntarias para apoyar la investigación independiente.", url: "https://buymeacoffee.com/aratan6" },
          { name: "Vídeo recomendado", description: "Un SOC en casa con IA y herramientas gratuitas.", url: "https://youtu.be/medaKAczmWQ" },
          { name: "Repositorio web", description: "Código fuente de la web SC256.", url: "https://github.com/aratan/seed42" }
        ]
      })
    }
  ];

  const registration = Promise.allSettled(
    tools.map((tool) =>
      manager.registerTool(
        {
          name: tool.name,
          execute: tool.execute,
          naturalLanguageProperties: {
            title: tool.title,
            description: tool.description,
            inputSchema: tool.inputSchema,
            outputSchema: tool.outputSchema,
            annotations: { readOnlyHint: true }
          }
        },
        { signal: controller.signal }
      )
    )
  );

  manager.waitForToolsUntil?.(registration);
  window.addEventListener("pagehide", () => controller.abort(), { once: true });
})();
