// POST /api/paiement  { logement, arrivee, depart, adultes, enfants, nom, email, telephone, message }
// Vérifie la disponibilité, recalcule le prix côté serveur et ouvre une session Stripe Checkout.
import Stripe from "stripe";
import { quote, overlaps } from "../lib/booking.js";
import { busyRanges } from "../lib/store.js";

const clip = (s, n) => String(s || "").trim().slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return new Response("Méthode non autorisée", { status: 405 });
  if (!process.env.STRIPE_SECRET_KEY) return Response.json({ error: "Paiement non configuré." }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Requête invalide." }, { status: 400 }); }

  const nom = clip(body.nom, 100), email = clip(body.email, 200);
  if (!nom || !/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "Indiquez votre nom et une adresse e-mail valide." }, { status: 400 });

  if (body.cgv !== true) return Response.json({ error: "Acceptez les conditions de vente avant de réserver." }, { status: 400 });

  let q;
  try { q = quote(body.logement, body.arrivee, body.depart, body.adultes ?? body.voyageurs, body.enfants ?? 0, undefined, clip(body.code, 40)); }
  catch (e) { return Response.json({ error: e.message }, { status: 400 }); }

  try {
    if (overlaps(q.arrivee, q.depart, await busyRanges(q.slug)))
      return Response.json({ error: "Ces dates viennent d'être réservées. Choisissez d'autres dates." }, { status: 409 });
  } catch {
    return Response.json({ error: "Impossible de vérifier la disponibilité pour le moment. Réessayez dans quelques minutes." }, { status: 502 });
  }

  const fr = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC" });
  const cents = (e) => Math.round(e * 100);
  const line = (name, amount) => ({ quantity: 1, price_data: { currency: "eur", unit_amount: cents(amount), product_data: { name } } });
  const rem = q.remise ? ` · ${q.remise.libelle} −${q.remise.pct} % (${q.hebergementBrut.toFixed(2).replace(".", ",")} € → ${q.hebergement.toFixed(2).replace(".", ",")} €)` : "";
  const items = [line(`${q.nom} · ${q.nuits} nuit${q.nuits > 1 ? "s" : ""} du ${fr(q.arrivee)} au ${fr(q.depart)}${q.evenement ? ` · tarif « ${q.evenement} »` : ""}${rem}`, q.hebergement)];
  if (q.menage) items.push(line("Frais de ménage", q.menage));
  if (q.taxe) items.push(line(`Taxe de séjour (${q.adultes} adulte${q.adultes > 1 ? "s" : ""})`, q.taxe));

  const origin = process.env.URL || new URL(req.url).origin;
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    locale: "fr",
    customer_email: email,
    line_items: items,
    phone_number_collection: { enabled: true },
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // la demande expire après 30 min
    metadata: {
      logement: q.slug, arrivee: q.arrivee, depart: q.depart, voyageurs: String(q.voyageurs),
      adultes: String(q.adultes), enfants: String(q.enfants), taxeSejour: String(q.taxe),
      cgvAcceptees: new Date().toISOString(),
      remise: q.remise ? `${q.remise.libelle} -${q.remise.pct}% (-${q.remise.montant} EUR)` : "",
      nom, telephone: clip(body.telephone, 40), message: clip(body.message, 450),
    },
    success_url: `${origin}/?session={CHECKOUT_SESSION_ID}#merci`,
    cancel_url: `${origin}/#${q.slug}`,
  });

  return Response.json({ url: session.url });
};

export const config = { path: "/api/paiement" };
