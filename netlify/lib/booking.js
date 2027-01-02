// Logique partagée : dates, lecture iCal, disponibilités, calcul du prix.
import { LOGEMENTS, HORIZON_MOIS, TAXE, findCode } from "./logements.js";

const DAY = 86400000;

// "2026-11-04" -> nombre de jours depuis l'époque (UTC), pour comparer sans fuseau
export const dayNum = (iso) => Math.floor(Date.parse(iso + "T00:00:00Z") / DAY);
export const isoOf = (n) => new Date(n * DAY).toISOString().slice(0, 10);
export const isIso = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Lit un fichier iCal (Airbnb, Booking…) et renvoie les plages occupées [debut, fin) en ISO.
export function parseIcal(text) {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const out = [];
  for (const block of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const get = (k) => {
      const m = block.match(new RegExp("^" + k + "(?:;[^:\\r\\n]*)?:(\\d{8})", "m"));
      return m ? `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6, 8)}` : null;
    };
    const start = get("DTSTART");
    let end = get("DTEND");
    if (!start) continue;
    if (!end || end <= start) end = isoOf(dayNum(start) + 1);
    out.push([start, end]);
  }
  return out;
}

// Génère un fichier iCal à partir des réservations directes (à importer dans Airbnb).
export function buildIcal(slug, bookings) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sejours au Mans//Reservations directes//FR", "CALSCALE:GREGORIAN"];
  for (const b of bookings) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${b.id}@sejours-au-mans`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${b.arrivee.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${b.depart.replace(/-/g, "")}`,
      "SUMMARY:Réservation directe",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

// Vrai si [arrivee, depart) chevauche une plage occupée.
export function overlaps(arrivee, depart, busy) {
  const a = dayNum(arrivee), d = dayNum(depart);
  return busy.some(([s, e]) => dayNum(s) < d && dayNum(e) > a);
}

// Taxe de séjour d'une nuit, pour un logement non classé.
// prixNuit ÷ voyageurs (enfants compris) × taux, plafonné, + part du Département, × adultes.
export function taxeNuit(prixNuit, adultes, enfants, taxe = TAXE) {
  const parPersonne = Math.min((prixNuit / (adultes + enfants)) * (taxe.taux / 100), taxe.plafond);
  return parPersonne * (1 + taxe.additionnelle / 100) * adultes;
}

// Calcule le prix d'un séjour. Lève une erreur lisible si la demande est invalide.
// Remise applicable : la plus avantageuse entre séjour long (semaine / mois) et code de réduction (non cumulables).
export function remisePour(l, nuits, code) {
  const opts = [];
  if (nuits >= 28 && l.remiseMois > 0) opts.push({ pct: l.remiseMois, libelle: "Remise séjour au mois" });
  else if (nuits >= 7 && l.remiseSemaine > 0) opts.push({ pct: l.remiseSemaine, libelle: "Remise séjour à la semaine" });
  if (code) {
    const c = findCode(code);
    if (!c) throw new Error("Ce code de réduction n'est pas valable.");
    opts.push({ pct: c.pourcentage, libelle: `Code ${c.code}`, code: c.code });
  }
  return opts.sort((x, y) => y.pct - x.pct)[0] || null;
}

export function quote(slug, arrivee, depart, adultes, enfants = 0, today = new Date().toISOString().slice(0, 10), code = "") {
  const l = LOGEMENTS[slug];
  if (!l) throw new Error("Logement inconnu.");
  if (!isIso(arrivee) || !isIso(depart)) throw new Error("Dates invalides.");
  const a = dayNum(arrivee), d = dayNum(depart), t = dayNum(today);
  const nuits = d - a;
  if (a < t) throw new Error("La date d'arrivée est passée.");
  if (nuits < 1) throw new Error("La date de départ doit suivre la date d'arrivée.");
  const periodeDe = (n) => (l.periodes || []).find((p) => dayNum(p.debut) <= n && n <= dayNum(p.fin)) || null;
  let minReq = l.nuitsMin, minNom = "";
  for (let n = a; n < d; n++) { const p = periodeDe(n); if (p && p.nuitsMin > minReq) { minReq = p.nuitsMin; minNom = p.nom; } }
  if (nuits < minReq) throw new Error(`Séjour minimum : ${minReq} nuits${minNom ? ` pendant « ${minNom} »` : ""}.`);
  const horizon = new Date(today + "T00:00:00Z");
  horizon.setUTCMonth(horizon.getUTCMonth() + HORIZON_MOIS);
  if (d > Math.floor(horizon.getTime() / DAY)) throw new Error("Ces dates ne sont pas encore ouvertes à la réservation.");
  const ad = Number(adultes), en = Number(enfants || 0);
  if (!Number.isInteger(ad) || ad < 1) throw new Error("Indiquez au moins un adulte.");
  if (!Number.isInteger(en) || en < 0) throw new Error("Nombre d'enfants invalide.");
  if (ad + en > l.voyageursMax) throw new Error(`Ce logement accueille jusqu'à ${l.voyageursMax} voyageurs.`);
  if (!l.prixNuit) throw new Error("Le paiement en ligne n'est pas encore activé pour ce logement.");

  const remise = remisePour(l, nuits, code);
  const r2 = (x) => Math.round(x * 100) / 100;
  let brut = 0, hebergement = 0, taxeBrute = 0, evenement = "";
  for (let n = a; n < d; n++) {
    const jour = new Date(n * DAY).getUTCDay(); // 5 = vendredi, 6 = samedi
    const per = periodeDe(n);
    const prix = per && per.prixNuit ? per.prixNuit : (jour === 5 || jour === 6) && l.prixWeekend ? l.prixWeekend : l.prixNuit;
    if (per) evenement = per.nom;
    const net = remise ? r2(prix * (1 - remise.pct / 100)) : prix; // la taxe de séjour se calcule sur le prix réellement payé
    brut += prix;
    hebergement += net;
    taxeBrute += taxeNuit(net, ad, en);
  }
  hebergement = r2(hebergement);
  const menage = l.menage || 0;
  const taxe = r2(taxeBrute);
  const total = r2(hebergement + menage + taxe);
  return {
    slug, nom: l.nom, arrivee, depart, adultes: ad, enfants: en, voyageurs: ad + en, nuits,
    evenement, hebergementBrut: r2(brut), remise: remise ? { ...remise, montant: r2(brut - hebergement) } : null,
    hebergement, menage, taxe, total,
  };
}

// Infos publiques renvoyées au site (pas de secret).
export function publicPricing(slug) {
  const l = LOGEMENTS[slug];
  return {
    prixNuit: l.prixNuit, prixWeekend: l.prixWeekend, menage: l.menage,
    taxe: TAXE, nuitsMin: l.nuitsMin, voyageursMax: l.voyageursMax,
    remiseSemaine: l.remiseSemaine, remiseMois: l.remiseMois, periodes: l.periodes,
    horizonMois: HORIZON_MOIS, paiement: Boolean(l.prixNuit),
  };
}
