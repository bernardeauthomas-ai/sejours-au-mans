// Génère, à chaque mise en ligne, les pages optimisées pour Google :
// - une vraie page par logement : /logements/<slug>/
// - sitemap.xml et robots.txt
// - les données structurées (schema.org) et les liens internes dans index.html
// Tout est lu depuis public/content/*.json : les modifications faites dans /admin sont reprises automatiquement.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const SITE_URL = (process.env.URL && !process.env.URL.includes("netlify.app") ? process.env.URL : "https://sejours-au-mans.fr").replace(/\/$/, "");
const site = JSON.parse(readFileSync("public/content/site.json", "utf8"));
const { logements } = JSON.parse(readFileSync("public/content/logements.json", "utf8"));
const legal = JSON.parse(readFileSync("public/content/legal.json", "utf8"));
const today = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const nomSite = `${site.nomDebut || "Séjours"} ${site.nomFin || "au Mans"}`.trim();
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : undefined; };
const img = (u, w = 1200) => (/muscache\.com/.test(u) || String(u).startsWith("/")) ? `/.netlify/images?url=${encodeURIComponent(/muscache\.com/.test(u) ? String(u).split("?")[0] + "?im_w=2560" : String(u))}&w=${w}&q=85` : u;
const cut = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + "…"; };

