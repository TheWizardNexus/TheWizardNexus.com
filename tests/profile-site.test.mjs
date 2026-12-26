import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyReferenceQuality, compareReferenceSeries, summarizeOfficialRange } from "../scripts/telemetry-quality.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(ROOT, relativePath), "utf8");
const json = async (relativePath) => JSON.parse(await read(relativePath));
const textById = (html, id) => html.match(new RegExp(`<[^>]+\\bid="${id}"[^>]*>([^<]*)</[^>]+>`, "i"))?.[1];
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SERVICE_PRODUCTS = [
  { slug: "behavioral-health-strategy", page: "service-strategy.html", unitPriceCents: 25000 },
  { slug: "program-development-evaluation", page: "service-programs.html", unitPriceCents: 35000 },
  { slug: "policy-procedure-engineering", page: "service-policy.html", unitPriceCents: 55000 },
  { slug: "white-label-precrisis", page: "service-precrisis.html", unitPriceCents: 25000 },
  { slug: "private-ai-cloud-local", page: "service-private-ai.html", unitPriceCents: 35000 },
  { slug: "private-il2-il6-ai", page: "service-military-ai.html", unitPriceCents: 55000 },
  { slug: "cyber-rainbow-6", page: "service-cyber.html", unitPriceCents: 110000 },
];
const SERVICE_PAGES = SERVICE_PRODUCTS.map((product) => product.page);
const PAGE_NAMES = [
  "index.html",
  "technology.html",
  "arcane-os.html",
  "arcane-os-sdk.html",
  "life-first-framework.html",
  "ecosystem.html",
  "practice.html",
  "philosophy.html",
  "trust.html",
  "people.html",
  "zen-sentry.html",
  "work.html",
  ...SERVICE_PAGES,
  "code.html",
  "signal.html",
  "linkedin-signal.html",
  "contact.html",
];

