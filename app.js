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

// Accessible, client-side search and filters for the public project catalogue.
(() => {
  const grid = document.querySelector("#project-grid");
  const search = document.querySelector("#project-search");
  const filters = [...document.querySelectorAll(".filter-chip")];
  const count = document.querySelector("#project-count");
  const empty = document.querySelector("#project-empty");
  if (!grid || !search || !count || !empty || !filters.length) return;

  const cards = [...grid.querySelectorAll(".project-card")];
  let activeFilter = "all";

  function updateProjects() {
    const term = search.value.trim().toLocaleLowerCase("es");
    let visible = 0;
    for (const card of cards) {
      const matchesFilter = activeFilter === "all" || card.dataset.category === activeFilter;
      const matchesSearch = !term || (card.dataset.search + " " + card.textContent).toLocaleLowerCase("es").includes(term);
      const show = matchesFilter && matchesSearch;
      card.hidden = !show;
      if (show) visible += 1;
    }
    count.textContent = visible + (visible === 1 ? " proyecto" : " proyectos");
    empty.hidden = visible !== 0;
  }

  search.addEventListener("input", updateProjects);
  for (const button of filters) {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "all";
      for (const candidate of filters) {
        const selected = candidate === button;
        candidate.classList.toggle("is-active", selected);
        candidate.setAttribute("aria-pressed", String(selected));
      }
      updateProjects();
    });
  }
  updateProjects();
})();




// Project cards: HTML is the fallback; live description/language/stars
// come from one GitHub API request, cached 6 h in localStorage.
(() => {
  const cards = [...document.querySelectorAll(".project-card a[href*='github.com/aratan/']")];
  if (!cards.length) return;
  const KEY = "sc256:repos", TTL = 6 * 3600e3;
  const apply = (repos) => {
    const byName = new Map(repos.map((r) => [r.name.toLowerCase(), r]));
    for (const link of cards) {
      const repo = byName.get(link.pathname.split("/").pop().toLowerCase());
      if (!repo) continue;
      const card = link.closest(".project-card");
      if (repo.description) card.querySelector("p").textContent = repo.description;
      const tag = card.querySelector(".project-card-top span:last-child");
      if (tag && repo.language) tag.textContent = repo.language.toUpperCase();
      link.href = repo.html_url;
      card.dataset.search = (card.dataset.search + " " + (repo.topics || []).join(" ")).trim();
    }
  };
  try {
    const cached = JSON.parse(localStorage.getItem(KEY) || "null");
    if (cached && Date.now() - cached.at < TTL) return apply(cached.repos);
  } catch {}
  fetch("https://api.github.com/users/aratan/repos?per_page=100&sort=pushed", {
    headers: { Accept: "application/vnd.github+json" }
  }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((repos) => {
    const slim = repos.filter((r) => !r.private && !r.fork).map((r) => ({
      name: r.name, description: r.description, language: r.language,
      html_url: r.html_url, topics: r.topics || []
    }));
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), repos: slim })); } catch {}
    apply(slim);
  }).catch(() => {}); // Sin red o con límite: quedan las tarjetas HTML.
})();

