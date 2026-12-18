// Accès aux réservations directes (Netlify Blobs) et aux calendriers Airbnb.
import { getStore } from "@netlify/blobs";
import { LOGEMENTS } from "./logements.js";
import { parseIcal } from "./booking.js";

const store = () => getStore({ name: "reservations", consistency: "strong" });

export async function listBookings(slug) {
  const { blobs } = await store().list({ prefix: slug + "/" });
  const all = await Promise.all(blobs.map((b) => store().get(b.key, { type: "json" })));
  // Les réservations de test (cs_test_…) sont ignorées dès que la clé Stripe réelle (sk_live_) est en place.
  const live = /^(sk|rk)_live_/.test(String(process.env.STRIPE_SECRET_KEY || ""));
  return all.filter((b) => b && !(live && String(b.id).startsWith("cs_test_")));
}

export async function saveBooking(booking) {
  await store().setJSON(`${booking.slug}/${booking.id}`, booking);
}

// Plages occupées : calendrier Airbnb + réservations directes déjà payées.
export async function busyRanges(slug) {
  const l = LOGEMENTS[slug];
  const ranges = [];
  const url = l.icalEnv && process.env[l.icalEnv];
  if (url) {
    const res = await fetch(url, { headers: { "User-Agent": "sejours-au-mans/1.0" } });
    if (!res.ok) throw new Error(`Calendrier Airbnb indisponible (${res.status}).`);
    ranges.push(...parseIcal(await res.text()));
  }
  for (const b of await listBookings(slug)) ranges.push([b.arrivee, b.depart]);
  return ranges;
}
