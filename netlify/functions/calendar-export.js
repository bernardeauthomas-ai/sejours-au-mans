// GET /calendrier/<slug>.ics — calendrier des réservations directes,
// à coller dans Airbnb (Calendrier > Disponibilités > Synchroniser > Importer un calendrier).
import { LOGEMENTS } from "../lib/logements.js";
import { buildIcal } from "../lib/booking.js";
import { listBookings } from "../lib/store.js";

export default async (req, context) => {
  const slug = String(context.params.file || "").replace(/\.ics$/, "");
  if (!LOGEMENTS[slug]) return new Response("Introuvable", { status: 404 });
  const ics = buildIcal(slug, await listBookings(slug));
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" } });
};

export const config = { path: "/calendrier/:file" };