// WebMCP: live, read-only catalogue of selected public GitHub projects.
(() => {
  const modelContext = document.modelContext;
  const toolManager = window.toolManager;
  const api = modelContext?.registerTool ? modelContext : toolManager?.registerTool ? toolManager : null;
  if (!api) return;

  const controller = new AbortController();
  const signal = controller.signal;
  const OWNER = "aratan";
  const PROJECTS = [
    { slug: "MyGPT", title: "MyGPT", focus: "LLM local desarrollado en Rust, con backend CUDA experimental." },
    { slug: "decisor", title: "decisor", focus: "Cliente Go para obtener probabilidades estructuradas de modelos Ollama locales." },
    { slug: "strata-poly-Lora", title: "Strata Poly-LoRA", focus: "Implementación funcional probada con Qwen4 y varios adaptadores LoRA GGUF compatibles con Qwen4, cargados simultáneamente en STRATA; builds CUDA e HIP." },
    { slug: "nlpyoutubeBot", title: "NLPYouTubeBot", focus: "Bot de Telegram para analizar toxicidad en comentarios de YouTube mediante NLP." }
  ];
  const projectBySlug = new Map(PROJECTS.map((project) => [project.slug.toLowerCase(), project]));

  const projectSchema = {
    type: "object",
    properties: {
      slug: { type: "string" },
      name: { type: "string" },
      description: { type: "string" },
      focus: { type: "string" },
      url: { type: "string" },
      language: { type: "string" },
      stars: { type: "integer" },
      forks: { type: "integer" },
      updated_at: { type: "string" },
      license: { type: "string" },
      topics: { type: "array", items: { type: "string" } },
      default_branch: { type: "string" },
      pushed_at: { type: "string" },
      open_issues: { type: "integer" },
      homepage: { type: "string" },
      repository_state: { type: "string", enum: ["active", "archived"] }
    },
    required: ["slug", "name", "description", "focus", "url", "language", "stars", "forks", "updated_at", "license", "topics", "default_branch", "pushed_at", "open_issues", "homepage", "repository_state"],
    additionalProperties: false
  };

  async function githubJson(url, executionSignal) {
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" },
      signal: executionSignal || signal
    });
    if (response.status === 403 || response.status === 429) {
      throw new Error("GitHub ha limitado temporalmente las consultas públicas. Inténtalo más tarde.");
    }
    if (!response.ok) {
      throw new Error("GitHub respondió con HTTP " + response.status + " al consultar el catálogo.");
    }
    return response.json();
  }

  async function readProject(project, executionSignal) {
    const metadata = await githubJson(
      "https://api.github.com/repos/" + OWNER + "/" + encodeURIComponent(project.slug),
      executionSignal
    );
    if (metadata.private || metadata.archived) {
      throw new Error("El repositorio no está disponible en el catálogo público.");
    }
    return {
      slug: project.slug,
      name: metadata.name || project.title,
      description: metadata.description || project.focus,
      focus: project.focus,
      url: metadata.html_url,
      language: metadata.language || "No especificado",
      stars: metadata.stargazers_count || 0,
      forks: metadata.forks_count || 0,
      updated_at: metadata.updated_at || "",
      license: metadata.license?.spdx_id || "No especificada",
      topics: Array.isArray(metadata.topics) ? metadata.topics : [],
      default_branch: metadata.default_branch || "main",
      pushed_at: metadata.pushed_at || "",
      open_issues: metadata.open_issues_count || 0,
      homepage: metadata.homepage || "",
      repository_state: metadata.archived ? "archived" : "active"
    };
  }

  const definitions = [
    {
      name: "list-github-projects",
      title: "Listar proyectos públicos de GitHub",
      description: "Consulta el catálogo seleccionado de repositorios públicos de aratan y devuelve sus metadatos actuales directamente desde GitHub.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      outputSchema: {
        type: "object",
        properties: { projects: { type: "array", items: projectSchema }, source: { type: "string" } },
        required: ["projects", "source"],
        additionalProperties: false
      },
      execute: async (_input = {}, context = {}) => {
        const projects = await Promise.all(PROJECTS.map((project) => readProject(project, context.signal)));
        return { projects, source: "GitHub REST API; repositorios públicos seleccionados de aratan." };
      }
    },
    {
      name: "search-github-projects",
      title: "Buscar en proyectos de GitHub",
      description: "Busca proyectos del catálogo público por nombre, descripción, tecnología o área de trabajo.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Término de búsqueda: por ejemplo Rust, Go, IA, NLP o YouTube." }
        },
        required: ["query"],
        additionalProperties: false
      },
      outputSchema: {
        type: "object",
        properties: { query: { type: "string" }, projects: { type: "array", items: projectSchema } },
        required: ["query", "projects"],
        additionalProperties: false
      },
      execute: async ({ query }, context = {}) => {
        const term = String(query || "").trim().toLowerCase();
        if (!term) throw new Error("Indica un término para buscar.");
        const projects = await Promise.all(PROJECTS.map((project) => readProject(project, context.signal)));
        return {
          query: term,
          projects: projects.filter((project) =>
            [project.slug, project.name, project.description, project.focus, project.language, ...project.topics]
              .join(" ").toLowerCase().includes(term)
          )
        };
      }
    },
    {
      name: "get-github-project",
      title: "Consultar un proyecto de GitHub",
      description: "Obtiene metadatos actuales y un extracto del README de un repositorio público incluido en el catálogo SC256.",
      inputSchema: {
        type: "object",
        properties: {
          slug: {
            type: "string",
            enum: PROJECTS.map((project) => project.slug),
            description: "Identificador exacto del repositorio incluido en el catálogo."
          }
        },
        required: ["slug"],
        additionalProperties: false
      },
      outputSchema: {
        type: "object",
        properties: {
          project: projectSchema,
          readme_excerpt: { type: "string" },
          readme_url: { type: "string" },
          demonstrations: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, url: { type: "string" } },
              required: ["name", "url"],
              additionalProperties: false
            }
          }
        },
        required: ["project", "readme_excerpt", "readme_url", "demonstrations"],
        additionalProperties: false
      },
      execute: async ({ slug }, context = {}) => {
        const selected = projectBySlug.get(String(slug || "").toLowerCase());
        if (!selected) throw new Error("Ese repositorio no forma parte del catálogo público de SC256.");
        const project = await readProject(selected, context.signal);
        const rawUrl = "https://raw.githubusercontent.com/" + OWNER + "/" +
          encodeURIComponent(selected.slug) + "/" + encodeURIComponent(project.default_branch) + "/README.md";
        const response = await fetch(rawUrl, { signal: context.signal || signal });
        let readme = "";
        if (response.ok) readme = await response.text();
        const demonstrations = [];
        if (project.homepage) demonstrations.push({ name: "Web / demo del proyecto", url: project.homepage });
        const markdownLinks = [...readme.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)];
        for (const match of markdownLinks) {
          const label = match[1].trim();
          const url = match[2].replace(/&amp;/g, "&");
          if (/demo|live|play|preview|video|youtube|youtu\.be|pages\.dev|github\.io/i.test(label + " " + url) &&
              !demonstrations.some((item) => item.url === url)) {
            demonstrations.push({ name: label || "Demostración", url });
          }
          if (demonstrations.length >= 8) break;
        }
        return {
          project,
          readme_excerpt: readme.slice(0, 1800) || "No se ha podido obtener el README público.",
          readme_url: "https://github.com/" + OWNER + "/" + selected.slug + "#readme",
          demonstrations
        };
      }
    }
  ];

  const registration = Promise.allSettled(definitions.map((definition) => {
    if (api === modelContext) {
      return api.registerTool({
        name: definition.name,
        description: definition.description,
        inputSchema: definition.inputSchema,
        outputSchema: definition.outputSchema,
        annotations: { readOnlyHint: true },
        execute: definition.execute
      }, { signal });
    }
    return api.registerTool({
      name: definition.name,
      execute: definition.execute,
      naturalLanguageProperties: {
        title: definition.title,
        description: definition.description,
        inputSchema: definition.inputSchema,
        outputSchema: definition.outputSchema,
        annotations: { readOnlyHint: true }
      }
    }, { signal });
  }));

  api.waitForToolsUntil?.(registration);
  window.addEventListener("pagehide", () => controller.abort(), { once: true });
})();


