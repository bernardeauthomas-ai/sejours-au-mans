// POST /api/stripe-webhook — appelé par Stripe après un paiement réussi.
// Enregistre la réservation : elle bloque aussitôt les dates sur le site
// et apparaît dans le calendrier exporté vers Airbnb.
import Stripe from "stripe";
import { saveBooking } from "../lib/store.js";

export default async (req) => {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return new Response(`Signature invalide : ${e.message}`, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    if (s.payment_status === "paid") {
      const m = s.metadata || {};
      await saveBooking({
        id: s.id, slug: m.logement, arrivee: m.arrivee, depart: m.depart,
        voyageurs: Number(m.voyageurs), adultes: Number(m.adultes || m.voyageurs), enfants: Number(m.enfants || 0),
        taxeSejour: Number(m.taxeSejour || 0), cgvAcceptees: m.cgvAcceptees || null, remise: m.remise || null, nom: m.nom,
        email: s.customer_details?.email || s.customer_email,
        telephone: s.customer_details?.phone || m.telephone,
        message: m.message, montant: s.amount_total / 100,
        payeLe: new Date(event.created * 1000).toISOString(),
      });
    }
  }
  return new Response("ok");
};

export const config = { path: "/api/stripe-webhook" };
