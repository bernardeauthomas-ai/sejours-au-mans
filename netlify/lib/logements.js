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
      taxeSejour: num(l.taxeSejour) || 0,
      nuitsMin: num(l.nuitsMin) || 1,
      icalEnv: l.icalEnv,
    },
  ])
);

export const HORIZON_MOIS = Number(data.horizonMois) || 12;
