// Onglet « Stats » de la page d'administration
let statsDays = 30;
let statsRequest = 0;

const STATS_ERRORS = {
  connexion: "Votre session a expiré. Reconnectez-vous.",
  jeton_absent: "Le jeton STATS_TOKEN n'est pas encore configuré dans Vercel.",
  jeton_refuse: "Vercel refuse le jeton : il a peut-être expiré, ou n'a pas accès au projet.",
  introuvable: "Aucune statistique trouvée. Vérifiez que Web Analytics est activé pour ce projet dans Vercel."
};
const STATS_DEVICES = { mobile: "Téléphone", desktop: "Ordinateur", tablet: "Tablette" };
const statsNumber = (n) => n.toLocaleString("fr-BE");
const statsDate = (date, options) => new Date(date + "T12:00:00").toLocaleDateString("fr-BE", options);

function statsCountry(code) {
  if (!/^[A-Z]{2}$/.test(code)) return code || "Inconnu";
  return new Intl.DisplayNames(["fr"], { type: "region" }).of(code);
}

function statsList(title, rows, label) {
  if (!rows.length) return "";
  const max = Math.max(...rows.map((row) => row.visiteurs));
  return `<div class="card stats-card"><h3>${title}</h3>${rows.map((row) => `
    <div class="stats-row">
      <div class="stats-row-text"><span>${escapeHtml(row.nom === "Others" ? "Autres" : label(row.nom))}</span><strong>${statsNumber(row.visiteurs)}</strong></div>
      <div class="stats-track"><div style="width: ${(row.visiteurs / max) * 100}%"></div></div>
    </div>`).join("")}</div>`;
}

function renderStats(data) {
  const box = document.getElementById("stats-content");
  const max = Math.max(1, ...data.jours.map((d) => d.visiteurs));
  const short = { day: "numeric", month: "short" };
  const detail = (d) =>
    `${statsDate(d.date, { weekday: "short", day: "numeric", month: "short" })} : ${statsNumber(d.visiteurs)} visiteur${d.visiteurs > 1 ? "s" : ""}, ${statsNumber(d.vues)} vue${d.vues > 1 ? "s" : ""}`;
  const last = data.jours.length - 1;

  box.innerHTML = `
    <div class="stats-totals">
      <div class="card"><strong>${statsNumber(data.visiteurs)}</strong><span>visiteurs</span></div>
      <div class="card"><strong>${statsNumber(data.vues)}</strong><span>pages vues</span></div>
    </div>
    <div class="card stats-card">
      <h3>Visiteurs par jour</h3>
      <p class="stats-detail" id="stats-detail" aria-live="polite">${detail(data.jours[last])}</p>
      <div class="stats-bars">${data.jours.map((d, i) => `
        <button type="button" data-i="${i}" class="${i === last ? "active" : ""}" aria-label="${detail(d)}"><span style="height: ${(d.visiteurs / max) * 100}%"></span></button>`).join("")}
      </div>
      <div class="stats-axis"><span>${statsDate(data.jours[0].date, short)}</span><span>Aujourd'hui</span></div>
    </div>
    ${statsList("Appareils", data.appareils, (n) => STATS_DEVICES[n.toLowerCase()] || n || "Inconnu")}
    ${statsList("Provenance", data.provenances, (n) => n || "Accès direct")}
    ${statsList("Pays", data.pays, statsCountry)}
    <p class="stats-note">Chiffres de Vercel Web Analytics, sans vos visites depuis les appareils connectés à l'administration.</p>`;

  const bars = box.querySelectorAll(".stats-bars button");
  const select = (bar) => {
    bars.forEach((b) => b.classList.toggle("active", b === bar));
    document.getElementById("stats-detail").textContent = detail(data.jours[bar.dataset.i]);
  };
  bars.forEach((bar) => {
    bar.addEventListener("click", () => select(bar));
    bar.addEventListener("mouseenter", () => select(bar));
  });
}

// Appareils abonnés aux notifications (indépendant de Vercel et de la période)
async function loadSubscriberCount() {
  const box = document.getElementById("stats-abonnes");
  const { count, error } = await supabaseClient.from("notif_abonnes").select("endpoint", { count: "exact", head: true });
  box.hidden = Boolean(error) || count === null;
  if (!box.hidden) box.innerHTML = `<span>🔔 ${count > 1 ? "Appareils abonnés" : "Appareil abonné"} aux notifications</span><strong>${statsNumber(count)}</strong>`;
}

async function loadStats(days = statsDays) {
  loadSubscriberCount().catch(console.error);
  statsDays = days;
  const request = ++statsRequest;
  const box = document.getElementById("stats-content");
  document.getElementById("stats-7").classList.toggle("active", days === 7);
  document.getElementById("stats-30").classList.toggle("active", days === 30);
  box.innerHTML = '<p class="empty-state">Chargement...</p>';

  let code = "erreur";
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    const res = await fetch(`/api/stats?jours=${days}`, {
      headers: { Authorization: `Bearer ${session?.access_token || ""}` }
    });
    const data = await res.json();
    if (request !== statsRequest) return;
    if (res.ok) return renderStats(data);
    code = data.code;
  } catch (err) {
    console.error(err);
    if (request !== statsRequest) return;
  }
  box.innerHTML = `<div class="card"><p class="stats-error">${STATS_ERRORS[code] || "Impossible de charger les statistiques. Réessayez dans un instant."}</p></div>`;
}
