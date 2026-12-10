// Logique partagée : dates, lecture iCal, disponibilités, calcul du prix.
import { LOGEMENTS, HORIZON_MOIS } from "./logements.js";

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

// Calcule le prix d'un séjour. Lève une erreur lisible si la demande est invalide.
export function quote(slug, arrivee, depart, voyageurs, today = new Date().toISOString().slice(0, 10)) {
  const l = LOGEMENTS[slug];
  if (!l) throw new Error("Logement inconnu.");
  if (!isIso(arrivee) || !isIso(depart)) throw new Error("Dates invalides.");
  const a = dayNum(arrivee), d = dayNum(depart), t = dayNum(today);
  const nuits = d - a;
  if (a < t) throw new Error("La date d'arrivée est passée.");
  if (nuits < 1) throw new Error("La date de départ doit suivre la date d'arrivée.");
  if (nuits < l.nuitsMin) throw new Error(`Séjour minimum : ${l.nuitsMin} nuits.`);
  const horizon = new Date(today + "T00:00:00Z");
  horizon.setUTCMonth(horizon.getUTCMonth() + HORIZON_MOIS);
  if (d > Math.floor(horizon.getTime() / DAY)) throw new Error("Ces dates ne sont pas encore ouvertes à la réservation.");
  const v = Number(voyageurs);
  if (!Number.isInteger(v) || v < 1 || v > l.voyageursMax) throw new Error(`Ce logement accueille jusqu'à ${l.voyageursMax} voyageurs.`);
  if (!l.prixNuit) throw new Error("Le paiement en ligne n'est pas encore activé pour ce logement.");

  let hebergement = 0;
  for (let n = a; n < d; n++) {
    const jour = new Date(n * DAY).getUTCDay(); // 5 = vendredi, 6 = samedi
    hebergement += (jour === 5 || jour === 6) && l.prixWeekend ? l.prixWeekend : l.prixNuit;
  }
  const menage = l.menage || 0;
  const taxe = Math.round((l.taxeSejour || 0) * v * nuits * 100) / 100;
  const total = Math.round((hebergement + menage + taxe) * 100) / 100;
  return { slug, nom: l.nom, arrivee, depart, voyageurs: v, nuits, hebergement, menage, taxe, total };
}

// Infos publiques renvoyées au site (pas de secret).
export function publicPricing(slug) {
  const l = LOGEMENTS[slug];
  return {
    prixNuit: l.prixNuit, prixWeekend: l.prixWeekend, menage: l.menage,
    taxeSejour: l.taxeSejour, nuitsMin: l.nuitsMin, voyageursMax: l.voyageursMax,
    horizonMois: HORIZON_MOIS, paiement: Boolean(l.prixNuit),
  };
}
