// GET /api/code?c=XXXX — vérifie un code de réduction (pour afficher la remise avant le paiement).
// Le montant final est toujours recalculé par le serveur au moment du paiement.
import { findCode } from "../lib/logements.js";

export default async (req) => {
  const c = findCode(new URL(req.url).searchParams.get("c"));
  if (!c) return Response.json({ error: "Ce code de réduction n'est pas valable." }, { status: 404 });
  return Response.json({ code: c.code, pourcentage: c.pourcentage });
};

export const config = { path: "/api/code" };
