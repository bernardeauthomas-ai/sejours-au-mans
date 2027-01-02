// Les logements et leurs tarifs viennent de public/content/logements.json,
// le fichier que vous modifiez depuis la page /admin.
// Chaque modification enregistrée relance la mise en ligne, et les tarifs
// utilisés pour le paiement sont mis à jour en même temps que le site.
import data from "../../public/content/logements.json" with { type: "json" };

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

export const LOGEMENTS = Object.fromEntries(
  data.logements.map((l) => [
    l.slug,
    {
      nom: l.nom,
      voyageursMax: Number(l.voyageurs),
      prixNuit: num(l.prixNuit),
      prixWeekend: num(l.prixWeekend),
      menage: num(l.menage) || 0,
      nuitsMin: num(l.nuitsMin) || 1,
      remiseSemaine: Math.min(Math.max(num(l.remiseSemaine) || 0, 0), 90), // % dès 7 nuits
      remiseMois: Math.min(Math.max(num(l.remiseMois) || 0, 0), 90),       // % dès 28 nuits
      icalEnv: l.icalEnv,
      // Événements (24 Heures du Mans…) : prix par nuit et séjour minimum propres, de la 1re à la dernière nuit incluses.
      periodes: (l.periodesSpeciales || [])
        .map((p) => ({ nom: String(p.nom || "Événement"), debut: String(p.debut || "").slice(0, 10), fin: String(p.fin || "").slice(0, 10), prixNuit: num(p.prixNuit), nuitsMin: num(p.nuitsMin) }))
        .filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.debut) && /^\d{4}-\d{2}-\d{2}$/.test(p.fin) && p.fin >= p.debut),
    },
  ])
);

export const HORIZON_MOIS = Number(data.horizonMois) || 12;

// Taxe de séjour des logements non classés (Le Mans Métropole) :
// taux % du prix de la nuit par personne, plafonné, + part du Département. Mineurs exonérés.
const t = data.taxeSejour || {};
export const TAXE = {
  taux: num(t.taux) ?? 2.5,
  plafond: num(t.plafond) ?? 4,
  additionnelle: num(t.additionnelle) ?? 10,
};

// Codes de réduction créés dans /admin (pourcentage sur l'hébergement, hors ménage).
export const CODES = (data.codesPromo || [])
  .filter((c) => c && c.code && c.actif !== false && num(c.pourcentage) > 0)
  .map((c) => ({ code: String(c.code).trim().toUpperCase(), pourcentage: Math.min(num(c.pourcentage), 90) }));
export const findCode = (code) => CODES.find((c) => c.code === String(code || "").trim().toUpperCase()) || null;