const theme = site.theme || {};
const fontsHref = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(theme.policeTitres || "Instrument Serif")}&family=${encodeURIComponent(theme.policeTexte || "Manrope")}:wght@400;600&display=swap`;

function page(l) {
  const url = `${SITE_URL}/logements/${l.slug}/`;
  const titre = `${l.nom} – Location appartement au Mans (${l.quartier?.split("·")[0].trim() || "centre"}) | ${nomSite}`;
  const desc = cut(`${l.accroche ? l.accroche + ". " : ""}${l.nom} : ${l.surface || ""} pour ${l.voyageurs} voyageurs, ${l.quartier}. Location courte durée au Mans à réserver en direct, sans frais de plateforme.`, 158);
  const prix = num(l.prixNuit);
  const photos = (l.photos || []).slice(0, 8);
  const data = {
    "@context": "https://schema.org",
    "@type": "Apartment",
    "@id": url + "#logement",
    name: l.nom,
    description: cut(l.intro, 500),
    url,
    image: photos,
    numberOfRooms: num(l.chambres),
    numberOfBathroomsTotal: num(l.sdb),
    floorSize: num(l.surface) ? { "@type": "QuantitativeValue", value: num(l.surface), unitCode: "MTK" } : undefined,
    occupancy: { "@type": "QuantitativeValue", maxValue: num(l.voyageurs) },
    amenityFeature: (l.equipements || []).map((e) => ({ "@type": "LocationFeatureSpecification", name: e, value: true })),
    address: { "@type": "PostalAddress", addressLocality: "Le Mans", postalCode: "72000", addressRegion: "Sarthe", addressCountry: "FR" },
    containedInPlace: { "@type": "City", name: "Le Mans" },
  };
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: nomSite, item: SITE_URL + "/" },
      { "@type": "ListItem", position: 2, name: l.nom, item: url },
    ],
  };
  const autres = logements.filter((x) => x.slug !== l.slug);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titre)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#12302b">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${esc(nomSite)}">
<meta property="og:title" content="${esc(l.nom + " – " + (l.accroche || "Le Mans"))}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${photos[0] ? `<meta property="og:image" content="${esc(photos[0])}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fontsHref}">
${jsonld(data)}
${jsonld(breadcrumb)}
<style>
:root{--bg:${theme.couleurFond || "#fbfbfa"};--surface:${theme.couleurFondSecondaire || "#f1f2f1"};--ink:${theme.couleurTexte || "#1d2326"};--accent:${theme.couleurAccent || "#2c4f5c"};
--muted:color-mix(in srgb,var(--ink) 62%,var(--bg));--line:color-mix(in srgb,var(--ink) 12%,var(--bg));
--display:"${theme.policeTitres || "Instrument Serif"}",Georgia,serif;--body:"${theme.policeTexte || "Manrope"}",system-ui,sans-serif}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.65 var(--body)}
a{color:inherit}img{max-width:100%;display:block}
h1,h2{font-family:var(--display);font-weight:400;line-height:1.1;margin:0 0 16px}
h1{font-size:clamp(40px,6vw,68px)}h2{font-size:32px;margin-top:48px}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px}
header{border-bottom:1px solid var(--line)}header .wrap{display:flex;justify-content:space-between;align-items:center;height:68px}
.logo{font-family:var(--display);font-size:26px;text-decoration:none}.logo em{color:var(--accent)}
.btn{display:inline-block;padding:14px 26px;border-radius:999px;background:var(--ink);color:var(--bg);text-decoration:none;font-weight:600;font-size:15px}
.btn:hover{background:var(--accent)}
.fil{font-size:14px;color:var(--muted);margin:28px 0 12px}.fil a{text-decoration:none}
.lead{font-size:18px;color:var(--muted);max-width:720px}
.faits{display:flex;flex-wrap:wrap;gap:10px 28px;margin:20px 0 28px;color:var(--muted)}
.galerie{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin:32px 0}
.galerie img{aspect-ratio:4/3;object-fit:cover;width:100%;border-radius:4px;background:var(--surface)}
.cols{display:grid;grid-template-columns:2fr 1fr;gap:48px}@media(max-width:800px){.cols{grid-template-columns:1fr}}
ul.eq{columns:2;padding-left:18px}table{border-collapse:collapse;width:100%}td{padding:8px 0;border-bottom:1px solid var(--line)}td+td{text-align:right;color:var(--muted)}
aside{background:var(--surface);border-radius:8px;padding:28px;align-self:start;position:sticky;top:24px}
.prix{font-family:var(--display);font-size:36px}
.autres{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px}
.autres a{text-decoration:none}.autres img{aspect-ratio:4/3;object-fit:cover;border-radius:4px;margin-bottom:10px}
footer{margin-top:80px;border-top:1px solid var(--line);padding:32px 0;font-size:14px;color:var(--muted)}footer a{margin-right:18px}
</style>
</head>
<body>
<header><div class="wrap"><a class="logo" href="/">${esc(site.nomDebut || "Séjours")} <em>${esc(site.nomFin || "au Mans")}</em></a><a class="btn" href="/#${l.slug}">Réserver</a></div></header>
<main class="wrap">
  <nav class="fil" aria-label="Fil d'Ariane"><a href="/">Locations au Mans</a> › ${esc(l.nom)}</nav>
  <h1>${esc(l.nom)}</h1>
  <p class="lead">${esc(l.accroche || "")} — ${esc(l.quartier || "Le Mans")}</p>
  <div class="faits"><span>${esc(l.voyageurs)} voyageurs</span><span>${esc(l.chambres)} chambre(s)</span><span>${esc(l.lits || "")}</span><span>${esc(l.sdb)} salle(s) de bain</span>${l.surface ? `<span>${esc(l.surface)}</span>` : ""}</div>
  <a class="btn" href="/#${l.slug}">Voir les disponibilités et réserver</a>
  <div class="galerie">${photos.map((p, i) => `<img src="${esc(img(p, 1200))}" alt="${esc(l.nom)}, location au Mans – photo ${i + 1}" loading="${i < 2 ? "eager" : "lazy"}" width="800" height="600">`).join("")}</div>
  <div class="cols">
    <div>
      <h2>Le logement</h2>
      ${String(l.intro || "").split(/\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("")}
      ${l.logement ? `<p>${esc(l.logement)}</p>` : ""}
      ${(l.points || []).length ? `<h2>Les points forts</h2>${l.points.map((p) => `<h3>${esc(p.titre)}</h3><p>${esc(p.texte)}</p>`).join("")}` : ""}
      ${(l.equipements || []).length ? `<h2>Équipements</h2><ul class="eq">${l.equipements.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
      ${l.acces ? `<h2>Accès et stationnement</h2><p>${esc(l.acces)}</p>` : ""}
      ${(l.distances || []).length ? `<h2>À proximité au Mans</h2><table>${l.distances.map((d) => `<tr><td>${esc(d.lieu)}</td><td>${esc(d.distance)}</td></tr>`).join("")}</table>` : ""}
    </div>
    <aside>
      ${prix ? `<div class="prix">à partir de ${prix} €</div><p style="margin-top:0;color:var(--muted)">par nuit, en direct</p>` : ""}
      <p>Réservez directement auprès de Charlotte et Thomas, vos hôtes au Mans : pas de frais de service, calendrier à jour, paiement sécurisé.</p>
      <a class="btn" href="/#${l.slug}">Réserver ${esc(l.nom)}</a>
    </aside>
  </div>
  <h2>Nos autres logements au Mans</h2>
  <div class="autres">${autres.map((a) => `<a href="/logements/${a.slug}/">${a.photos?.[0] ? `<img src="${esc(img(a.photos[0], 700))}" alt="${esc(a.nom)}, appartement au Mans" loading="lazy" width="800" height="600">` : ""}<strong>${esc(a.nom)}</strong><br><span style="color:var(--muted)">${esc(a.accroche || "")}</span></a>`).join("")}</div>
</main>
<footer><div class="wrap">© ${new Date().getFullYear()} ${esc(legal.exploitant?.raisonSociale || nomSite)} · <a href="/#mentions-legales">Mentions légales</a><a href="/#conditions">Conditions de vente</a><a href="/#confidentialite">Confidentialité</a></div></footer>
</body>
</html>
`;
}

// 1. Pages logements
for (const l of logements) {
  mkdirSync(`public/logements/${l.slug}`, { recursive: true });
  writeFileSync(`public/logements/${l.slug}/index.html`, page(l));
}

// 2. Sitemap et robots
const urls = [SITE_URL + "/", ...logements.map((l) => `${SITE_URL}/logements/${l.slug}/`)];
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`);
writeFileSync("public/robots.txt", `User-agent: *
Allow: /
Disallow: /admin/

Sitemap: ${SITE_URL}/sitemap.xml
`);

// 3. Page d'accueil : balises, données structurées, liens vers les pages logements
const business = {
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  "@id": SITE_URL + "/#hebergement",
  name: nomSite,
  description: site.intro,
  url: SITE_URL + "/",
  logo: SITE_URL + "/icon-512.png",
  telephone: legal.exploitant?.telephone ? "+33" + legal.exploitant.telephone.replace(/\D/g, "").replace(/^0/, "") : undefined,
  email: site.emailContact,
  image: logements.map((l) => l.photos?.[0]).filter(Boolean),
  address: { "@type": "PostalAddress", addressLocality: "Le Mans", postalCode: "72000", addressRegion: "Sarthe", addressCountry: "FR" },
  areaServed: "Le Mans",
  priceRange: (() => { const p = logements.map((l) => num(l.prixNuit)).filter(Boolean); return p.length ? `${Math.min(...p)} € – ${Math.max(...p)} € / nuit` : undefined; })(),
  checkinTime: legal.sejour?.arrivee, checkoutTime: legal.sejour?.depart,
  containsPlace: logements.map((l) => ({ "@id": `${SITE_URL}/logements/${l.slug}/#logement` })),
};
const head = `<link rel="canonical" href="${SITE_URL}/">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${esc(nomSite)}">
<meta property="og:title" content="${esc(nomSite)} – Appartements à louer au Mans en direct">
<meta property="og:description" content="${esc(cut(site.intro, 200))}">
<meta property="og:url" content="${SITE_URL}/">
${logements[0]?.photos?.[0] ? `<meta property="og:image" content="${esc(logements[0].photos[0])}">` : ""}
<meta name="twitter:card" content="summary_large_image">
${jsonld(business)}`;
const liens = `<nav class="footlinks seo-links" aria-label="Nos logements">${logements.map((l) => `<a href="/logements/${l.slug}/">${esc(l.nom)}</a>`).join("")}</nav>`;

let index = readFileSync("public/index.html", "utf8");
index = index.replace("<!--SEO-HEAD-->", head).replace("<!--SEO-LIENS-->", liens);
writeFileSync("public/index.html", index);

console.log(`SEO : ${logements.length} pages logements, sitemap (${urls.length} adresses), robots.txt → ${SITE_URL}`);
