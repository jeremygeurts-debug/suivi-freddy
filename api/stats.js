// Statistiques de fréquentation (Vercel Web Analytics) pour la page d'administration.
// Le jeton Vercel reste ici, côté serveur : il n'est jamais envoyé au navigateur.
// Réglage nécessaire dans Vercel (Environment Variables) : STATS_TOKEN
// Facultatif : STATS_TEAM_ID, STATS_PROJECT

// Mêmes valeurs publiques que dans js/config.js
const SUPABASE_URL = "https://tmrnrkxxzxwjvweszxln.supabase.co";
const SUPABASE_KEY = "sb_publishable_-3xUg80FjoadC3NI2YiUZw_x-nUKAMl";

const API = "https://api.vercel.com";
const DAY_MS = 24 * 60 * 60 * 1000;

async function isSignedIn(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return false;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: auth }
  });
  if (!res.ok) return false;
  const user = await res.json();
  return Boolean(user.id) && !user.is_anonymous;
}

async function callVercel(path, params = {}) {
  const url = new URL(API + path);
  for (const [name, value] of Object.entries(params)) {
    if (value) url.searchParams.set(name, value);
  }
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.STATS_TOKEN}` } });
  if (!res.ok) {
    const error = new Error(`Vercel ${res.status} sur ${path}`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

// Équipe par défaut du compte. Un jeton limité à une équipe n'en a pas besoin.
async function findTeamId() {
  if (process.env.STATS_TEAM_ID) return process.env.STATS_TEAM_ID;
  try {
    const { user } = await callVercel("/v2/user");
    return user?.defaultTeamId || "";
  } catch {
    return "";
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") return res.status(405).json({ code: "methode" });

  try {
    if (!(await isSignedIn(req))) return res.status(401).json({ code: "connexion" });
    if (!process.env.STATS_TOKEN) return res.status(503).json({ code: "jeton_absent" });

    const days = req.query.jours === "7" ? 7 : 30;
    const now = Date.now();
    const range = {
      projectId: process.env.STATS_PROJECT || process.env.VERCEL_PROJECT_ID || "suivi-freddy",
      teamId: await findTeamId(),
      since: new Date(now - (days - 1) * DAY_MS).toISOString().slice(0, 10) + "T00:00:00.000Z",
      until: new Date(now).toISOString()
    };
    const groupBy = (by, limit) =>
      callVercel("/v1/query/web-analytics/visits/aggregate", { ...range, by, limit }).then((r) => r.data);

    const [total, byDay, devices, referrers, countries] = await Promise.all([
      callVercel("/v1/query/web-analytics/visits/count", range).then((r) => r.data),
      groupBy("day", "100"),
      groupBy("deviceType", "5"),
      groupBy("referrerHostname", "5"),
      groupBy("country", "5")
    ]);

    // Un jour sans visite peut manquer dans la réponse : on le remet à zéro
    const found = new Map(byDay.map((row) => [String(row.timestamp).slice(0, 10), row]));
    const jours = Array.from({ length: days }, (_, i) => {
      const date = new Date(now - (days - 1 - i) * DAY_MS).toISOString().slice(0, 10);
      const row = found.get(date);
      return { date, visiteurs: row?.visitors || 0, vues: row?.pageviews || 0 };
    });
    const list = (rows, field) =>
      rows.map((row) => ({ nom: row[field] || "", visiteurs: row.visitors || 0 }))
        .filter((row) => row.visiteurs > 0);

    return res.status(200).json({
      visiteurs: total.visitors || 0,
      vues: total.pageviews || 0,
      jours,
      appareils: list(devices, "deviceType"),
      provenances: list(referrers, "referrerHostname"),
      pays: list(countries, "country")
    });
  } catch (err) {
    console.error(err.message);
    const code = [401, 403].includes(err.status) ? "jeton_refuse"
      : err.status === 404 ? "introuvable" : "erreur";
    return res.status(502).json({ code });
  }
};
