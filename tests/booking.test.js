import test from "node:test";
import assert from "node:assert/strict";
import { LOGEMENTS } from "../netlify/lib/logements.js";
import { parseIcal, buildIcal, overlaps, quote } from "../netlify/lib/booking.js";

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

test("prix : semaine, week-end, ménage, taxe", () => {
  Object.assign(LOGEMENTS["echappee-mancelle"], { prixNuit: 100, prixWeekend: 130, menage: 40, taxeSejour: 1.1, nuitsMin: 2 });
  // jeudi 7 -> dimanche 10 janvier 2027 : jeu 100 + ven 130 + sam 130
  const q = quote("echappee-mancelle", "2027-01-07", "2027-01-10", 2, "2026-12-10");
  assert.equal(q.hebergement, 360);
  assert.equal(q.taxe, 6.6);
  assert.equal(q.total, 406.6);
});

test("refuse les demandes invalides", () => {
  assert.throws(() => quote("echappee-mancelle", "2027-01-07", "2027-01-08", 2, "2026-12-10"), /minimum/);
  assert.throws(() => quote("echappee-mancelle", "2027-01-07", "2027-01-10", 3, "2026-12-10"), /jusqu'à 2/);
  assert.throws(() => quote("echappee-mancelle", "2026-11-01", "2026-11-05", 2, "2026-12-10"), /passée/);
  assert.throws(() => quote("petite-boheme", "2027-01-07", "2027-01-10", 2, "2026-12-10"), /pas encore activé/);
  assert.throws(() => quote("echappee-mancelle", "2028-11-05", "2028-11-08", 2, "2026-12-10"), /pas encore ouvertes/);
});
