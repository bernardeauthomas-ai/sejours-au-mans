// GET /api/disponibilites?logement=<slug>
// Renvoie les plages occupées (Airbnb + direct) et les tarifs publics.
import { LOGEMENTS } from "../lib/logements.js";
import { publicPricing } from "../lib/booking.js";
import { busyRanges } from "../lib/store.js";

export default async (req) => {
  const slug = new URL(req.url).searchParams.get("logement");
  if (!LOGEMENTS[slug]) return Response.json({ error: "Logement inconnu." }, { status: 404 });
  try {
    const occupe = await busyRanges(slug);
    return Response.json({ occupe, tarifs: publicPricing(slug) }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
};

export const config = { path: "/api/disponibilites" };
