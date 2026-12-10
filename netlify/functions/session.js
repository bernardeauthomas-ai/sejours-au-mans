// GET /api/confirmation?session=<id> — résumé affiché sur la page de remerciement.
import Stripe from "stripe";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("session");
  if (!id || !/^cs_[A-Za-z0-9_]+$/.test(id)) return Response.json({ error: "Session invalide." }, { status: 400 });
  try {
    const s = await new Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(id);
    const m = s.metadata || {};
    return Response.json({
      paye: s.payment_status === "paid",
      logement: m.logement, arrivee: m.arrivee, depart: m.depart,
      nom: m.nom, email: s.customer_details?.email, montant: s.amount_total / 100,
    });
  } catch {
    return Response.json({ error: "Réservation introuvable." }, { status: 404 });
  }
};

export const config = { path: "/api/confirmation" };
