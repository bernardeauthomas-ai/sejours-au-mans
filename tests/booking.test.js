import test from "node:test";
import assert from "node:assert/strict";
import { LOGEMENTS } from "../netlify/lib/logements.js";
import { parseIcal, buildIcal, overlaps, quote, taxeNuit } from "../netlify/lib/booking.js";

const AIRBNB = `BEGIN:VCALENDAR\r\nPRODID:-//Airbnb Inc//Hosting Calendar 1.0//EN\r\nBEGIN:VEVENT\r\nDTEND;VALUE=DATE:20271105\r\nDTSTART;VALUE=DATE:20271101\r\nUID:a@airbnb.com\r\nSUMMARY:Reserved\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTEND;VALUE=DATE:20271212\r\nDTSTART;VALUE=DATE:20271210\r\nUID:b@airbnb.com\r\nSUMMARY:Airbnb (Not available)\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;

test("les 3 logements sont lus depuis content/logements.json", () => {
  assert.deepEqual(Object.keys(LOGEMENTS), ["echappee-mancelle", "petite-boheme", "man-hattan"]);
  assert.equal(LOGEMENTS["petite-boheme"].voyageursMax, 4);
  assert.equal(LOGEMENTS["man-hattan"].icalEnv, "ICAL_MAN_HATTAN");
});

test("lit le calendrier Airbnb", () => {
  assert.deepEqual(parseIcal(AIRBNB), [["2027-11-01", "2027-11-05"], ["2027-12-10", "2027-12-12"]]);
});

test("chevauchements : départ le jour d'une arrivée autorisé", () => {
  const busy = parseIcal(AIRBNB);
  assert.equal(overlaps("2027-10-29", "2027-11-01", busy), false);
  assert.equal(overlaps("2027-11-05", "2027-11-07", busy), false);
  assert.equal(overlaps("2027-11-04", "2027-11-06", busy), true);
});

test("l'export iCal se relit à l'identique", () => {
  const ics = buildIcal("man-hattan", [{ id: "cs_1", arrivee: "2027-01-02", depart: "2027-01-04" }]);
  assert.deepEqual(parseIcal(ics), [["2027-01-02", "2027-01-04"]]);
});

test("taxe de séjour : exemple officiel de Le Mans Métropole (Mulsanne)", () => {
  // 2 personnes, nuit à 100 € : 50 € × 2,5 % = 1,25 € par personne, + 10 % Département
  const t = { taux: 2.5, plafond: 4, additionnelle: 10 };
  assert.equal(Math.round(taxeNuit(100, 2, 0, t) * 100) / 100, 2.75); // 2 adultes × 1,375 €
  assert.equal(Math.round(taxeNuit(100, 1, 1, t) * 100) / 100, 1.38); // l'enfant ne paie pas
  assert.equal(Math.round(taxeNuit(400, 1, 0, t) * 100) / 100, 4.4);  // plafond 4 € + 10 %
});

test("prix : semaine, week-end, ménage, taxe à la nuitée", () => {
  Object.assign(LOGEMENTS["echappee-mancelle"], { prixNuit: 100, prixWeekend: 130, menage: 40, nuitsMin: 2 });
  // jeudi 7 -> dimanche 10 janvier 2027 : jeu 100 + ven 130 + sam 130
  const q = quote("echappee-mancelle", "2027-01-07", "2027-01-10", 2, 0, "2026-12-10");
  assert.equal(q.hebergement, 360);
  // taxe : (50 + 65 + 65) × 2,5 % × 1,10 × 2 adultes = 9,90 €
  assert.equal(q.taxe, 9.9);
  assert.equal(q.total, 409.9);
  const q2 = quote("echappee-mancelle", "2027-01-07", "2027-01-10", 1, 1, "2026-12-10");
  assert.equal(q2.taxe, 4.95); // un enfant exonéré : moitié moins
});

test("refuse les demandes invalides", () => {
  assert.throws(() => quote("echappee-mancelle", "2027-01-07", "2027-01-08", 2, 0, "2026-12-10"), /minimum/);
  assert.throws(() => quote("echappee-mancelle", "2027-01-07", "2027-01-10", 2, 1, "2026-12-10"), /jusqu'à 2/);
  assert.throws(() => quote("echappee-mancelle", "2027-01-07", "2027-01-10", 0, 2, "2026-12-10"), /au moins un adulte/);
  assert.throws(() => quote("echappee-mancelle", "2026-11-01", "2026-11-05", 2, 0, "2026-12-10"), /passée/);
  { const l = LOGEMENTS["petite-boheme"], p = l.prixNuit; l.prixNuit = null;
    assert.throws(() => quote("petite-boheme", "2027-01-07", "2027-01-10", 2, 0, "2026-12-10"), /pas encore activé/);
    l.prixNuit = p; }
  assert.throws(() => quote("echappee-mancelle", "2028-11-05", "2028-11-08", 2, 0, "2026-12-10"), /pas encore ouvertes/);
});

test("remises séjour long et codes : la plus avantageuse s'applique, taxe sur le prix remisé", async () => {
  const { remisePour } = await import("../netlify/lib/booking.js");
  const l = { remiseSemaine: 10, remiseMois: 25 };
  assert.equal(remisePour(l, 6, ""), null);
  assert.equal(remisePour(l, 7, "").pct, 10);
  assert.equal(remisePour(l, 28, "").pct, 25);
  assert.throws(() => remisePour(l, 3, "FAUXCODE"), /pas valable/);
  const e = LOGEMENTS["echappee-mancelle"];
  const sav = { ...e };
  Object.assign(e, { prixNuit: 100, prixWeekend: null, menage: 0, nuitsMin: 1, remiseSemaine: 10, remiseMois: 0 });
  const q = quote("echappee-mancelle", "2027-09-06", "2027-09-13", 2, 0, "2027-01-01");
  assert.equal(q.hebergementBrut, 700);
  assert.equal(q.hebergement, 630);
  assert.equal(q.remise.montant, 70);
  assert.equal(q.taxe, Math.round(taxeNuit(90, 2, 0) * 7 * 100) / 100);
  Object.assign(e, sav);
});

test("périodes spéciales : prix et séjour minimum de l'événement", () => {
  const e = LOGEMENTS["man-hattan"], sav = { ...e };
  Object.assign(e, { prixNuit: 50, prixWeekend: null, menage: 0, nuitsMin: 2, remiseSemaine: 0, remiseMois: 0,
    periodes: [{ nom: "24 Heures du Mans", debut: "2027-06-10", fin: "2027-06-13", prixNuit: 200, nuitsMin: 3 }] });
  assert.throws(() => quote("man-hattan", "2027-06-11", "2027-06-13", 2, 0, "2027-01-01"), /3 nuits.*24 Heures/);
  const q = quote("man-hattan", "2027-06-09", "2027-06-12", 2, 0, "2027-01-01"); // 1 nuit normale + 2 nuits événement
  assert.equal(q.hebergement, 50 + 200 + 200);
  assert.equal(q.evenement, "24 Heures du Mans");
  const q2 = quote("man-hattan", "2027-07-01", "2027-07-03", 2, 0, "2027-01-01");
  assert.equal(q2.hebergement, 100);
  Object.assign(e, sav);
});
