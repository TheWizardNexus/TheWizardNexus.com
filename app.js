document.documentElement.classList.add("js");

const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const shortDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const monthDayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthFormatter = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const timestampFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

const state = {
  projects: null,
  projectFilter: "all",
  projectQuery: "",
  repositories: null,
  repoKind: "all",
  repoLanguage: "all",
  repoQuery: "",
  repoSort: "updated",
  npm: null,
  npmHistory: null,
  linkedin: null,
  chart: null,
  chartPlot: null,
  chartHoverIndex: null,
  requestedLoads: new Set(),
  completedLoads: new Set(),
  failedLoads: new Set(),
  timestamps: [],
};

const menuButton = document.querySelector(".menu-button");
const navigation = document.querySelector("#primary-navigation");

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function formatDate(value) {
  return value ? shortDateFormatter.format(new Date(`${value}T00:00:00Z`)) : "date unavailable";
}

function formatMonthDay(value) {
  return value ? monthDayFormatter.format(new Date(`${value}T00:00:00Z`)) : "Not available";
}

function formatTimestamp(value) {
  return value ? timestampFormatter.format(new Date(value)) : "time unavailable";
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${path}`);
  return response.json();
}

function markCurrentPage() {
  const current = location.pathname.split("/").pop() || "index.html";
  const section = current.startsWith("service-") ? "work.html" : `${document.body.dataset.page || ""}.html`;
  for (const link of navigation?.querySelectorAll("a[href]") || []) {
    if ([current, section].includes(link.getAttribute("href"))) link.setAttribute("aria-current", "page");
  }
}

function wireMenu() {
  if (!menuButton || !navigation) return;
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    navigation.dataset.open = String(open);
  });
  navigation.addEventListener("click", (event) => {
    if (!event.target.closest("a")) return;
    menuButton.setAttribute("aria-expanded", "false");
    navigation.dataset.open = "false";
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || navigation.dataset.open !== "true") return;
    menuButton.setAttribute("aria-expanded", "false");
    navigation.dataset.open = "false";
    menuButton.focus();
  });
  document.addEventListener("pointerdown", (event) => {
    if (navigation.dataset.open !== "true" || navigation.contains(event.target) || menuButton.contains(event.target)) return;
    menuButton.setAttribute("aria-expanded", "false");
    navigation.dataset.open = "false";
  });
}

function registerLoad(name) {
  state.requestedLoads.add(name);
}

function completeLoad(name, timestamp = null, failed = false) {
  state.completedLoads.add(name);
  if (failed) state.failedLoads.add(name);
  if (timestamp && Number.isFinite(Date.parse(timestamp))) state.timestamps.push(Date.parse(timestamp));
  updateFreshness();
}

function updateFreshness() {
  const freshness = document.querySelector("#freshness");
  if (!freshness) return;
  const allComplete = [...state.requestedLoads].every((name) => state.completedLoads.has(name));
  if (!state.timestamps.length) {
    if (allComplete) freshness.textContent = "The live snapshot is temporarily unavailable; every published route remains usable.";
    return;
  }
  const latest = new Date(Math.max(...state.timestamps));
  const label = allComplete
    ? state.failedLoads.size ? "Partial public snapshot refreshed" : "Public snapshot refreshed"
    : "Available public data refreshed";
  freshness.innerHTML = `<span aria-hidden="true"></span> ${label} ${escapeHtml(formatTimestamp(latest.toISOString()))}`;
}

const projectPathways = [
  {
    id: "map",
    code: "01",
    title: "Map the Nexus",
    description: "The interactive map for seeing the wider ecosystem and the relationships beyond the public sites.",
  },
  {
    id: "guide",
    code: "02",
    title: "Guide & evaluate",
    description: "Principles, model foundations, evaluation methods, and reflective writing that connect human judgment with meaning.",
  },
  {
    id: "build",
    code: "03",
    title: "Build & connect",
    description: "The operating environment, development tools, data, communication, discovery, and knowledge infrastructure.",
  },
  {
    id: "apply",
    code: "04",
    title: "Applied systems",
    description: "Systems that apply the shared foundations to behavioral health, investigations, human defense, and legal work.",
  },
];

function projectMatchesFilter(project) {
  return state.projectFilter === "all" || project.pathway === state.projectFilter;
}

function projectMaturityLabel(project) {
  return [project.maturity || project.stage, project.version].filter(Boolean).join(" · ");
}

function renderProjectCard(project) {
  const maturity = projectMaturityLabel(project);
  const storeLink = project.storeUrl
    ? `<a class="secondary" href="${escapeHtml(project.storeUrl)}" target="_blank" rel="noopener">Chrome Web Store ↗</a>`
    : "";
  const links = [storeLink].filter(Boolean).join("");

  const mediaBadge = project.slug === "dbopfs"
    ? '<span class="dbopfs-banner-brand" aria-hidden="true"><img class="dbopfs-banner-logo" src="assets/dbopfs-logo.svg" alt=""><span class="dbopfs-banner-name">DBOPFS</span><span class="dbopfs-banner-subtitle">A browser-native database,<br>written in files.</span><span class="dbopfs-banner-signature">THE WIZARD NEXUS</span></span>'
    : project.slug === "dbopfs-studio"
      ? '<span class="project-logo-badge" aria-hidden="true"><img src="assets/dbopfs-studio-logo.svg" width="28" height="28" alt=""><span>DBOPFS Studio</span></span>'
      : project.slug === "twin-bridge"
        ? '<span class="project-logo-badge" aria-hidden="true"><img src="assets/twin-bridge-logo.png" width="28" height="28" alt=""><span>TWiN’s Bridge</span></span>'
        : "";

  return `<article class="project-card" id="project-${escapeHtml(project.slug)}" data-project-slug="${escapeHtml(project.slug)}" data-accent="${escapeHtml(project.accent)}">
      <div class="project-media">
        <span class="image-fallback">${escapeHtml(project.name)}</span>
        <img class="banner-art" src="${escapeHtml(project.image)}" alt="">
        ${mediaBadge}
      </div>
      <div class="project-body">
        <p class="project-relationship">${escapeHtml(project.relationship || project.category)}</p>
        <div class="card-kicker"><span>${escapeHtml(project.category)}</span><span class="project-status">${escapeHtml(maturity)}</span></div>
        <h3><a class="project-tile-link" href="${escapeHtml(project.url)}">${escapeHtml(project.name)}</a></h3>
        <p>${escapeHtml(project.description)}</p>
        <p class="project-boundaries"><span>${escapeHtml(project.sourceStatus)}</span>${project.deployment ? `<span>${escapeHtml(project.deployment)}</span>` : ""}</p>
        ${links ? `<div class="card-links">${links}</div>` : ""}
      </div>
    </article>`;
}

const projectDisplayOrder = ["ax","astrolabe","arcane-os","arcane-os-sdk","twin-bridge","roshi-mcp-suite","precrisis","boss-libraries","warrior-spirit-companion","twin-compass","kempo","life-first-framework","toshokann","sde","spellwire","scamurai","dbopfs","dbopfs-studio","redress","sentinel","zen-sentry-foundation","starbeards-library","starbeards-coloring","the-rabbit-war","mystics-and-minds"];

function renderProjects() {
  const grid = document.querySelector("#project-grid");
  if (!grid || !state.projects) return;
  const query = state.projectQuery.trim().toLowerCase();
  const filtered = state.projects.published.filter((project) => {
    const haystack = [project.name, project.category, project.pathway, project.relationship, project.stage, project.maturity, project.version, project.deployment, project.description, project.sourceStatus, project.sourceBoundary].join(" ").toLowerCase();
    return projectMatchesFilter(project) && (!query || haystack.includes(query));
  });

  setText("project-result-count", `${numberFormatter.format(filtered.length)} public ${filtered.length === 1 ? "site" : "sites"}${query || state.projectFilter !== "all" ? " match this pathway" : " across four connected pathways"}.`);
  if (!filtered.length) {
    grid.innerHTML = '<p class="result-count">No public site matches this pathway.</p>';
    return;
  }

  const ordered = filtered.toSorted((a, b) => {
    const aIndex = projectDisplayOrder.indexOf(a.slug);
    const bIndex = projectDisplayOrder.indexOf(b.slug);
    return (aIndex < 0 ? Infinity : aIndex) - (bIndex < 0 ? Infinity : bIndex);
  });
  grid.innerHTML = '<div class="project-grid">' + ordered.map(renderProjectCard).join("") + '</div>';

  for (const image of grid.querySelectorAll("img")) {
    const media = image.closest(".project-media");
    const showImage = () => media?.classList.add("image-loaded");
    if (image.complete && image.naturalWidth > 0) showImage();
    else image.addEventListener("load", showImage, { once: true });
    image.addEventListener("error", () => media?.classList.add("image-error"), { once: true });
  }
}

function renderLaunchQueue() {
  const list = document.querySelector("#launch-list");
  if (!list || !state.projects) return;
  list.innerHTML = state.projects.publishingNext.map((project) => {
    const overview = project.overviewUrl ? `<a href="${escapeHtml(project.overviewUrl)}">Open official overview ↗</a>` : "";
    return `<article class="launch-item"><div><strong>${escapeHtml(project.name)}</strong><small>${escapeHtml(project.stage || "Forming")}</small></div><div><span>${escapeHtml(project.description)}</span>${overview}</div></article>`;
  }).join("");
}

function renderProjectSummary() {
  if (!state.projects) return;
  setText("project-total", numberFormatter.format(state.projects.published.length));
  setText("mapped-points", numberFormatter.format(state.projects.mapSnapshot.points));
  setText("mapped-relationships", numberFormatter.format(state.projects.mapSnapshot.relationships));
  setText("public-project-repo-total", numberFormatter.format(state.projects.published.filter((project) => project.repositoryUrl && project.sourceBoundary === "Public repository").length));
  setText("next-total", numberFormatter.format(state.projects.publishingNext.length));
  for (const element of document.querySelectorAll("[data-project-total]")) element.textContent = numberFormatter.format(state.projects.published.length);
  for (const element of document.querySelectorAll("[data-mapped-points]")) element.textContent = numberFormatter.format(state.projects.mapSnapshot.points);
  for (const element of document.querySelectorAll("[data-mapped-relationships]")) element.textContent = numberFormatter.format(state.projects.mapSnapshot.relationships);
  renderProjects();
  renderLaunchQueue();
}

async function loadProjects() {
  registerLoad("projects");
  try {
    state.projects = await fetchJson("data/projects.json");
    renderProjectSummary();
    completeLoad("projects", state.projects.generatedAt);
  } catch (error) {
    setText("project-result-count", "The project directory is temporarily unavailable.");
    completeLoad("projects", null, true);
    console.error("Unable to load the project directory.", error);
  }
}

function sortedRepositories(repositories) {
  return [...repositories].sort((left, right) => {
    if (state.repoSort === "stars") return right.stars - left.stars || left.name.localeCompare(right.name);
    if (state.repoSort === "name") return left.name.localeCompare(right.name);
    return new Date(right.updatedAt) - new Date(left.updatedAt);
  });
}

function repoMatchesKind(repo) {
  if (state.repoKind === "fork") return repo.fork;
  if (state.repoKind === "original") return !repo.fork;
  if (state.repoKind === "archived") return repo.archived;
  return true;
}

function renderRepositories() {
  const grid = document.querySelector("#repo-grid");
  if (!grid || !state.repositories) return;
  const query = state.repoQuery.trim().toLowerCase();
  const filtered = sortedRepositories(state.repositories.repositories.filter((repo) => {
    const haystack = [repo.name, repo.description, repo.explanation, repo.language, ...(repo.topics || [])].join(" ").toLowerCase();
    return repoMatchesKind(repo)
      && (state.repoLanguage === "all" || repo.language === state.repoLanguage)
      && (!query || haystack.includes(query));
  }));

  setText("repo-result-count", `${numberFormatter.format(filtered.length)} of ${numberFormatter.format(state.repositories.counts.total)} public ${filtered.length === 1 ? "repository" : "repositories"} shown.`);
  if (!filtered.length) {
    grid.innerHTML = '<p class="result-count">No public repository matches these filters.</p>';
    return;
  }

  grid.innerHTML = filtered.map((repo) => {
    const hasCustomHomepage = Boolean(repo.homepage) && !/^https?:\/\/(?:www\.)?(?:github\.com|[\w-]+\.github\.io)\b/i.test(repo.homepage);
    const homepage = hasCustomHomepage ? `<a href="${escapeHtml(repo.homepage)}">Open live site ↗</a>` : "";
    const flags = [repo.fork ? "Fork" : "Non-fork", repo.archived ? "Archived" : null].filter(Boolean).join(" · ");
    return `<article class="repo-card">
      <div class="card-kicker"><span>${escapeHtml(flags)}</span><span>Updated ${escapeHtml(formatDate(repo.updatedAt.slice(0, 10)))}</span></div>
      <h3>${escapeHtml(repo.name)}</h3>
      <p>${escapeHtml(repo.explanation)}</p>
      <div class="repo-meta"><span class="language">${escapeHtml(repo.language)}</span><span>★ ${numberFormatter.format(repo.stars)}</span><span>⑂ ${numberFormatter.format(repo.forks)}</span><span>${escapeHtml(repo.license || "License not declared")}</span></div>
      <div class="repo-links"><a href="${escapeHtml(repo.url)}">Inspect code ↗</a>${homepage}</div>
    </article>`;
  }).join("");
}

function renderRepositorySummary() {
  if (!state.repositories) return;
  const { counts, repositories } = state.repositories;
  setText("repo-total-hero", numberFormatter.format(counts.total));
  setText("repo-total", numberFormatter.format(counts.total));
  setText("repo-original", numberFormatter.format(counts.original));
  setText("repo-stars", numberFormatter.format(counts.stars));
  const latest = [...repositories].sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))[0];
  setText("repo-updated", latest ? formatMonthDay(latest.updatedAt.slice(0, 10)) : "Not available");
  const languageSelect = document.querySelector("#repo-language");
  if (languageSelect) {
    const languages = [...new Set(repositories.map((repo) => repo.language).filter(Boolean))].sort();
    languageSelect.innerHTML = '<option value="all">All languages</option>' + languages.map((language) => `<option value="${escapeHtml(language)}">${escapeHtml(language)}</option>`).join("");
  }
  renderRepositories();
}

async function loadRepositories() {
  registerLoad("repositories");
  try {
    state.repositories = await fetchJson("data/repos.json");
    renderRepositorySummary();
    completeLoad("repositories", state.repositories.generatedAt);
  } catch (error) {
    setText("repo-result-count", "The public repository snapshot is temporarily unavailable.");
    completeLoad("repositories", null, true);
    console.error("Unable to load the repository atlas.", error);
  }
}

function drawChart() {
  const frame = document.querySelector("#chart-frame");
  const canvas = document.querySelector("#npm-chart");
  if (!frame || !canvas || !state.chart?.points.length) return;
  const { points } = state.chart;
  const width = Math.max(frame.clientWidth, 300);
  const height = Math.max(frame.clientHeight, 260);
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const context = canvas.getContext("2d");
  context.scale(density, density);

  const padding = { top: 24, right: 22, bottom: 42, left: width < 500 ? 48 : 62 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maximum = Math.max(...points.map((point) => point.value), 0);
  const ceiling = maximum > 0 ? maximum * 1.08 : 1;
  const xFor = (index) => padding.left + ((points.length === 1 ? 0.5 : index / (points.length - 1)) * plotWidth);
  const yFor = (value) => padding.top + plotHeight - ((value / ceiling) * plotHeight);

  context.clearRect(0, 0, width, height);
  context.font = "650 14px ui-monospace, SFMono-Regular, Consolas, monospace";
  context.textAlign = "right";
  context.textBaseline = "middle";
  context.fillStyle = "#6f8491";
  for (let tick = 0; tick <= 4; tick += 1) {
    const ratio = tick / 4;
    const y = padding.top + plotHeight * ratio;
    context.strokeStyle = "rgba(177,208,220,0.1)";
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    context.fillText(compactFormatter.format(Math.round(ceiling * (1 - ratio))), padding.left - 8, y);
  }

  const monthIndexes = [];
  points.forEach((point, index) => {
    if (index === 0 || point.date.slice(5, 7) !== points[index - 1].date.slice(5, 7)) monthIndexes.push(index);
  });
  const labels = width < 500 ? monthIndexes.filter((_, index) => index % 2 === 0) : monthIndexes;
  context.textAlign = "center";
  context.textBaseline = "top";
  for (const index of labels) context.fillText(monthFormatter.format(new Date(`${points[index].date}T00:00:00Z`)), xFor(index), height - padding.bottom + 12);

  const coordinates = points.map((point, index) => ({ x: xFor(index), y: yFor(point.value) }));
  const area = context.createLinearGradient(0, padding.top, 0, height - padding.bottom);
  area.addColorStop(0, "rgba(108,224,220,0.32)");
  area.addColorStop(1, "rgba(101,191,231,0.01)");
  context.beginPath();
  coordinates.forEach(({ x, y }, index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.lineTo(coordinates.at(-1).x, height - padding.bottom);
  context.lineTo(coordinates[0].x, height - padding.bottom);
  context.closePath();
  context.fillStyle = area;
  context.fill();

  const line = context.createLinearGradient(padding.left, 0, width - padding.right, 0);
  line.addColorStop(0, "#7ed7a6");
  line.addColorStop(0.55, "#6ce0dc");
  line.addColorStop(1, "#8f91ff");
  context.beginPath();
  coordinates.forEach(({ x, y }, index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.strokeStyle = line;
  context.lineWidth = 2.3;
  context.lineJoin = "round";
  context.stroke();

  const peakIndex = points.reduce((best, point, index) => point.value > points[best].value ? index : best, 0);
  const highlighted = state.chartHoverIndex ?? peakIndex;
  const point = coordinates[highlighted];
  context.strokeStyle = state.chartHoverIndex === null ? "rgba(223,195,124,0.45)" : "rgba(108,224,220,0.4)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(point.x, padding.top);
  context.lineTo(point.x, height - padding.bottom);
  context.stroke();
  context.fillStyle = state.chartHoverIndex === null ? "#dfc37c" : "#6ce0dc";
  context.beginPath();
  context.arc(point.x, point.y, 4.3, 0, Math.PI * 2);
  context.fill();

  state.chartPlot = { width, padding, plotWidth, coordinates };
  canvas.setAttribute("aria-label", `${numberFormatter.format(points.reduce((sum, item) => sum + item.value, 0))} official npm range downloads from ${formatDate(points[0].date)} through ${formatDate(points.at(-1).date)}. A complete daily table follows the chart.`);
}

function updateChartTooltip(event) {
  const canvas = document.querySelector("#npm-chart");
  const tooltip = document.querySelector("#chart-tooltip");
  if (!canvas || !tooltip || !state.chart?.points.length || !state.chartPlot) return;
  const bounds = canvas.getBoundingClientRect();
  const localX = Math.max(state.chartPlot.padding.left, Math.min(event.clientX - bounds.left, state.chartPlot.width - state.chartPlot.padding.right));
  const ratio = (localX - state.chartPlot.padding.left) / state.chartPlot.plotWidth;
  const index = Math.max(0, Math.min(state.chart.points.length - 1, Math.round(ratio * (state.chart.points.length - 1))));
  if (state.chartHoverIndex !== index) {
    state.chartHoverIndex = index;
    drawChart();
  }
  const point = state.chart.points[index];
  const coordinate = state.chartPlot.coordinates[index];
  tooltip.innerHTML = `<b>${escapeHtml(formatDate(point.date))}</b>${numberFormatter.format(point.value)} downloads`;
  tooltip.hidden = false;
  tooltip.style.left = `${Math.max(8, Math.min(coordinate.x + 10, state.chartPlot.width - 155))}px`;
  tooltip.style.top = `${Math.max(8, coordinate.y - 26)}px`;
}

function hideChartTooltip() {
  const tooltip = document.querySelector("#chart-tooltip");
  if (tooltip) tooltip.hidden = true;
  state.chartHoverIndex = null;
  drawChart();
}

function renderNpm() {
  if (!state.npm || !state.npmHistory) return;
  const history = state.npmHistory;
  const fromYear = history.period.availableFrom.slice(0, 4);
  const untilYear = history.period.availableUntil.slice(0, 4);
  setText("npm-chart-kicker", fromYear === untilYear ? `Official ${fromYear} range` : `Official ${fromYear}–${untilYear} range`);
  setText("npm-history-total", numberFormatter.format(history.total));
  setText("npm-week", numberFormatter.format(state.npm.totals.week));
  setText("npm-month", numberFormatter.format(state.npm.totals.month));
  setText("npm-year", numberFormatter.format(state.npm.totals.year));
  setText("npm-chart-period", `${formatDate(history.period.availableFrom)}–${formatDate(history.period.availableUntil)} · official daily range series`);
  setText("npm-first-day", history.firstRecordedDay ? `${formatDate(history.firstRecordedDay.date)} · ${numberFormatter.format(history.firstRecordedDay.downloads)}` : "No recorded downloads");
  setText("npm-peak-day", history.peakDay ? `${formatDate(history.peakDay.date)} · ${numberFormatter.format(history.peakDay.downloads)}` : "No recorded downloads");
  setText("npm-coverage", `${numberFormatter.format(history.dates.length)} official range days · ${numberFormatter.format(history.packageCount)} ${history.packageCount === 1 ? "module" : "modules"}`);

  const refreshed = `refreshed ${formatTimestamp(history.generatedAt)}`;
  if (!history.dataQuality.referenceAvailable) {
    setText("npm-status", `Official npm range series is authoritative; optional npm-stat comparison unavailable · ${refreshed}`);
  } else if (history.dataQuality.exactMatch) {
    setText("npm-status", `Official npm range series is authoritative; optional npm-stat comparison matches point for point · ${refreshed}`);
  } else {
    setText("npm-status", `Official npm range series remains published unchanged; optional npm-stat comparison differs · ${refreshed}`);
  }

  const caption = document.querySelector("#npm-daily-caption");
  const body = document.querySelector("#npm-daily-body");
  const packages = document.querySelector("#package-list");
  if (caption) caption.textContent = `Official daily npm range downloads for all maintained modules from ${formatDate(history.period.availableFrom)} through ${formatDate(history.period.availableUntil)}`;
  if (body) body.innerHTML = history.dates.map((date, index) => `<tr><th scope="row"><time datetime="${escapeHtml(date)}">${escapeHtml(formatDate(date))}</time></th><td>${numberFormatter.format(history.overall[index])}</td></tr>`).join("");
  if (packages) packages.innerHTML = state.npm.packages.map((pkg) => `<article class="package-row"><div><strong>${escapeHtml(pkg.name)} · v${escapeHtml(pkg.version)}</strong><span>${escapeHtml(pkg.description)} · ${escapeHtml(pkg.license || "license not listed")} · ${numberFormatter.format(pkg.downloads.year)} rolling-year downloads</span></div><a href="${escapeHtml(pkg.links.npm)}">NPM ↗</a></article>`).join("");

  state.chart = { points: history.dates.map((date, index) => ({ date, value: history.overall[index] })) };
  drawChart();
}

async function loadNpm() {
  registerLoad("npm");
  try {
    [state.npm, state.npmHistory] = await Promise.all([
      fetchJson("data/npm-stats.json"),
      fetchJson("data/npm-history.json"),
    ]);
    renderNpm();
    completeLoad("npm", state.npmHistory.generatedAt);
  } catch (error) {
    setText("npm-status", "Official NPM telemetry is temporarily unavailable.");
    const body = document.querySelector("#npm-daily-body");
    const canvas = document.querySelector("#npm-chart");
    if (body) body.innerHTML = '<tr><td colspan="2">Daily values are temporarily unavailable.</td></tr>';
    if (canvas) canvas.setAttribute("aria-label", "Official NPM telemetry is temporarily unavailable; the static rolling totals remain visible.");
    completeLoad("npm", null, true);
    console.error("Unable to load verified NPM telemetry.", error);
  }
}

function renderLinkedIn() {
  if (!state.linkedin) return;
  const profiles = Object.fromEntries(state.linkedin.profiles.map((profile) => [profile.key, profile]));
  setText("linkedin-jz-followers", numberFormatter.format(profiles.jz.followers));
  setText("linkedin-roshi-followers", numberFormatter.format(profiles.roshi.followers));
  setText("linkedin-company-followers", numberFormatter.format(state.linkedin.organization.followers));
  setText("linkedin-company-employees", numberFormatter.format(state.linkedin.organization.listedEmployees));
  for (const element of document.querySelectorAll("[data-linkedin-profile]")) {
    const value = element.dataset.linkedinProfile === "company"
      ? state.linkedin.organization.followers
      : profiles[element.dataset.linkedinProfile]?.followers;
    if (Number.isSafeInteger(value)) element.textContent = numberFormatter.format(value);
  }
  for (const element of document.querySelectorAll("[data-linkedin-employees]")) element.textContent = numberFormatter.format(state.linkedin.organization.listedEmployees);
  for (const element of document.querySelectorAll("[data-linkedin-observed]")) element.textContent = formatDate(state.linkedin.observedOn);
  setText("linkedin-status", `Dated LinkedIn profile and company-page snapshot observed ${formatDate(state.linkedin.observedOn)}; not a live API feed and not a measure of unique reach or impact.`);
}

async function loadLinkedIn() {
  registerLoad("linkedin");
  try {
    state.linkedin = await fetchJson("data/linkedin-stats.json");
    renderLinkedIn();
    completeLoad("linkedin", state.linkedin.generatedAt);
  } catch (error) {
    setText("linkedin-status", "The dated LinkedIn snapshot is temporarily unavailable; direct profile links remain available.");
    completeLoad("linkedin", null, true);
    console.error("Unable to load the LinkedIn snapshot.", error);
  }
}

function wireProjectControls() {
  const requestedPathway = new URLSearchParams(location.search).get("pathway");
  if (projectPathways.some((pathway) => pathway.id === requestedPathway)) {
    state.projectFilter = requestedPathway;
    for (const button of document.querySelectorAll("[data-project-filter]")) {
      button.setAttribute("aria-pressed", String(button.dataset.projectFilter === requestedPathway));
    }
  }
  document.querySelector("#project-search")?.addEventListener("input", (event) => {
    state.projectQuery = event.target.value;
    renderProjects();
  });
  document.querySelector("#project-filters")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-project-filter]");
    if (!button) return;
    state.projectFilter = button.dataset.projectFilter;
    for (const candidate of button.parentElement.querySelectorAll("button")) candidate.setAttribute("aria-pressed", String(candidate === button));
    renderProjects();
  });
}

function wireRepositoryControls() {
  document.querySelector("#repo-search")?.addEventListener("input", (event) => {
    state.repoQuery = event.target.value;
    renderRepositories();
  });
  document.querySelector("#repo-language")?.addEventListener("change", (event) => {
    state.repoLanguage = event.target.value;
    renderRepositories();
  });
  document.querySelector("#repo-sort")?.addEventListener("change", (event) => {
    state.repoSort = event.target.value;
    renderRepositories();
  });
  document.querySelector("#repo-filters")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-repo-kind]");
    if (!button) return;
    state.repoKind = button.dataset.repoKind;
    for (const candidate of button.parentElement.querySelectorAll("button")) candidate.setAttribute("aria-pressed", String(candidate === button));
    renderRepositories();
  });
}

function wireChart() {
  const canvas = document.querySelector("#npm-chart");
  if (!canvas) return;
  canvas.addEventListener("pointermove", updateChartTooltip);
  canvas.addEventListener("pointerleave", hideChartTooltip);
  canvas.addEventListener("pointercancel", hideChartTooltip);
  window.addEventListener("resize", () => window.requestAnimationFrame(drawChart));
}


// Decorative sky: bounded work, independent star motion, and no input capture.
function initializeConstellationSky() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  canvas.className = "constellation-sky";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  document.body.classList.add("sky-ready");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const forcedColors = matchMedia("(forced-colors: active)");
  let width = 0;
  let height = 0;
  let stars = [];
  let frame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let suspended = false;

  function resizeSky() {
    width = innerWidth;
    height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const count = Math.min(110, Math.max(45, Math.round(width * height / 10000)));
    stars = Array.from({ length: count + 150 }, (_, index) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = index < count ? 5 + Math.random() * 9 : 1 + Math.random() * 3;
      return { x: Math.random() * width, y: Math.random() * height,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: index < count ? .8 + Math.random() * 1.1 : .3 + Math.random() * .5,
        phase: Math.random() * Math.PI * 2, gold: Math.random() > .7,
        linked: index < count };
    });
    drawSky(0);
  }

  function drawSky(delta) {
    elapsed += delta;
    context.clearRect(0, 0, width, height);
    for (const star of stars) {
      star.x += star.vx * delta;
      star.y += star.vy * delta;
      if (star.x < -15) star.x = width + 15;
      if (star.x > width + 15) star.x = -15;
      if (star.y < -15) star.y = height + 15;
      if (star.y > height + 15) star.y = -15;
    }
    const nodes = stars.filter((star) => star.linked);
    const reach = Math.min(185, width * .3);
    context.lineWidth = .7;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance >= reach) continue;
        const alpha = (1 - distance / reach) * .42;
        context.strokeStyle = a.gold && b.gold
          ? "rgba(223, 183, 108," + alpha + ")"
          : "rgba(117, 169, 242," + alpha + ")";
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }
    for (const star of stars) {
      const shimmer = .55 + .25 * Math.sin(elapsed * .8 + star.phase);
      const color = star.gold ? "239, 202, 131" : "190, 219, 255";
      context.fillStyle = "rgba(" + color + "," + shimmer + ")";
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
      if (star.radius > 1.65) {
        const glow = context.createRadialGradient(star.x, star.y, 0, star.x, star.y, 12);
        glow.addColorStop(0, "rgba(" + color + ",.35)");
        glow.addColorStop(1, "rgba(" + color + ",0)");
        context.fillStyle = glow;
        context.fillRect(star.x - 12, star.y - 12, 24, 24);
      }
    }
  }

  function animateSky(time) {
    frame = 0;
    if (document.hidden || reducedMotion.matches || forcedColors.matches || suspended) return;
    if (!previousTime) previousTime = time;
    if (time - previousTime >= 1000 / 30) {
      drawSky(Math.min((time - previousTime) / 1000, .08) * .35);
      previousTime = time;
    }
    frame = requestAnimationFrame(animateSky);
  }

  function syncSkyMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    canvas.hidden = forcedColors.matches;
    if (!document.hidden && !reducedMotion.matches && !forcedColors.matches && !suspended) {
      frame = requestAnimationFrame(animateSky);
    } else if (!forcedColors.matches) drawSky(0);
  }
  window.addEventListener("resize", resizeSky);
  document.addEventListener("visibilitychange", syncSkyMotion);
  reducedMotion.addEventListener("change", syncSkyMotion);
  forcedColors.addEventListener("change", syncSkyMotion);
  window.addEventListener("pagehide", () => { suspended = true; syncSkyMotion(); });
  window.addEventListener("pageshow", () => { suspended = false; syncSkyMotion(); });
  resizeSky();
  syncSkyMotion();
}

function initializeBackToTop() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "back-to-top";
  button.textContent = "↑ Back to top";
  button.hidden = true;
  document.body.append(button);

  function updateBackToTop() {
    button.hidden = window.scrollY < Math.max(400, window.innerHeight * 0.75);
  }

  button.addEventListener("click", () => {
    const topLink = document.querySelector(".site-header .brand");
    if (topLink) topLink.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  });
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  window.addEventListener("resize", updateBackToTop);
  window.addEventListener("pageshow", updateBackToTop);
  updateBackToTop();
}

function initializeCatalogFinderWidget() {
  if (typeof document === "undefined" || window.__TWIN_CATALOG_FINDER_LOADED__) return;
  const host = window.location.hostname;
  const isLocal = host === "127.0.0.1" || host === "localhost";
  const sameOriginCandidate = host === "thewizardnexus.com" || host === "www.thewizardnexus.com" || isLocal;
  const bases = sameOriginCandidate
    ? [window.location.origin, "https://api.thewizardnexus.com"]
    : ["https://api.thewizardnexus.com"];

  const probe = async () => {
    for (const base of bases) {
      if (isLocal && base !== window.location.origin) continue;
      try {
        const res = await fetch(`${base}/__twin/catalog-finder/widget.js`, {
          method: "HEAD",
          mode: base === window.location.origin ? "same-origin" : "cors"
        });
        if (!res.ok) continue;
        if (!document.querySelector('link[data-twin-catalog-finder-css]')) {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = `${base}/__twin/catalog-finder/widget.css`;
          link.setAttribute("data-twin-catalog-finder-css", "true");
          document.head.appendChild(link);
        }
        if (!document.querySelector('script[data-twin-catalog-finder-js]')) {
          const script = document.createElement("script");
          script.defer = true;
          script.src = `${base}/__twin/catalog-finder/widget.js`;
          script.setAttribute("data-catalog-finder-api", base);
          script.setAttribute("data-twin-catalog-finder-js", "true");
          document.body.appendChild(script);
        }
        return;
      } catch {
        // Offline or server not yet updated — stay silent with zero console errors
      }
    }
  };
  void probe();
}

function initialize() {
  initializeBackToTop();
  initializeCatalogFinderWidget();
  initializeConstellationSky();
  for (const year of document.querySelectorAll("[data-current-year]")) year.textContent = String(new Date().getFullYear());
  markCurrentPage();
  wireMenu();
  wireProjectControls();
  wireRepositoryControls();
  wireChart();

  const loads = [];
  if (document.querySelector("#project-grid, #project-total, #mapped-points, #mapped-relationships, #next-total, #launch-list")) loads.push(loadProjects());
  if (document.querySelector("#repo-grid, #repo-total, #repo-total-hero, #repo-original, #repo-stars, #repo-updated")) loads.push(loadRepositories());
  if (document.querySelector("#npm-chart")) loads.push(loadNpm());
  if (document.querySelector("[data-linkedin-followers], [data-linkedin-profile], #linkedin-company-employees")) loads.push(loadLinkedIn());
  Promise.allSettled(loads).then(updateFreshness);
}

initialize();
