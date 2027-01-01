// Envoie une notification à tous les appareils abonnés.
// Réservé à l'administration : les clés et les abonnés sont lus avec la session
// de la personne connectée, et Supabase les refuse à toute autre personne.
const webpush = require("web-push");

// Mêmes valeurs publiques que dans js/config.js
const SUPABASE_URL = "https://tmrnrkxxzxwjvweszxln.supabase.co";
const SUPABASE_KEY = "sb_publishable_-3xUg80FjoadC3NI2YiUZw_x-nUKAMl";
const SITE = "https://suivi-freddy.vercel.app";

async function supabase(auth, path, method = "GET") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: { apikey: SUPABASE_KEY, Authorization: auth }
  });
  if (!res.ok) {
    const error = new Error(`Supabase ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return method === "GET" ? res.json() : null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") return res.status(405).json({ code: "methode" });
  const auth = req.headers.authorization || "";
  if (!/^Bearer \S+$/.test(auth)) return res.status(401).json({ code: "connexion" });

  const { titre, texte } = req.body || {};
  if (typeof titre !== "string" || typeof texte !== "string" || !titre || !texte) {
    return res.status(400).json({ code: "message" });
  }

  try {
    const [cles] = await supabase(auth, "notif_cles?select=publique,privee");
    if (!cles) return res.status(403).json({ code: "cles" });
    const abonnes = await supabase(auth, "notif_abonnes?select=endpoint,p256dh,auth");

    const message = JSON.stringify({ titre: titre.slice(0, 80), texte: texte.slice(0, 200) });
    const options = {
      vapidDetails: { subject: SITE, publicKey: cles.publique, privateKey: cles.privee },
      TTL: 2 * 24 * 60 * 60, // téléphone éteint : livrée jusqu'à deux jours plus tard
      timeout: 8000
    };

    let envoyes = 0;
    await Promise.all(abonnes.map(async (a) => {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, message, options);
        envoyes++;
      } catch (err) {
        // L'appareil n'est plus abonné : on le retire de la liste
        if (err.statusCode === 404 || err.statusCode === 410) {
          await supabase(auth, `notif_abonnes?endpoint=eq.${encodeURIComponent(a.endpoint)}`, "DELETE").catch(() => {});
        } else {
          console.error("Envoi refusé", err.statusCode || err.message);
        }
      }
    }));
    return res.status(200).json({ envoyes, total: abonnes.length });
  } catch (err) {
    console.error(err.message);
    if (err.status === 401) return res.status(401).json({ code: "connexion" });
    return res.status(502).json({ code: "erreur" });
  }
};