// Local-only HTTP response-header presence checker. It never performs network requests.
(() => {
  const input = document.querySelector("#headers-input");
  const analyze = document.querySelector("#analyze-headers");
  const reset = document.querySelector("#reset-headers");
  const results = document.querySelector("#audit-results");
  const summary = document.querySelector("#audit-summary");
  if (!input || !analyze || !reset || !results || !summary) return;

  const example = input.value;
  const checks = [
    ["Content-Security-Policy", "Reduce el riesgo de ejecución/carga de contenido no esperado."],
    ["Strict-Transport-Security", "Indica al navegador que use HTTPS para el dominio."],
    ["X-Content-Type-Options", "Evita la interpretación MIME basada en contenido."],
    ["Referrer-Policy", "Limita la información enviada en la cabecera Referer."],
    ["Permissions-Policy", "Controla el acceso a determinadas capacidades del navegador."],
    ["Cross-Origin-Opener-Policy", "Aísla el contexto de navegación frente a otros orígenes."]
  ];

  analyze.addEventListener("click", () => {
    const found = new Set();
    for (const line of input.value.split(/\r?\n/)) {
      const match = line.match(/^\s*([!#$%&'*+.^_\x60|~0-9A-Za-z-]+)\s*:/);
      if (match) found.add(match[1].toLowerCase());
    }
    const present = checks.filter(([name]) => found.has(name.toLowerCase())).length;
    results.replaceChildren();
    for (const [name, description] of checks) {
      const exists = found.has(name.toLowerCase());
      const item = document.createElement("li");
      const label = document.createElement("span");
      const state = document.createElement("strong");
      label.textContent = name + " — " + description;
      state.textContent = exists ? "PRESENTE" : "NO DETECTADA";
      state.className = exists ? "audit-present" : "audit-missing";
      item.append(label, state);
      results.append(item);
    }
    summary.textContent = present + "/" + checks.length + " detectadas";
  });

  reset.addEventListener("click", () => {
    input.value = example;
    results.replaceChildren();
    const item = document.createElement("li");
    item.className = "audit-placeholder";
    item.textContent = "Ejemplo restaurado. Pulsa «Analizar cabeceras» para obtener el resultado.";
    results.append(item);
    summary.textContent = "Pendiente de análisis";
  });
})();


// Latest public YouTube uploads, synchronized server-side from the channel's official Atom feed.
(() => {
  const container = document.querySelector("#youtube-feed");
  const updated = document.querySelector("#youtube-feed-updated");
  if (!container) return;

  const renderStatus = (message) => {
    const status = document.createElement("p");
    status.className = "feed-status";
    status.textContent = message;
    container.replaceChildren(status);
    container.setAttribute("aria-busy", "false");
  };

  fetch("/videos.json", { headers: { Accept: "application/json" }, cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("Feed no disponible");
      return response.json();
    })
    .then((payload) => {
      if (!payload || !Array.isArray(payload.videos) || payload.videos.length === 0) {
        renderStatus("Todavía no hay publicaciones sincronizadas. Puedes consultar el canal directamente.");
        return;
      }

      const fragment = document.createDocumentFragment();
      for (const video of payload.videos.slice(0, 6)) {
        if (!/^[A-Za-z0-9_-]{11}$/.test(video.videoId || "")) continue;
        const card = document.createElement("a");
        card.className = "feed-card";
        card.href = "https://www.youtube.com/watch?v=" + video.videoId;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        const thumbnail = document.createElement("img");
        thumbnail.src = "https://i.ytimg.com/vi/" + video.videoId + "/mqdefault.jpg";
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        thumbnail.width = 320;
        thumbnail.height = 180;

        const title = document.createElement("strong");
        title.textContent = String(video.title || "Vídeo de SC256");
        const date = document.createElement("span");
        const published = new Date(video.published);
        date.textContent = Number.isNaN(published.getTime())
          ? "PUBLICACIÓN SC256"
          : published.toLocaleDateString("es-ES", { year: "numeric", month: "short", day: "numeric" });

        const action = document.createElement("small");
        action.textContent = "VER VÍDEO ↗";
        card.append(thumbnail, date, title, action);
        fragment.append(card);
      }

      if (!fragment.childNodes.length) {
        renderStatus("No se han encontrado publicaciones válidas. Puedes consultar el canal directamente.");
        return;
      }
      container.replaceChildren(fragment);
      container.setAttribute("aria-busy", "false");
      if (updated && payload.updatedAt) {
        const stamp = new Date(payload.updatedAt);
        if (!Number.isNaN(stamp.getTime())) {
          updated.textContent = "Feed oficial de YouTube · sincronizado " + stamp.toLocaleString("es-ES") + " · actualización cada seis horas.";
        }
      }
    })
    .catch(() => renderStatus("No se pudo cargar el feed ahora. El canal sigue disponible desde el enlace superior."));
})();


// Cursos de Udemy: tarjetas informativas que redirigen a Udemy.
// Sin iframe (Udemy lo bloquea con X-Frame-Options); datos vía proxy
// del Worker, cacheados 12 h en servidor.
(() => {
  const container = document.querySelector("#udemy-courses");
  const updated = document.querySelector("#udemy-courses-updated");
  if (!container) return;

  const renderStatus = (message) => {
    const status = document.createElement("p");
    status.className = "feed-status";
    status.textContent = message;
    container.replaceChildren(status);
    container.setAttribute("aria-busy", "false");
  };

  fetch("https://sc256-mcp.victor-arbiol.workers.dev/udemy-courses", {
    headers: { Accept: "application/json" }
  })
    .then((response) => {
      if (!response.ok) throw new Error("Cursos no disponibles");
      return response.json();
    })
    .then((payload) => {
      const courses = payload && Array.isArray(payload.courses) ? payload.courses : [];
      if (!courses.length) {
        renderStatus("Todavía no hay cursos publicados. Vuelve pronto.");
        return;
      }
      const fragment = document.createDocumentFragment();
      for (const course of courses.slice(0, 9)) {
        let url;
        try { url = new URL(course.url); } catch { continue; }
        if (!/(^|\.)udemy\.com$/.test(url.hostname)) continue;
        const card = document.createElement("a");
        card.className = "feed-card course-card";
        card.href = url.href;
        card.target = "_blank";
        card.rel = "noopener noreferrer";

        if (course.image) {
          const image = document.createElement("img");
          image.src = course.image;
          image.alt = "";
          image.loading = "lazy";
          image.width = 480;
          image.height = 270;
          card.append(image);
        }
        const meta = document.createElement("span");
        const rating = typeof course.rating === "number" && course.rating > 0
          ? "★ " + course.rating.toFixed(1).replace(".", ",")
          : "CURSO UDEMY";
        meta.textContent = course.price ? rating + " · " + course.price : rating;

        const title = document.createElement("strong");
        title.textContent = String(course.title || "Curso SC256");
        const action = document.createElement("small");
        action.textContent = "VER CURSO EN UDEMY ↗";
        card.append(meta, title, action);
        fragment.append(card);
      }
      if (!fragment.childNodes.length) {
        renderStatus("No se han encontrado cursos válidos ahora.");
        return;
      }
      container.replaceChildren(fragment);
      container.setAttribute("aria-busy", "false");
      if (updated && payload.updatedAt) {
        const stamp = new Date(payload.updatedAt);
        if (!Number.isNaN(stamp.getTime())) {
          updated.textContent = "Tarjetas informativas: el curso se abre en Udemy · actualizado " +
            stamp.toLocaleString("es-ES") + " · caché de 12 horas.";
        }
      }
    })
    .catch(() => renderStatus("No se pudieron cargar los cursos ahora. Inténtalo más tarde."));
})();