test("curated ecosystem accounts for every published interface without confusing sites and source", async () => {
  const projects = await json("data/projects.json");
  const slugs = projects.published.map((project) => project.slug);
  const urls = projects.published.map((project) => project.url);
  const stages = new Map(projects.published.map((project) => [project.slug, project.stage]));

  assert.equal(projects.published.length, 25);
  assert.equal(projects.publishingNext.length, 0);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(urls).size, urls.length, "every published system must have its own unique live URL");
  assert.equal(new Set(urls).size, urls.length, "every published system must have its own unique live URL");
  assert.ok(projects.published.every((project) => project.url.startsWith("https://")));
  assert.ok(projects.published.every((project) => !/github\.io/i.test(project.url)), "projects.json must never use github.io");
  assert.ok(projects.published.every((project) => !/^https:\/\/thewizardnexus\.com\/technology\.html#project-/i.test(project.url)), "technology cards must never self-loop back to technology.html#project-*");
  assert.ok(projects.published.every((project) => !/^https:\/\/github\.com\//i.test(project.url)), "primary project URLs must point to product pages/sites rather than raw GitHub repositories");
  assert.ok(projects.published.every((project) => project.sourceStatus.trim().length > 0));
  assert.ok(projects.published.every((project) => project.sourceBoundary.trim().length > 0));
  assert.ok(projects.published.every((project) => project.maturity.trim().length > 0));
  assert.ok(projects.published.every((project) => project.stage.trim().length > 0));
  assert.ok(projects.published.every((project) => ["guide", "build", "apply", "map"].includes(project.pathway)));
  assert.ok(projects.published.every((project) => project.relationship.trim().length > 0));
  assert.equal(stages.get("arcane-os"), "Development");
  assert.equal(stages.get("arcane-os-sdk"), "Released 1.1.1");
  assert.equal(stages.get("dbopfs"), "Released 1.0.0");
  assert.equal(stages.get("twin-compass"), "Released 1.0.0");
  assert.equal(stages.get("life-first-framework"), "Public working draft 0.3");
  assert.equal(stages.get("precrisis"), "Live");
  assert.equal(stages.get("scamurai"), "Pre-release");
  assert.equal(stages.get("redress"), "Inside ARCANE");
  assert.deepEqual(
    projects.published.filter((project) => project.pathway === "apply").map((project) => project.slug),
    ["precrisis", "scamurai", "redress", "sentinel", "boss-libraries", "warrior-spirit-companion", "starbeards-library", "starbeards-coloring"],
  );
  assert.ok(projects.mapSnapshot.points >= 78);
  assert.ok(projects.mapSnapshot.relationships >= 171);
  assert.equal(projects.mapSnapshot.rings, 8);
  assert.ok(projects.mapSnapshot.dataUrl.startsWith("https://raw.githubusercontent.com/TheWizardNexus/Astrolabe/"));
});

test("technology manifest preserves all canonical live sites, headers, and zero github.io or self-loops", async () => {
  const [projects, npmStats, reposSnapshot, technologyHtml] = await Promise.all([
    json("data/projects.json"),
    json("data/npm-stats.json"),
    json("data/repos.json"),
    read("technology.html"),
  ]);
  const bySlug = Object.fromEntries(projects.published.map((project) => [project.slug, project]));
  const expectedLiveSites = {
    "arcane-os": "https://thewizardnexus.com/arcane-os.html",
    "arcane-os-sdk": "https://thewizardnexus.com/arcane-os-sdk.html",
    "life-first-framework": "https://thewizardnexus.com/life-first-framework.html",
    ax: "https://ax.thewizardnexus.com/",
    astrolabe: "https://astrolabe.thewizardnexus.com/",
    dbopfs: "https://dbopfs.thewizardnexus.com/",
    "dbopfs-studio": "https://dbopfs-studio.thewizardnexus.com/",
    "twin-bridge": "https://bridge.thewizardnexus.com/",
    "roshi-mcp-suite": "https://roshi.thewizardnexus.com/",
    spellwire: "https://spellwire.thewizardnexus.com/",
    toshokann: "https://toshokann.thewizardnexus.com/",
    "twin-compass": "https://twin-compass.thewizardnexus.com/",
    kempo: "https://kempo.thewizardnexus.com/",
    precrisis: "https://precrisis.ai/",
    scamurai: "https://scamurai.thewizardnexus.com/",
    redress: "https://redress.thewizardnexus.com/",
    sentinel: "https://sentinel.thewizardnexus.com/",
    "mystics-and-minds": "https://mystics-and-minds.thewizardnexus.com/",
    "boss-libraries": "https://bosslibraries.com/",
    "warrior-spirit-companion": "https://warrior-spirit-companion.precrisis.ai/",
    sde: "https://sde.thewizardnexus.com/",
    "the-rabbit-war": "https://the-rabbit-war.thewizardnexus.com/",
    "starbeards-library": "https://starbeards-library.thewizardnexus.com/",
    "starbeards-coloring": "https://starbeards-coloring.thewizardnexus.com/",
    "zen-sentry-foundation": "https://zsf.thewizardnexus.com/",
  };
  for (const [slug, url] of Object.entries(expectedLiveSites)) {
    assert.equal(bySlug[slug]?.url, url, `${slug} must point to canonical live URL ${url}`);
    const relHref = url.startsWith("https://thewizardnexus.com/") ? url.slice("https://thewizardnexus.com/".length) : url;
    assert.ok(
      technologyHtml.includes(`href="${url}"`) || technologyHtml.includes(`href="${relHref}"`),
      `technology.html fallback must expose ${url} or ${relHref}`,
    );
  }
  const techLdMatch = technologyHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(techLdMatch, "technology.html must include CollectionPage JSON-LD");
  const techLd = JSON.parse(techLdMatch[1]);
  assert.equal(techLd["@type"], "CollectionPage");
  assert.equal(techLd.mainEntity?.["@type"], "ItemList");
  assert.ok(techLd.mainEntity.itemListElement.length >= 24, "technology.html ItemList must cover all TWiN technology products");
  assert.doesNotMatch(JSON.stringify(npmStats), /github\.io/i, "data/npm-stats.json must not reference github.io");
  assert.doesNotMatch(JSON.stringify(projects), /github\.io/i, "data/projects.json must not reference github.io");
  assert.doesNotMatch(JSON.stringify(projects), /juju-visits|visits\.thewizardnexus\.com/i, "Private family visits site must never appear in data/projects.json");
  assert.doesNotMatch(technologyHtml, /juju-visits|visits\.thewizardnexus\.com|JuJu['’]s Visits/i, "Private family visits site must never appear in technology.html");
  assert.doesNotMatch(technologyHtml, /technology\.html#project-/i, "technology.html must not contain self-referencing #project-* links");
  for (const repo of reposSnapshot.repositories) {
    if (repo.homepage) {
      assert.doesNotMatch(repo.homepage, /^https?:\/\/(?:www\.)?(?:github\.com|[\w-]+\.github\.io)\b/i, `${repo.name} homepage must not point to GitHub`);
    }
  }
  const publicRepositories = projects.published.filter((project) => project.repositoryUrl);
  assert.equal(publicRepositories.length, 8);
  assert.ok(publicRepositories.every((project) => project.sourceBoundary === "Public repository"));
  await Promise.all(
    projects.published.map((project) => access(path.join(ROOT, project.image.split("?")[0]))),
  );
  await Promise.all([
    access(path.join(ROOT, "assets", "spellwire-showcase-banner-v2.svg")),
    access(path.join(ROOT, "assets", "twin-compass-readme-header.png")),
    access(path.join(ROOT, "assets", "life-first-framework-header.png")),
    access(path.join(ROOT, "assets", "dbopfs-studio-logo.svg")),
    access(path.join(ROOT, "assets", "roshi-ecosystem-marketplace.png")),
  ]);
});

test("existing Zen Sentry path redirects to the separate-organization relationship page", async () => {
  const redirect = await read("zen-sentry-foundation/index.html");

  assert.match(redirect, /url=\.\.\/zen-sentry\.html/i);
  assert.match(redirect, /location\.replace\("\.\.\/zen-sentry\.html"\)/);
  assert.match(redirect, /noindex/i);
});

test("public code atlas accounts for every repository and labels each record", async () => {
  const snapshot = await json("data/repos.json");
  const names = snapshot.repositories.map((repo) => repo.fullName);

  assert.equal(snapshot.counts.total, snapshot.repositories.length);
  assert.equal(new Set(names).size, names.length);
  assert.equal(snapshot.counts.original + snapshot.counts.forks, snapshot.counts.total);
  assert.equal(snapshot.counts.stars, snapshot.repositories.reduce((sum, repo) => sum + repo.stars, 0));
  assert.ok(snapshot.repositories.every((repo) => repo.explanation.trim().length > 0));
  assert.ok(snapshot.repositories.every((repo) => repo.url.startsWith("https://github.com/TheWizardNexus/")));
  assert.ok(snapshot.repositories.every((repo) => repo.license !== "NOASSERTION"));
});

test("rolling NPM totals are exact sums of persisted official range series", async () => {
  const snapshot = await json("data/npm-stats.json");
  const names = snapshot.packages.map((pkg) => pkg.name);

  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(snapshot.maintainer, "thewizardnexus");
  assert.match(snapshot.source.authority, /sole authority/i);
  assert.match(snapshot.source.downloads, /api\.npmjs\.org\/downloads\/range/);
  assert.ok(snapshot.source.officialUrls.every((url) => /^https:\/\/api\.npmjs\.org\/downloads\/range\//.test(url)));
  assert.equal(snapshot.packageCount, snapshot.packages.length);
  assert.equal(new Set(names).size, names.length);
  assert.ok(snapshot.packages.every((pkg) => pkg.maintainers.some((name) => name.toLowerCase() === snapshot.maintainer)));
  for (const period of ["week", "month", "year"]) {
    for (const pkg of snapshot.packages) {
      const validated = summarizeOfficialRange({
        start: snapshot.periods[period].start,
        end: snapshot.periods[period].end,
        downloads: pkg.series[period],
      }, `persisted ${pkg.name} ${period} range`);
      assert.equal(pkg.downloads[period], pkg.series[period].reduce((sum, point) => sum + point.downloads, 0));
      assert.equal(pkg.downloads[period], validated.total);
      assert.equal(pkg.series[period][0].day, snapshot.periods[period].start);
      assert.equal(pkg.series[period].at(-1).day, snapshot.periods[period].end);
    }
    assert.equal(snapshot.totals[period], snapshot.packages.reduce((sum, pkg) => sum + pkg.downloads[period], 0));
    assert.match(snapshot.periods[period].start, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(snapshot.periods[period].end, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("NPM history publishes only the official range series and treats comparison data as optional", async () => {
  const history = await json("data/npm-history.json");

  assert.equal(history.schemaVersion, 2);
  assert.match(history.source.authority, /sole authority/i);
  assert.match(history.source.referenceRole, /optional, non-authoritative/i);
  assert.ok([...history.source.availabilityUrls, ...history.source.officialUrls]
    .every((url) => /^https:\/\/api\.npmjs\.org\/downloads\/range\//.test(url)));
  assert.equal(history.packageCount, history.packages.length);
  assert.equal(history.dates.length, history.overall.length);
  assert.ok(history.packages.every((pkg) => pkg.downloads.length === history.dates.length));
  assert.ok(history.packages.every((pkg) => pkg.total === pkg.downloads.reduce((sum, value) => sum + value, 0)));
  assert.deepEqual(
    history.overall,
    history.dates.map((_, index) => history.packages.reduce((sum, pkg) => sum + pkg.downloads[index], 0)),
  );
  assert.equal(history.total, history.overall.reduce((sum, value) => sum + value, 0));
  assert.equal(history.dataQuality.officialTotal, history.total);
  assert.equal(history.dataQuality.publishedTotalSource, "official npm range series");
  if (history.dataQuality.referenceAvailable) {
    assert.equal(history.dataQuality.officialMinusNpmStat, history.total - history.dataQuality.npmStatReferenceTotal);
    assert.equal(
      history.dataQuality.exactMatch,
      history.dataQuality.correctedPointCount === 0 && history.dataQuality.referenceMissingPointCount === 0,
    );
  } else {
    assert.equal(history.dataQuality.npmStatReferenceTotal, null);
    assert.equal(history.dataQuality.officialMinusNpmStat, null);
    assert.equal(history.dataQuality.correctedPointCount, null);
    assert.equal(history.dataQuality.referenceMissingPointCount, null);
    assert.equal(history.dataQuality.exactMatch, false);
    assert.match(history.dataQuality.status, /optional npm-stat comparison unavailable/i);
  }
  assert.equal(history.period.availableFrom, history.dates[0]);
  assert.equal(history.period.availableUntil, history.dates.at(-1));
  assert.ok(history.period.availableUntil <= history.period.requestedUntil);
  assert.ok(history.source.referenceView.includes("author=thewizardnexus"));
  if (history.total > 0) {
    assert.ok(history.firstRecordedDay);
    assert.ok(history.peakDay);
    assert.ok(history.peakDay.downloads > 0);
  }
});

test("official range validation rejects missing daily rows", () => {
  assert.throws(() => summarizeOfficialRange({
    start: "2026-08-11",
    end: "2026-08-13",
    downloads: [
      { day: "2026-08-11", downloads: 5 },
      { day: "2026-08-13", downloads: 3 },
    ],
  }), /missing or misorders the official day 2026-08-12/);
});

test("npm-stat zeros, omissions, differences, malformed values, and outages never change the official total", () => {
  const officialDownloads = [
    { day: "2026-08-11", downloads: 5 },
    { day: "2026-08-12", downloads: 7 },
    { day: "2026-08-13", downloads: 3 },
  ];
  const unchangedOfficial = structuredClone(officialDownloads);
  const comparisons = [
    compareReferenceSeries({ officialDownloads, referencePoints: { "2026-08-11": 0, "2026-08-12": 0, "2026-08-13": 0 } }),
    compareReferenceSeries({ officialDownloads, referencePoints: { "2026-08-11": 5, "2026-08-13": 3 } }),
    compareReferenceSeries({ officialDownloads, referencePoints: null }),
    compareReferenceSeries({ officialDownloads, referencePoints: { "2026-08-11": 10, "2026-08-12": 10, "2026-08-13": 10 } }),
    compareReferenceSeries({ officialDownloads, referencePoints: { "2026-08-11": "malformed" } }),
  ];
  assert.ok(comparisons.every((comparison) => comparison.officialTotal === 15));
  assert.deepEqual(officialDownloads, unchangedOfficial);
  assert.equal(comparisons[0].npmStatReferenceTotal, 0);
  assert.equal(comparisons[1].referenceMissingPointCount, 1);
  assert.equal(comparisons[2].npmStatReferenceTotal, null);
  assert.equal(comparisons[2].officialMinusNpmStat, null);
  assert.equal(comparisons[3].officialMinusNpmStat, -15);
  assert.equal(comparisons[4].referenceAvailable, false);
  assert.equal(comparisons[4].npmStatReferenceTotal, null);

  const cancelling = classifyReferenceQuality({
    referenceAvailable: true,
    officialTotal: 12,
    referenceTotal: 12,
    correctedPointCount: 2,
    referenceMissingPointCount: 0,
  });
  const missingZero = classifyReferenceQuality({
    referenceAvailable: true,
    officialTotal: 12,
    referenceTotal: 12,
    correctedPointCount: 0,
    referenceMissingPointCount: 1,
  });
  const unavailable = classifyReferenceQuality({
    referenceAvailable: false,
    officialTotal: 12,
    referenceTotal: null,
    correctedPointCount: null,
    referenceMissingPointCount: null,
  });

  assert.equal(cancelling.officialMinusReference, 0);
  assert.equal(cancelling.exactMatch, false);
  assert.equal(missingZero.exactMatch, false);
  assert.equal(unavailable.exactMatch, false);
  assert.equal(unavailable.officialMinusReference, null);
});

test("LinkedIn signal preserves dated per-profile boundaries without automated scraping", async () => {
  const [snapshot, app, updater] = await Promise.all([
    json("data/linkedin-stats.json"),
    read("app.js"),
    read("scripts/update-profile-data.mjs"),
  ]);
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.automated, false);
  assert.match(snapshot.sourceKind, /snapshot/i);
  assert.ok(Number.isFinite(Date.parse(snapshot.generatedAt)));
  assert.match(snapshot.observedOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(snapshot.metricBoundary, /must not be summed as unique reach/i);
  assert.deepEqual(snapshot.profiles.map((profile) => profile.key), ["jz", "roshi"]);
  assert.deepEqual(snapshot.profiles.map((profile) => profile.url), [
    "https://www.linkedin.com/in/johannazollmann/",
    "https://www.linkedin.com/in/turtlesallthewaydown/",
  ]);
  assert.ok(snapshot.profiles.every((profile) => Number.isSafeInteger(profile.followers) && profile.followers >= 0));
  assert.ok(snapshot.profiles.every((profile) => profile.connections === "500+"));
  assert.equal(snapshot.organization.url, "https://www.linkedin.com/company/the-wizard-nexus/");
  assert.ok(Number.isSafeInteger(snapshot.organization.followers) && snapshot.organization.followers >= 0);
  assert.ok(Number.isSafeInteger(snapshot.organization.listedEmployees) && snapshot.organization.listedEmployees >= 0);
  assert.equal(snapshot.profiles.find((profile) => profile.key === "roshi").githubUrl, "https://github.com/RIAEvangelist");
  assert.equal(snapshot.profiles.find((profile) => profile.key === "roshi").websiteUrl, "https://roshi.thewizardnexus.com/");
  assert.doesNotMatch(JSON.stringify(snapshot), /access.?token|refresh.?token|client.?secret|member.?urn/i);
  assert.match(app, /data\/linkedin-stats\.json/);
  assert.doesNotMatch(updater, /linkedin\.com|memberFollowersCount|organizationalEntityFollowerStatistics/i);
});

test("service-hour catalog is clear, one-time, quantity-adjustable, and consistent on every purchase surface", async () => {
  const [catalog, work, servicePages] = await Promise.all([
    json("data/service-products.json"),
    read("work.html"),
    Promise.all(SERVICE_PAGES.map(read)),
  ]);
  const serviceHtml = new Map(SERVICE_PAGES.map((page, index) => [page, servicePages[index]]));
  const expectedBySlug = new Map(SERVICE_PRODUCTS.map((product) => [product.slug, product]));

  assert.equal(catalog.schemaVersion, 1);
  assert.equal(catalog.source.provider, "Polar");
  assert.equal(catalog.source.account, "The Wizard Nexus");
  assert.equal(catalog.source.organizationSlug, "thewizardnexus");
  assert.equal(catalog.source.organizationId, "7be67440-a8a1-4220-9b90-3ab90b6b8946");
  assert.equal(catalog.source.livemode, true);
  assert.ok(Number.isFinite(Date.parse(catalog.generatedAt)));
  assert.equal(catalog.purchasePolicy.currency, "usd");
  assert.equal(catalog.purchasePolicy.paymentType, "one_time");
  assert.equal(catalog.purchasePolicy.unit, "service_hour");
  assert.deepEqual(catalog.purchasePolicy.quantity, { adjustable: true, minimum: 1, maximum: 20 });
  assert.equal(catalog.products.length, SERVICE_PRODUCTS.length);
  assert.equal(new Set(catalog.products.map((product) => product.slug)).size, SERVICE_PRODUCTS.length);
  assert.equal(new Set(catalog.products.map((product) => product.purchaseUrl)).size, SERVICE_PRODUCTS.length);
  assert.equal([...work.matchAll(/data-service-product="/g)].length, SERVICE_PRODUCTS.length);

  for (const product of catalog.products) {
    const expected = expectedBySlug.get(product.slug);
    assert.ok(expected, `unexpected service product ${product.slug}`);
    assert.equal(product.servicePage, expected.page);
    assert.equal(product.unitPriceCents, expected.unitPriceCents);
    assert.equal(product.paymentType, "one_time");
    assert.equal(product.recurring, null);
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    assert.match(product.polarProductId, uuidPattern);
    assert.match(product.polarPriceId, uuidPattern);
    assert.match(product.polarCheckoutLinkId, uuidPattern);
    assert.match(product.purchaseUrl, /^https:\/\/buy\.polar\.sh\/polar_cl_[A-Za-z0-9]+$/);
    assert.equal(product.stripeProductId, undefined);
    assert.equal(product.stripePriceId, undefined);
    assert.equal(product.stripePaymentLinkId, undefined);

    const displayPrice = `$${(product.unitPriceCents / 100).toLocaleString("en-US")}`;
    const card = work.match(new RegExp(`<article data-service-product="${escapeRegex(product.slug)}">([\\s\\S]*?)<\\/article>`))?.[1] || "";
    const detail = serviceHtml.get(product.servicePage);
    assert.match(card, new RegExp(`${escapeRegex(displayPrice)}[\\s\\S]*per service hour`, "i"));
    assert.match(card, /One-time purchase/i);
    assert.match(card, /choose 1–20 hours/i);
    assert.match(card, /no subscription/i);
    assert.match(card, /Discuss pricing/i);
    assert.match(card, new RegExp(`href="${escapeRegex(product.purchaseUrl)}"`));
    assert.match(card, new RegExp(`data-unit-price-cents="${product.unitPriceCents}"`));
    assert.match(card, /data-purchase-type="one_time"/);
    assert.match(card, /aria-label="[^"]*Polar checkout \(opens in a new tab\)" target="_blank"/i);
    assert.doesNotMatch(card, /buy\.stripe\.com|Stripe/i);
    assert.match(detail, new RegExp(`data-service-product="${escapeRegex(product.slug)}"`));
    assert.match(detail, new RegExp(`${escapeRegex(displayPrice)}[\\s\\S]*per service hour`, "i"));
    assert.match(detail, /One-time purchase/i);
    assert.match(detail, /choose 1–20 hours/i);
    assert.match(detail, /no subscription/i);
    assert.match(detail, /Get time: choose hours/i);
    assert.match(detail, /Discuss pricing/i);
    assert.match(detail, new RegExp(`href="${escapeRegex(product.purchaseUrl)}"`));
    assert.match(detail, new RegExp(`data-unit-price-cents="${product.unitPriceCents}"`));
    assert.match(detail, /data-purchase-type="one_time"/);
    assert.match(detail, /aria-label="[^"]*Polar checkout \(opens in a new tab\)" target="_blank"/i);
    assert.doesNotMatch(detail, /buy\.stripe\.com|Stripe/i);
    assert.match(detail, /cancellation, rescheduling, or refund requirement/i);
  }

  assert.doesNotMatch(JSON.stringify(catalog), /(?:sk|rk)_(?:live|test)_|whsec_|polar_(?:oat|at|pat)_|buy\.stripe\.com/i);
  assert.doesNotMatch(work, /data-purchase-type="(?:subscription|recurring)"/i);
  assert.doesNotMatch(work, /buy\.stripe\.com|Stripe/i);
  assert.match(work, /Polar checkout/i);
  assert.match(work, /cancellation, rescheduling, or refund requirement/i);
});

test("the public nexus uses focused pages while preserving the complete ecosystem record", async () => {
  const pageNames = PAGE_NAMES;
  const [readme, pages, script, css, svg, history, generator, errorPage] = await Promise.all([
    read("README.md"),
    Promise.all(pageNames.map(read)),
    read("app.js"),
    read("styles.css"),
    read("assets/twin-signal.svg"),
    json("data/npm-history.json"),
    read("scripts/update-profile-data.mjs"),
    read("404.html"),
  ]);
  const byName = new Map(pageNames.map((name, index) => [name, pages[index]]));
  const officialTotal = history.total.toLocaleString("en-US");

  assert.match(readme, /assets\/twin-signal\.svg/);
  assert.match(readme, /https:\/\/thewizardnexus\.com\/technology\.html/);
  for (const pageName of ["technology.html", "practice.html", "trust.html", "people.html", "work.html", "contact.html"]) {
    assert.match(byName.get("index.html"), new RegExp(`href="${pageName}"`));
  }
  assert.doesNotMatch(byName.get("index.html"), /id="project-grid"|id="repo-grid"|id="npm-chart"/);
  assert.match(byName.get("technology.html"), /id="project-grid"/);
  assert.match(byName.get("technology.html"), /All live sites remain directly available without scripts/);
  const technologyNoScript = byName.get("technology.html").match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] || "";
  assert.doesNotMatch(technologyNoScript, /github\.io/);
  assert.doesNotMatch(technologyNoScript, /github\.com\//);
  assert.match(technologyNoScript, /href="life-first-framework\.html"/);
  assert.match(technologyNoScript, /href="arcane-os\.html"/);
  assert.match(technologyNoScript, /href="arcane-os-sdk\.html"/);
  assert.match(technologyNoScript, /href="https:\/\/bosslibraries\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/twin-compass\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/mystics-and-minds\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/sde\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/warrior-spirit-companion\.precrisis\.ai\/"/);
  assert.match(technologyNoScript, /href="https:\/\/bridge\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/roshi\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/toshokann\.thewizardnexus\.com\/"/);
  assert.match(technologyNoScript, /href="https:\/\/precrisis\.ai\/"/);
  assert.doesNotMatch(byName.get("ecosystem.html"), /id="project-grid"|id="project-search"|id="project-filters"/);
  assert.match(byName.get("ecosystem.html"), /How We Build/);
  assert.doesNotMatch(byName.get("technology.html"), /id="mapped-points"|id="mapped-relationships"|id="public-project-repo-total"/);
  assert.doesNotMatch(byName.get("ecosystem.html"), /id="project-total"|class="ecosystem-layer-grid"/);
  assert.match(byName.get("ecosystem.html"), /class="ecosystem-relationship-flow"/);
  assert.match(byName.get("ecosystem.html"), /Foundations[\s\S]*Platforms[\s\S]*Products[\s\S]*Programs[\s\S]*Audiences[\s\S]*Funding[\s\S]*Native Hosts/);
  assert.match(byName.get("practice.html"), /Optimize[\s\S]*Detect[\s\S]*Prevent[\s\S]*Intervene/);
  assert.match(byName.get("practice.html"), /Knowledge[\s\S]*Empower[\s\S]*Monitor[\s\S]*Prevent[\s\S]*Optimize/);
  assert.match(byName.get("practice.html"), /PreCrisis helps people notice meaningful change\. KEMPO trains and tests/);
  assert.match(byName.get("practice.html"), /Where the practice is applied[\s\S]*Six application areas\./);
  const practiceApplications = byName.get("practice.html").match(/<section class="practice-section"[\s\S]*?<\/section>/)?.[0] || "";
  for (const servicePage of SERVICE_PAGES) assert.match(practiceApplications, new RegExp(`href="${servicePage}"`));
  assert.match(byName.get("practice.html"), /One ethical operating system[\s\S]*An AI martial art[\s\S]*KEMPO practice sequence/);
  assert.match(byName.get("practice.html"), /href="https:\/\/kempo\.thewizardnexus\.com\/">Open KEMPO/);
  assert.doesNotMatch(byName.get("practice.html"), /<span>KEMPO<\/span>/);
  assert.match(byName.get("practice.html"), /class="ethical-system-components"[\s\S]*KEMPO \/\/ practiced judgment[\s\S]*Life First Framework[\s\S]*TWiN Compass/);
  assert.doesNotMatch(byName.get("practice.html"), /Other parts of the system/);
  assert.match(byName.get("philosophy.html"), /Life and dignity first/);
  assert.match(byName.get("philosophy.html"), /https:\/\/kempo\.thewizardnexus\.com\/philosophy\.html/);
  assert.match(byName.get("philosophy.html"), /href="life-first-framework\.html"/);
  assert.match(byName.get("trust.html"), /Morals before/);
  assert.match(byName.get("trust.html"), /Accountability and repair/);
  assert.match(byName.get("trust.html"), /The directory states both dimensions/);
  assert.match(byName.get("trust.html"), /href="technology\.html">See project stages and source status/);
  assert.doesNotMatch(byName.get("trust.html"), /The ecosystem directory pairs each published interface/);
  assert.match(byName.get("people.html"), /Johanna “JZ” Zollmann, LCSW/);
  assert.match(byName.get("people.html"), /assets\/johanna-portrait\.jpg/);
  assert.match(byName.get("people.html"), /assets\/roshi-portrait\.webp/);
  assert.match(byName.get("people.html"), /assets\/wizard-nexus-logo\.webp(?:\?v=\d{8}[a-z0-9-]*)?"/);
  assert.match(byName.get("people.html"), /class="people-bearing"[\s\S]*The shared bearing[\s\S]*Earlier human connection is the point\./);
  assert.ok(byName.get("people.html").indexOf('class="people-bearing"') < byName.get("people.html").indexOf('class="people-section"'));
  assert.doesNotMatch(byName.get("people.html"), /<section class="mission-band"/);
  assert.match(byName.get("people.html"), /href="https:\/\/github\.com\/RIAEvangelist"/);
  assert.match(byName.get("people.html"), /href="https:\/\/roshi\.thewizardnexus\.com\/"/);
  assert.match(byName.get("people.html"), /href="https:\/\/www\.linkedin\.com\/in\/turtlesallthewaydown\/"/);
  assert.match(byName.get("zen-sentry.html"), /href="https:\/\/zsf\.thewizardnexus\.com\/"/);
  assert.match(byName.get("zen-sentry.html"), /href="https:\/\/github\.com\/TheWizardNexus\/Zen-Sentry-Foundation"/);
  assert.match(byName.get("technology.html"), /Each project explains its purpose and current stage/);
  assert.match(byName.get("technology.html"), /Guide &amp; evaluate/);
  assert.match(byName.get("technology.html"), /Build &amp; connect/);
  assert.match(byName.get("technology.html"), /Applied systems/);
  assert.match(byName.get("technology.html"), /Map the Nexus/);
  assert.ok(byName.get("technology.html").indexOf('class="technology-paths"') < byName.get("technology.html").indexOf('class="directory-section technology-directory"'));
  assert.ok(byName.get("technology.html").indexOf('data-project-filter="map"') < byName.get("technology.html").indexOf('data-project-filter="guide"'));
  assert.match(byName.get("index.html"), /TWiN and Zen Sentry are separate organizations/);
  assert.match(JSON.stringify(await json("data/projects.json")), /assets\/life-first-framework-hero\.webp/);
  assert.match(byName.get("code.html"), /id="repo-grid"/);
  assert.match(byName.get("code.html"), /Public code remains available without scripts/);
  assert.match(byName.get("signal.html"), /id="npm-chart"/);
  assert.match(byName.get("signal.html"), /href="linkedin-signal\.html"/);
  assert.match(byName.get("signal.html"), /id="linkedin-jz-followers"/);
  assert.match(byName.get("linkedin-signal.html"), /data-linkedin-profile="jz"/);
  assert.match(byName.get("linkedin-signal.html"), /data-linkedin-profile="roshi"/);
  assert.match(byName.get("linkedin-signal.html"), /https:\/\/www\.linkedin\.com\/company\/the-wizard-nexus\//);
  assert.doesNotMatch(byName.get("signal.html"), /Loading (?:the TWiN NPM|daily values|the latest public snapshot)/);
  assert.match(byName.get("work.html"), /The dojo is open/);
  assert.match(byName.get("practice.html"), /The dojo is open[\s\S]*href="work\.html">Explore services/);
  assert.match(byName.get("contact.html"), /Step into[\s\S]*the dojo\./);
  const contact = byName.get("contact.html");
  assert.match(contact, /<form\b[^>]*id="contact-form"/);
  assert.match(contact, /<label for="contact-email">Your email<\/label>/);
  assert.match(contact, /<input\b[^>]*name="email"[^>]*type="email"[^>]*required/);
  assert.match(contact, /<label for="contact-subject">Subject<\/label>/);
  assert.match(contact, /<input\b[^>]*name="subject"[^>]*required/);
  assert.match(contact, /<label for="contact-message">Your message<\/label>/);
  assert.match(contact, /<textarea\b[^>]*name="message"[^>]*required/);
  assert.match(contact, /<button\b[^>]*id="contact-submit"[^>]*type="submit"[^>]*disabled/);
  assert.match(contact, /id="contact-status"[^>]*aria-live="polite"/);
  assert.match(contact, /id="contact-allowance"/);
  assert.match(contact, /id="contact-draft-status"/);
  assert.match(contact, /connect\+website@thewizardnexus\.com/);
  assert.match(contact, /15 minutes between messages[\s\S]*3 messages in any 24 hours from this browser/);
  assert.match(contact, /write your message offline[\s\S]*Reconnect to send/);
  assert.match(contact, /<script\b[^>]*type="module"[^>]*src="contact\.js(?:\?[^\"]*)?"/);
  assert.doesNotMatch(contact, /class="email-chooser"|mailto:|mail\.google\.com\/mail\/|outlook\.office\.com\/mail\/deeplink\/compose|maxlength=/);
  assert.match(byName.get("contact.html"), /Follow the work[\s\S]*TWiN across the web\./);
  assert.ok(byName.get("contact.html").indexOf("https://www.linkedin.com/company/the-wizard-nexus/") < byName.get("contact.html").indexOf("https://www.linkedin.com/in/johannazollmann/"));
  assert.ok(byName.get("contact.html").indexOf("https://github.com/TheWizardNexus") < byName.get("contact.html").indexOf("https://www.linkedin.com/in/johannazollmann/"));
  assert.doesNotMatch(contact, /flashevangelist@gmail\.com/);
  for (const inquiryPage of ["work.html", ...SERVICE_PAGES]) {
    assert.match(byName.get(inquiryPage), /mailto:connect@thewizardnexus\.com/);
    assert.doesNotMatch(byName.get(inquiryPage), /flashevangelist@gmail\.com/);
  }
  assert.ok(byName.get("contact.html").indexOf('class="contact-preflight"') < byName.get("contact.html").indexOf('class="contact-grid"'));
  assert.ok(byName.get("work.html").indexOf('class="engagement-section"') < byName.get("work.html").indexOf('class="work-paths"'));
  for (const servicePage of SERVICE_PAGES) assert.match(byName.get("work.html"), new RegExp(`href="${servicePage}"`));
  assert.match(errorPage, /href="\.\/styles\.css(?:\?v=\d{8}[a-z0-9-]*)?"/);
  assert.match(errorPage, /href="\.\/ecosystem\.html"/);
  assert.match(errorPage, /wizard-nexus-logo-96\.png/);
  for (const html of pages) {
    assert.match(html, /href="\.\/styles\.css(?:\?v=\d{8}[a-z0-9-]*)?"/);
    assert.match(html, /<script\b[^>]*type="module"[^>]*src="\.\/app\.js(?:\?v=\d{8}[a-z0-9-]*)?"/);
    assert.match(html, /class="site-header"/);
    assert.match(html, /class="brand-mark"/);
    assert.equal([...html.matchAll(/class="footer-linkedin"/g)].length, 1);
    assert.match(html, /class="footer-linkedin" href="https:\/\/www\.linkedin\.com\/company\/the-wizard-nexus\/" aria-label="TWiN on LinkedIn"/);
    const footerNav = html.match(/<nav aria-label="Footer navigation">([\s\S]*?)<\/nav>/)?.[1] || "";
    const footerHrefs = [...footerNav.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(footerHrefs, ["index.html", "people.html", "contact.html", "practice.html", "philosophy.html", "trust.html", "technology.html", "ecosystem.html", "code.html", "signal.html", "linkedin-signal.html", "work.html", "service-strategy.html", "service-programs.html", "service-policy.html", "service-precrisis.html", "service-private-ai.html", "service-military-ai.html", "service-cyber.html", "zen-sentry.html", "https://zsf.thewizardnexus.com/"]);
    assert.doesNotMatch(html, /class="page-code"/);
    assert.match(html, /wizard-nexus-favicon-32\.png(?:\?v=\d{8}[a-z0-9-]*)?"/);
    assert.match(html, /wizard-nexus-favicon-16\.png(?:\?v=\d{8}[a-z0-9-]*)?"/);
    assert.match(html, /wizard-nexus-apple-touch-icon\.png\?v=\d{8}[a-z]/);
    assert.match(html, /wizard-nexus-logo-96\.png(?:\?v=\d{8}[a-z0-9-]*)?"/);
    assert.doesNotMatch(html, /brand-sigil/);
    const primaryNav = html.match(/<nav id="primary-navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
    const primaryHrefs = [...primaryNav.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(primaryHrefs, [
      "practice.html",
      "trust.html",
      "ecosystem.html",
      "technology.html",
      "work.html",
      "people.html",
      "https://zsf.thewizardnexus.com/",
      "contact.html",
    ]);
    assert.match(primaryNav, /class="nav-external" href="https:\/\/zsf\.thewizardnexus\.com\/">Zen Sentry ↗<\/a>/);
    assert.match(primaryNav, /class="nav-cta nav-contact" href="contact\.html">Contact/);
    assert.doesNotMatch(primaryNav, /nav-philosophy|>Philosophy\b/);
  }
  assert.match(script, /data\/projects\.json/);
  assert.match(script, /const projectPathways =/);
  assert.ok(script.indexOf('id: "map"') < script.indexOf('id: "guide"'));
  assert.match(script, /project\.pathway === state\.projectFilter/);
  assert.match(script, /project-status/);
  assert.match(script, /image-loaded/);
  assert.doesNotMatch(script, /Inspect repository/, "customer-facing technology cards should not clutter funnels with GitHub source buttons");
  assert.match(script, /class="project-tile-link"/);
  assert.match(script, /data\/repos\.json/);
  assert.match(script, /data\/npm-history\.json/);
  assert.match(script, /data\/linkedin-stats\.json/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /\.page-hero::(?:before|after)/);
  assert.match(css, /font: italic 400 clamp\(27px, 3vw, 32px\)\/1\.25 Georgia/);
  assert.match(css, /\.ethics-grid/);
  assert.match(css, /@keyframes cosmos-drift/);
  assert.match(css, /body::after \{ animation: none !important; transform: none !important; \}/);
  assert.match(css, /body::before, body::after \{ display: none; \}/);
  assert.match(svg, /TWiN PUBLIC ECOSYSTEM/);
  assert.match(svg, /PROJECT SITES/);
  assert.match(svg, /MAPPED POINTS/);
  assert.match(readme, new RegExp(`${officialTotal} official npm range downloads`));
  assert.match(svg, new RegExp(`${officialTotal} official-range downloads`));
  assert.match(svg, new RegExp(`${history.total} official npm range downloads`));
  assert.match(generator, /ecosystem\.html/);
  assert.match(generator, /technology\.html/);
  assert.match(generator, /code\.html/);
  assert.match(generator, /signal\.html/);
  assert.doesNotMatch(generator, /downloads\/point/);
  assert.match(generator, /downloads\/range/);
});

test("every focused page has canonical metadata and every internal HTML route resolves", async () => {
  const pageNames = PAGE_NAMES;
  const [pages, rootEntries, robots, sitemap, workflow] = await Promise.all([
    Promise.all(pageNames.map(read)),
    readdir(ROOT),
    read("robots.txt"),
    read("sitemap.xml"),
    read(".github/workflows/profile-site.yml"),
  ]);
  const canonicalRoot = "https://thewizardnexus.com/";

  for (const [index, html] of pages.entries()) {
    const pageName = pageNames[index];
    const canonical = pageName === "index.html" ? canonicalRoot : `${canonicalRoot}${pageName}`;
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${pageName} should not contain duplicate IDs`);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, `${pageName} should contain one primary heading`);
    assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}"`));
    assert.match(html, new RegExp(`<meta property="og:url" content="${canonical}"`));
    assert.match(html, /<meta property="og:image" content="https:\/\/thewizardnexus\.com\/assets\/wizard-nexus-social-preview-original\.png\?v=\d{8}[a-z0-9-]*">/);
    assert.match(html, /<meta property="og:image:type" content="image\/png">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:image:height" content="630">/);
    assert.match(html, /<meta name="twitter:image" content="https:\/\/thewizardnexus\.com\/assets\/wizard-nexus-social-preview-original\.png\?v=\d{8}[a-z0-9-]*">/);
    assert.doesNotMatch(html, /wizard-nexus-social-preview-metal/);
    assert.match(html, /<meta name="twitter:title" content="[^"]+">/);
    assert.match(html, /<meta name="twitter:description" content="[^"]+">/);
    assert.match(html, /<meta name="twitter:image:alt" content="[^"]+">/);
    assert.match(sitemap, new RegExp(`<loc>${canonical.replace(canonicalRoot, "https://thewizardnexus.com/")}</loc>`));
    const localLinks = [...html.matchAll(/<a\b[^>]*\bhref="([^"#]+\.html)"/g)]
      .map((match) => match[1])
      .filter((href) => !/^https?:\/\//.test(href));
    for (const link of localLinks) assert.ok(rootEntries.includes(link), `${pageName} links to missing ${link}`);
  }
  assert.equal([...sitemap.matchAll(/<loc>/g)].length, pageNames.length);
  const rootHtmlPages = rootEntries.filter((name) => name.endsWith(".html") && name !== "404.html");
  assert.deepEqual(rootHtmlPages.sort(), [...pageNames].sort(), "every indexable root HTML page must be in PAGE_NAMES and sitemap.xml");
  assert.doesNotMatch(sitemap, /404\.html|zen-sentry-foundation/);
  assert.match(robots, /^User-agent:\s*\*/m);
  assert.match(robots, /^Allow:\s*\//m);
  assert.match(robots, /^Sitemap:\s*https:\/\/thewizardnexus\.com\/sitemap\.xml\s*$/m);
  assert.doesNotMatch(sitemap, /https:\/\/(?:www\.thewizardnexus\.com|thewizardnexus\.github\.io\/TheWizardNexus\.com)/);
  assert.match(workflow, /branches: \[main\]/);
  assert.match(workflow, /node --check app\.js/);
  assert.match(workflow, /node --test tests\/profile-site\.test\.mjs/);
  assert.match(workflow, /actions\/configure-pages@/);
  assert.match(workflow, /actions\/upload-pages-artifact@/);
  assert.match(workflow, /actions\/deploy-pages@/);
  assert.match(workflow, /path: output\/pages/);
  assert.match(workflow, /README\.md index\.html technology\.html ecosystem\.html/);
});

test("no-script telemetry fallbacks agree across the focused pages", async () => {
  const [home, technology, ecosystem, code, signal, linkedinPage, projects, repos, npm, history, linkedin] = await Promise.all([
    read("index.html"),
    read("technology.html"),
    read("ecosystem.html"),
    read("code.html"),
    read("signal.html"),
    read("linkedin-signal.html"),
    json("data/projects.json"),
    json("data/repos.json"),
    json("data/npm-stats.json"),
    json("data/npm-history.json"),
    json("data/linkedin-stats.json"),
  ]);
  const linkedinProfiles = Object.fromEntries(linkedin.profiles.map((profile) => [profile.key, profile]));
  const expectations = [
    [technology, { "project-result-count": `${projects.published.length} public sites across four connected pathways.` }],
    [ecosystem, { "mapped-points": projects.mapSnapshot.points, "mapped-relationships": projects.mapSnapshot.relationships, "next-total": projects.publishingNext.length }],
    [code, { "repo-total": repos.counts.total, "repo-original": repos.counts.original, "repo-stars": repos.counts.stars }],
    [signal, { "project-total": projects.published.length, "mapped-points": projects.mapSnapshot.points, "mapped-relationships": projects.mapSnapshot.relationships, "repo-total": repos.counts.total, "npm-history-total": history.total.toLocaleString("en-US"), "npm-week": npm.totals.week.toLocaleString("en-US"), "npm-month": npm.totals.month.toLocaleString("en-US"), "npm-year": npm.totals.year.toLocaleString("en-US"), "linkedin-jz-followers": linkedinProfiles.jz.followers.toLocaleString("en-US"), "linkedin-roshi-followers": linkedinProfiles.roshi.followers.toLocaleString("en-US"), "linkedin-company-followers": linkedin.organization.followers.toLocaleString("en-US") }],
    [linkedinPage, { "linkedin-jz-followers": linkedinProfiles.jz.followers.toLocaleString("en-US"), "linkedin-roshi-followers": linkedinProfiles.roshi.followers.toLocaleString("en-US"), "linkedin-company-followers": linkedin.organization.followers.toLocaleString("en-US"), "linkedin-company-employees": linkedin.organization.listedEmployees.toLocaleString("en-US") }],
  ];
  for (const [html, pageExpectations] of expectations) {
    for (const [id, expected] of Object.entries(pageExpectations)) {
      assert.equal(textById(html, id), String(expected), `#${id} should agree with its generated snapshot`);
    }
  }
});

test("the homepage leads software-first above the fold while keeping consulting secondary", async () => {
  const [home, technology] = await Promise.all([read("index.html"), read("technology.html")]);
  const mainHtml = home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] || "";
  const pathways = home.match(/<div class="home-pathway-grid">([\s\S]*?)<\/section>/)?.[1] || "";
  for (const page of ["technology.html", "practice.html", "https://roshi.thewizardnexus.com/"]) assert.ok(pathways.includes(`href="${page}"`));
  assert.doesNotMatch(home, /class="team-preview-portraits"|class="portfolio-project-links"|id="project-grid"/);
  assert.match(home, /The Wizard Nexus(?: LLC)? \(TWiN\)/);
  assert.match(mainHtml, /class="hero-launchpad"[\s\S]*PreCrisis AI[\s\S]*ARCANE OS &amp; SDK[\s\S]*KEMPO-100[\s\S]*BOSS Libraries[\s\S]*Toshokann &amp; Book Studio[\s\S]*Roshi MCP Suite &amp; TWiN’s Bridge/);
  assert.match(mainHtml, /class="home-products"[\s\S]*PreCrisis AI[\s\S]*ARCANE OS &amp; SDK[\s\S]*KEMPO-100 &amp; TWiN Compass[\s\S]*BOSS Libraries[\s\S]*Roshi MCP Suite &amp; TWiN’s Bridge[\s\S]*DBOPFS 1\.0\.0[\s\S]*Toshokann Book Studio/);
  for (const url of [
    "https://precrisis.ai/",
    "https://warrior-spirit-companion.precrisis.ai/",
    "arcane-os.html",
    "arcane-os-sdk.html",
    "https://kempo.thewizardnexus.com/",
    "https://twin-compass.thewizardnexus.com/",
    "https://bosslibraries.com/",
    "https://roshi.thewizardnexus.com/",
    "https://bridge.thewizardnexus.com/",
    "https://dbopfs.thewizardnexus.com/",
    "https://dbopfs-studio.thewizardnexus.com/",
    "https://toshokann.thewizardnexus.com/",
  ]) assert.ok(mainHtml.includes(`href="${url}"`), `homepage should expose direct product CTA ${url}`);
  assert.doesNotMatch(mainHtml, /href="technology\.html#project-/i, "homepage must not contain self-anchor fallbacks");
  assert.doesNotMatch(mainHtml, /href="service-precrisis\.html"/i, "homepage product cards must not push visitors into consulting hours");
  assert.doesNotMatch(mainHtml, /href="https:\/\/github\.com\//i, "homepage product cards must not push visitors to raw GitHub source");
  assert.doesNotMatch(mainHtml, /github\.io/);
  assert.doesNotMatch(mainHtml, /26 local MCP servers/);
  assert.ok(mainHtml.indexOf('class="hero-launchpad"') < mainHtml.indexOf('class="home-products"'));
  assert.ok(mainHtml.indexOf('class="home-products"') < mainHtml.indexOf('class="home-mission'));
  assert.doesNotMatch(mainHtml, /href="work\.html"/, "homepage main content should focus on self-serve products, dashboards, and bundles rather than contracting");
  assert.match(technology, /class="tech-product-models"[\s\S]*BOSS Libraries[\s\S]*Roshi MCP Suite/);
    assert.match(home, /class="home-zsf-feature"[\s\S]*assets\/zen-sentry-logo\.jpg/);
  assert.ok(home.indexOf('class="home-zsf-feature"') < home.indexOf('practice-dojo home-dojo'));
  assert.doesNotMatch(home, /technology\.html#project-twin-compass/i, "homepage must link directly to twin-compass.thewizardnexus.com");
});

test("every page identifies TWiN by its strategic role instead of a generic public label", async () => {
  const pages = await Promise.all([...PAGE_NAMES, "404.html"].map(read));

  for (const html of pages) {
    assert.match(html, /<small>Systems · Tools · Evaluation<\/small>/);
    assert.doesNotMatch(html, /TWiN \/\/ Public nexus/i);
  }
});

test("the rebrand uses approved assets and requested profiles without excluded content", async () => {
  const [home, people, technology, contact, readme, assets] = await Promise.all([
    read("index.html"),
    read("people.html"),
    read("technology.html"),
    read("contact.html"),
    read("README.md"),
    readdir(path.join(ROOT, "assets")),
  ]);
  assert.match(home, /assets\/wizard-nexus-banner\.webp/);
  assert.match(readme, /assets\/wizard-nexus-banner\.png/);
  assert.doesNotMatch(readme, /assets\/brand-banner\.png/);
  assert.match(home, /assets\/wizard-nexus-logo-96\.png/);
  assert.match(people, /assets\/johanna-portrait\.jpg/);
  assert.match(people, /assets\/roshi-portrait\.webp/);
  assert.match(home, /assets\/zen-sentry-logo\.jpg/);
  assert.ok(assets.includes("zen-sentry-logo.jpg"), "missing official Zen Sentry Foundation logo");
  for (const html of [people, contact]) {
    assert.match(html, /https:\/\/github\.com\/TheWizardNexus/);
    assert.match(html, /https:\/\/github\.com\/RIAEvangelist/);
  }
  for (const profile of [
    "https://www.linkedin.com/in/johannazollmann/",
    "https://www.linkedin.com/in/turtlesallthewaydown/",
  ]) assert.match(people, new RegExp(profile.replace(/[.*+?^$()|[\]\\]/g, "\\$&")));
  assert.match(people, /https:\/\/roshi\.thewizardnexus\.com\//);
  assert.match(contact, /https:\/\/roshi\.thewizardnexus\.com\//);
  for (const asset of [
    "wizard-nexus-logo.png",
    "wizard-nexus-logo-premium.png",
    "wizard-nexus-logo-96.png",
    "wizard-nexus-favicon-16.png",
    "wizard-nexus-favicon-32.png",
    "wizard-nexus-apple-touch-icon.png",
    "wizard-nexus-banner.png",
    "wizard-nexus-social-preview-original.png",
  ]) assert.ok(assets.includes(asset), `missing approved brand asset ${asset}`);
  assert.ok(!assets.some((name) => /^signal-2026-08-01-10-58-08-970\.jpg$/i.test(name)));

  const textExtensions = /\.(?:css|html|js|json|md|mjs|svg|xml|ya?ml)$/i;
  const residue = [];
  async function scan(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if ([".git", "node_modules"].includes(entry.name)) continue;
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) await scan(fullPath);
      if (entry.isFile() && textExtensions.test(entry.name)) {
        let contents = await readFile(fullPath, "utf8");
        // The approved directory entry is separate from the main website identity.
        if (entry.name === "projects.json") {
          const projects = JSON.parse(contents);
          projects.published = projects.published.filter((project) => project.slug !== "mystics-and-minds");
          contents = JSON.stringify(projects);
        }
        if (/mystics?\s*(?:&|and)\s*minds?/i.test(contents)) residue.push(path.relative(ROOT, fullPath));
      }
    }
  }
  await scan(ROOT);
  assert.deepEqual(residue, []);
});

test("visible typography keeps an explicit 14 pixel minimum", async () => {
  const styles = await read("styles.css");
  const script = await read("app.js");
  const declarations = [...styles.matchAll(/(?:font-size:\s*|font:\s*(?:(?:normal|italic)\s+)?\d+\s+)(\d*\.?\d+)(rem|px)/g)];
  const undersized = declarations
    .map((match) => ({ declaration: match[0], pixels: Number(match[1]) * (match[2] === "rem" ? 16 : 1) }))
    .filter(({ pixels }) => pixels < 14);
  const canvasFonts = [...script.matchAll(/context\.font\s*=\s*"[^"]*?(\d+(?:\.\d+)?)px/g)]
    .map((match) => Number(match[1]));

  assert.deepEqual(undersized, []);
  assert.ok(canvasFonts.length > 0);
  assert.ok(canvasFonts.every((pixels) => pixels >= 14));
});

test("two-column title groups center on desktop and top-align when stacked", async () => {
  const styles = await read("styles.css");

  assert.match(styles, /\.section-heading\s*\{[^}]*align-items:\s*center;/s);
  assert.match(styles, /\.page-hero\s*\{[^}]*align-items:\s*center;/s);
  assert.match(styles, /\.page-next,\s*\.source-boundary\s*\{[^}]*align-items:\s*center;/s);
  assert.match(styles, /\.project-pathway-header\s*\{[^}]*align-items:\s*center;/s);
  assert.match(styles, /@media \(max-width:\s*58rem\)[\s\S]*?\.page-hero\s*\{[^}]*align-items:\s*start;/);
});

test("implementation introduces no TypeScript, TSX, or TypeScript toolchain", async () => {
  const forbidden = [];

  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if ([".git", "dist", "node_modules"].includes(entry.name)) continue;
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) await walk(fullPath);
      if (entry.isFile() && (/\.(ts|tsx)$/i.test(entry.name) || /^tsconfig(?:\..+)?\.json$/i.test(entry.name))) {
        forbidden.push(path.relative(ROOT, fullPath));
      }
    }
  }

  await walk(ROOT);
  assert.deepEqual(forbidden, []);
});


test("telemetry refresh targets exist in the current page layouts", async () => {
  const generator = await read("scripts/update-profile-data.mjs");
  const mapping = generator.slice(generator.indexOf("const pageFallbacks ="), generator.indexOf("const updatedPages ="));
  const entries = [...mapping.matchAll(/\[path\.join\(ROOT, "([^"]+)"\), \[([\s\S]*?)\]\]/g)];
  assert.equal(entries.length, 4);
  for (const [, page, ids] of entries) {
    const html = await read(page);
    for (const [, id] of ids.matchAll(/"([^"]+)"/g)) {
      assert.notEqual(textById(html, id), undefined, `${page} lacks refresh target #${id}`);
    }
  }
});
